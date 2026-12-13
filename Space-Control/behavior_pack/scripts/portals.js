// Space-Control v1.0.0 - Portal Guns, 50-Block Raycast, Persistent Bidirectional Portals
import { world, system, Direction } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import {
  ADDON_PREFIX,
  PORTAL_ENTITY_ID,
  PORTAL_GUN_CONFIG,
  DIMENSION_IDS,
  DIMENSION_Y_BOUNDS,
  PROJECTILE_TYPE_IDS,
  getDimensionDisplayName,
} from "./config.js";
import { getPortalsStore, savePortalsStore } from "./storage.js";
import { validateItemOwnership } from "./registry.js";
import { isEntityFrozenByTimeStop } from "./the_world.js";

// Anti-ping-pong teleport cooldown per entityId -> tick until allowed again
const entityPortalCooldown = new Map();

// Guard against double-opening menu for the same player
const openMenuPlayers = new Set();

function pairKey(ownerId, gunKey) {
  return `${ownerId}:${gunKey}`;
}

function clampY(dimId, y) {
  const b = DIMENSION_Y_BOUNDS[dimId] || { min: -60, max: 318 };
  return Math.max(b.min, Math.min(b.max, y));
}

function getOrCreatePair(ownerId, ownerName, gunKey) {
  const store = getPortalsStore();
  const key = pairKey(ownerId, gunKey);
  if (!store[key]) {
    store[key] = {
      ownerId,
      ownerName,
      gunKey,
      entry: null,
      exit: null,
    };
  } else {
    store[key].ownerName = ownerName;
  }
  return store[key];
}

function yawFromNormal(nx, nz) {
  // Bedrock entity yaw: 0 faces +Z (South), 180 faces -Z (North), -90 faces +X (East), 90 faces -X (West)
  return (Math.atan2(-nx, nz) * 180) / Math.PI;
}

/**
 * Snapshot player's aim & perform up to 50-block raycast.
 * If a solid block is hit within 50 blocks, snaps portal cleanly onto that face (wall, floor, ceiling).
 * If nothing is hit within 50 blocks, opens portal floating in mid-air at the 50-block limit!
 */
function computePortalPlacement(player, gunCfg) {
  const dim = player.dimension;
  const dimId = dim.id;
  const head = player.getHeadLocation();
  const dir = player.getViewDirection();
  const maxDist = gunCfg.maxRange;

  let hit = null;
  try {
    hit = dim.getBlockFromRay(head, dir, {
      maxDistance: maxDist,
      includePassableBlocks: false,
      includeLiquidBlocks: false,
    });
  } catch {}

  if (hit && hit.block) {
    const b = hit.block.location;
    const face = hit.face;
    const fLoc = hit.faceLocation || { x: 0.5, y: 0.5, z: 0.5 };
    const hitPoint = {
      x: b.x + fLoc.x,
      y: b.y + fLoc.y,
      z: b.z + fLoc.z,
    };
    const dist = Math.hypot(hitPoint.x - head.x, hitPoint.y - head.y, hitPoint.z - head.z);

    if (face === Direction.Up) {
      // Floor portal (horizontal lying flat on top of block)
      const cx = b.x + 0.5;
      const cz = b.z + 0.5;
      const py = b.y + 1.03;
      return {
        dimensionId: dimId,
        orientation: "horizontal",
        pos: { x: cx, y: py, z: cz },
        center: { x: cx, y: py + 0.35, z: cz },
        exitPos: { x: cx, y: b.y + 1.15, z: cz },
        normal: { x: 0, y: 1, z: 0 },
        yaw: 0,
        exitYaw: player.getRotation().y,
        isMidAir: false,
        surfaceLabel: `Chão (${Math.round(dist)}m)`,
        beamStart: head,
        beamEnd: { x: cx, y: py, z: cz },
      };
    }

    if (face === Direction.Down) {
      // Ceiling portal (horizontal facing downward under block)
      const cx = b.x + 0.5;
      const cz = b.z + 0.5;
      const py = b.y - 0.14;
      return {
        dimensionId: dimId,
        orientation: "horizontal",
        pos: { x: cx, y: py, z: cz },
        center: { x: cx, y: b.y - 0.65, z: cz },
        exitPos: { x: cx, y: b.y - 2.05, z: cz },
        normal: { x: 0, y: -1, z: 0 },
        yaw: 0,
        exitYaw: player.getRotation().y,
        isMidAir: false,
        surfaceLabel: `Teto (${Math.round(dist)}m)`,
        beamStart: head,
        beamEnd: { x: cx, y: py, z: cz },
      };
    }

    // Wall portal (North / South / East / West)
    let nx = 0;
    let nz = 0;
    let px = b.x + 0.5;
    let pz = b.z + 0.5;
    if (face === Direction.North) {
      nz = -1;
      pz = b.z - 0.08;
    } else if (face === Direction.South) {
      nz = 1;
      pz = b.z + 1.08;
    } else if (face === Direction.West) {
      nx = -1;
      px = b.x - 0.08;
    } else if (face === Direction.East) {
      nx = 1;
      px = b.x + 1.08;
    }

    // Snap vertical bottom Y nicely so a 2-block-tall wall portal rests cleanly above floor if present
    let baseY = b.y;
    try {
      const belowFront = dim.getBlock({ x: Math.floor(px + nx * 0.5), y: b.y - 1, z: Math.floor(pz + nz * 0.5) });
      const atFront = dim.getBlock({ x: Math.floor(px + nx * 0.5), y: b.y, z: Math.floor(pz + nz * 0.5) });
      const aboveFront = dim.getBlock({ x: Math.floor(px + nx * 0.5), y: b.y + 1, z: Math.floor(pz + nz * 0.5) });
      if (aboveFront && !aboveFront.isAir && belowFront && belowFront.isAir) {
        baseY = b.y - 1;
      } else if (atFront && !atFront.isAir) {
        baseY = b.y;
      }
    } catch {}

    const yaw = yawFromNormal(nx, nz);
    return {
      dimensionId: dimId,
      orientation: "vertical",
      pos: { x: px, y: baseY + 0.02, z: pz },
      center: { x: px + nx * 0.35, y: baseY + 1.0, z: pz + nz * 0.35 },
      exitPos: { x: px + nx * 1.15, y: baseY + 0.08, z: pz + nz * 1.15 },
      normal: { x: nx, y: 0, z: nz },
      yaw,
      exitYaw: yaw,
      isMidAir: false,
      surfaceLabel: `Parede (${Math.round(dist)}m)`,
      beamStart: head,
      beamEnd: { x: px, y: baseY + 1.0, z: pz },
    };
  }

  // Nothing hit within 50 blocks -> Open floating mid-air portal at the exact 50-block limit!
  const tx = head.x + dir.x * maxDist;
  const ty = clampY(dimId, head.y + dir.y * maxDist);
  const tz = head.z + dir.z * maxDist;

  // Face back toward the shooter
  const hLen = Math.hypot(dir.x, dir.z) || 1;
  const nx = -dir.x / hLen;
  const nz = -dir.z / hLen;
  const yaw = yawFromNormal(nx, nz);

  return {
    dimensionId: dimId,
    orientation: "vertical",
    pos: { x: tx, y: ty - 1.0, z: tz },
    center: { x: tx, y: ty, z: tz },
    exitPos: { x: tx + nx * 1.15, y: ty - 0.9, z: tz + nz * 1.15 },
    normal: { x: nx, y: 0, z: nz },
    yaw,
    exitYaw: yaw,
    isMidAir: true,
    surfaceLabel: `No ar (limite ${maxDist}m)`,
    beamStart: head,
    beamEnd: { x: tx, y: ty, z: tz },
  };
}

function spawnBeamParticles(dim, start, end, color) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  const dist = Math.hypot(dx, dy, dz);
  const steps = Math.min(34, Math.max(4, Math.floor(dist / 1.5)));
  const particleId = `spacecontrol:portal_beam_${color}`;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const loc = {
      x: start.x + dx * t,
      y: start.y + dy * t,
      z: start.z + dz * t,
    };
    try {
      dim.spawnParticle(particleId, loc);
    } catch {}
  }
}

function removePortalEntity(record) {
  if (!record) return;
  try {
    if (record.entityId) {
      const ent = world.getEntity(record.entityId);
      if (ent && ent.isValid()) {
        ent.remove();
        return;
      }
    }
    // Fallback: search near portal position for matching uid tag
    const dim = world.getDimension(record.dimensionId);
    for (const ent of dim.getEntities({
      type: PORTAL_ENTITY_ID,
      location: record.pos,
      maxDistance: 3,
    })) {
      if (ent.hasTag(`sc_p_${record.uid}`)) {
        ent.remove();
      }
    }
  } catch {}
}

function spawnPortalVisualEntity(record) {
  try {
    const dim = world.getDimension(record.dimensionId);
    const ent = dim.spawnEntity(PORTAL_ENTITY_ID, record.pos);
    ent.triggerEvent(record.colorEvent);
    ent.triggerEvent(record.orientation === "horizontal" ? "spacecontrol:set_horizontal" : "spacecontrol:set_vertical");
    ent.setRotation({ x: 0, y: record.yaw });
    ent.addTag(`sc_p_${record.uid}`);
    record.entityId = ent.id;
    try {
      dim.spawnParticle(`spacecontrol:portal_spark_${record.color}`, record.center);
    } catch {}
    return ent;
  } catch {
    return null;
  }
}

function formatPortalSummary(rec) {
  if (!rec) return "§8Inativo";
  const x = Math.round(rec.pos.x);
  const y = Math.round(rec.pos.y);
  const z = Math.round(rec.pos.z);
  const dimName = getDimensionDisplayName(rec.dimensionId);
  const airTag = rec.isMidAir ? " §7(Ar)" : "";
  return `§f${x}, ${y}, ${z} §7(${dimName})${airTag}`;
}

/**
 * Called when a player uses any of the 3 Portal Guns.
 * Snapshots exact aim immediately and opens a clean selection menu.
 */
export function handlePortalGunUse(player, item, gunKey) {
  // Check if player is frozen by The World
  if (isEntityFrozenByTimeStop(player)) {
    return;
  }

  const check = validateItemOwnership(player, item);
  if (!check.ok) {
    player.sendMessage(check.reason);
    try {
      player.playSound("note.bass", { pitch: 0.6, volume: 0.8 });
    } catch {}
    return;
  }

  const gunCfg = PORTAL_GUN_CONFIG[gunKey];
  if (!gunCfg) return;

  // Enforce dimension restrictions
  if (!gunCfg.allowedDimensions.includes(player.dimension.id)) {
    const allowedLabel = gunCfg.allowedDimensions.map(getDimensionDisplayName).join(", ");
    player.sendMessage(
      `${ADDON_PREFIX} §cA ${gunCfg.displayName} §csó funciona em: §e${allowedLabel}§c!`
    );
    try {
      player.playSound("note.bass", { pitch: 0.5, volume: 0.9 });
    } catch {}
    return;
  }

  if (openMenuPlayers.has(player.id)) return;
  openMenuPlayers.add(player.id);

  // Snapshot exact raycast target BEFORE opening the menu!
  const placement = computePortalPlacement(player, gunCfg);
  const pair = getOrCreatePair(player.id, player.name, gunKey);

  const form = new ActionFormData()
    .title(`${gunCfg.displayName}`)
    .body(
      `§7Mira atual: §f${placement.surfaceLabel}\n` +
        `${gunCfg.entry.label}§7: ${formatPortalSummary(pair.entry)}\n` +
        `${gunCfg.exit.label}§7: ${formatPortalSummary(pair.exit)}\n\n` +
        `§7Escolha qual portal deseja abrir no ponto mirado:`
    )
    .button(`§l${gunCfg.entry.label}\n§r§7Abrir no ponto mirado`)
    .button(`§l${gunCfg.exit.label}\n§r§7Abrir no ponto mirado`)
    .button("§cFechar Portais\n§7Remover ambos desta arma");

  form
    .show(player)
    .then((res) => {
      openMenuPlayers.delete(player.id);
      if (res.canceled || res.selection === undefined) return;
      if (!player.isValid()) return;
      if (isEntityFrozenByTimeStop(player)) return;

      const currentPair = getOrCreatePair(player.id, player.name, gunKey);

      if (res.selection === 0) {
        openPortalSlot(player, gunCfg, currentPair, "entry", placement);
      } else if (res.selection === 1) {
        openPortalSlot(player, gunCfg, currentPair, "exit", placement);
      } else if (res.selection === 2) {
        closeGunPortals(player, gunCfg, currentPair);
      }
    })
    .catch(() => {
      openMenuPlayers.delete(player.id);
    });
}

function openPortalSlot(player, gunCfg, pair, slot, placement) {
  const slotCfg = slot === "entry" ? gunCfg.entry : gunCfg.exit;

  // Remove previous portal in this slot if it exists
  if (pair[slot]) {
    removePortalEntity(pair[slot]);
  }

  const uid = `${player.id.slice(-5)}_${gunCfg.key.slice(0, 2)}_${slot[0]}_${Date.now().toString(36)}`;
  const record = {
    uid,
    slot,
    color: slotCfg.color,
    colorEvent: slotCfg.event,
    dimensionId: placement.dimensionId,
    orientation: placement.orientation,
    pos: placement.pos,
    center: placement.center,
    exitPos: placement.exitPos,
    normal: placement.normal,
    yaw: placement.yaw,
    exitYaw: placement.exitYaw,
    isMidAir: placement.isMidAir,
    entityId: null,
  };

  pair[slot] = record;

  // Spawn beam + visual portal entity
  try {
    const dim = world.getDimension(placement.dimensionId);
    spawnBeamParticles(dim, placement.beamStart, placement.beamEnd, slotCfg.color);
    spawnPortalVisualEntity(record);
    dim.playSound("mob.endermen.portal", placement.center, { pitch: slot === "entry" ? 1.15 : 0.9, volume: 0.9 });
  } catch {}

  try {
    player.playSound("beacon.activate", { pitch: slot === "entry" ? 1.55 : 1.25, volume: 0.6 });
  } catch {}

  savePortalsStore();

  const linkedText = pair.entry && pair.exit ? " §a(Link bidirecional ativo!)" : " §7(Abra o outro portal para conectar)";
  player.onScreenDisplay.setActionBar(`${slotCfg.label} §faberto!${linkedText}`);
}

function closeGunPortals(player, gunCfg, pair) {
  let closed = 0;
  if (pair.entry) {
    removePortalEntity(pair.entry);
    pair.entry = null;
    closed++;
  }
  if (pair.exit) {
    removePortalEntity(pair.exit);
    pair.exit = null;
    closed++;
  }
  savePortalsStore();

  if (closed > 0) {
    player.sendMessage(`${ADDON_PREFIX} §ePortais da ${gunCfg.displayName} §efechados.`);
    try {
      player.playSound("beacon.deactivate", { pitch: 1.2, volume: 0.7 });
    } catch {}
  } else {
    player.sendMessage(`${ADDON_PREFIX} §7Nenhum portal ativo para fechar.`);
  }
}

// ==============================================================================
// PORTAL TELEPORTATION & PERSISTENT VISUAL GUARDIAN
// ==============================================================================

function teleportThroughPortal(entity, sourcePortal, destPortal) {
  const now = system.currentTick;
  const cdUntil = entityPortalCooldown.get(entity.id) || 0;
  if (now < cdUntil) return;

  // Frozen entities cannot traverse portals while Time Stop holds them (immune players CAN!)
  if (isEntityFrozenByTimeStop(entity)) return;

  let destDim;
  try {
    destDim = world.getDimension(destPortal.dimensionId);
  } catch {
    return;
  }

  const isPlayer = entity.typeId === "minecraft:player";
  const isProjectile = PROJECTILE_TYPE_IDS.has(entity.typeId);
  const isItem = entity.typeId === "minecraft:item";

  // Set cooldown BEFORE teleporting so double-triggers never occur
  entityPortalCooldown.set(entity.id, now + 26);

  try {
    const srcDim = entity.dimension;
    // Preserve player pitch slightly while orienting outward from exit portal
    const rot = isPlayer
      ? { x: entity.getRotation().x * 0.5, y: destPortal.exitYaw }
      : { x: 0, y: destPortal.exitYaw };

    let prevSpeed = 0;
    if (isProjectile) {
      try {
        const v = entity.getVelocity();
        prevSpeed = Math.max(0.65, Math.hypot(v.x, v.y, v.z));
      } catch {
        prevSpeed = 1.0;
      }
    }

    // Smooth teleport (for non-players, safely fails if destination chunk is unloaded)
    entity.teleport(destPortal.exitPos, {
      dimension: destDim,
      rotation: rot,
      keepVelocity: false,
    });

    // Give projectiles & items a clean gentle exit nudge along destination normal so they emerge smoothly
    if (isProjectile) {
      try {
        entity.clearVelocity();
        entity.applyImpulse({
          x: destPortal.normal.x * prevSpeed,
          y: destPortal.normal.y * prevSpeed + (destPortal.normal.y === 0 ? 0.08 : 0),
          z: destPortal.normal.z * prevSpeed,
        });
      } catch {}
    } else if (isItem) {
      try {
        entity.clearVelocity();
        entity.applyImpulse({
          x: destPortal.normal.x * 0.28,
          y: destPortal.normal.y * 0.22 + 0.12,
          z: destPortal.normal.z * 0.28,
        });
      } catch {}
    }

    // Visual & sound feedback on both portals
    try {
      srcDim.spawnParticle(`spacecontrol:portal_spark_${sourcePortal.color}`, sourcePortal.center);
      srcDim.playSound("mob.endermen.portal", sourcePortal.center, { pitch: 1.1, volume: 0.75 });
    } catch {}
    try {
      destDim.spawnParticle(`spacecontrol:portal_spark_${destPortal.color}`, destPortal.center);
      destDim.playSound("mob.endermen.portal", destPortal.center, { pitch: 1.35, volume: 0.85 });
    } catch {}
  } catch {
    // Destination chunk unloaded for non-player entity — clear cooldown so it can try again if loaded later
    entityPortalCooldown.delete(entity.id);
  }
}

function checkPortalCrossing(srcPortal, destPortal) {
  let dim;
  try {
    dim = world.getDimension(srcPortal.dimensionId);
  } catch {
    return;
  }

  const radius = srcPortal.orientation === "horizontal" ? 1.15 : 1.18;
  let entities;
  try {
    entities = dim.getEntities({
      location: srcPortal.center,
      maxDistance: radius,
      excludeTypes: [PORTAL_ENTITY_ID],
    });
  } catch {
    return;
  }

  for (const ent of entities) {
    if (!ent || !ent.isValid()) continue;
    // Vertical check so entities walking directly above/below a wall portal don't prematurely trigger
    const dy = Math.abs((ent.location.y + (ent.typeId === "minecraft:player" ? 0.9 : 0.3)) - srcPortal.center.y);
    if (srcPortal.orientation === "vertical" && dy > 1.35) continue;
    if (srcPortal.orientation === "horizontal" && dy > 1.15) continue;

    teleportThroughPortal(ent, srcPortal, destPortal);
  }
}

/**
 * Every 2 ticks: check bidirectional portal crossings & emit subtle ambient portal sparks.
 */
export function tickPortals() {
  const store = getPortalsStore();
  const tick = system.currentTick;
  const doAmbient = tick % 12 === 0;

  for (const key in store) {
    const pair = store[key];
    if (!pair) continue;

    if (doAmbient) {
      if (pair.entry) emitAmbientPortal(pair.entry);
      if (pair.exit) emitAmbientPortal(pair.exit);
    }

    if (pair.entry && pair.exit) {
      // Bidirectional: Entry -> Exit AND Exit -> Entry
      checkPortalCrossing(pair.entry, pair.exit);
      checkPortalCrossing(pair.exit, pair.entry);
    }
  }

  // Cleanup expired cooldown entries periodically
  if (tick % 200 === 0) {
    for (const [eid, until] of entityPortalCooldown) {
      if (tick >= until) entityPortalCooldown.delete(eid);
    }
  }
}

function emitAmbientPortal(portal) {
  try {
    const dim = world.getDimension(portal.dimensionId);
    dim.spawnParticle(`spacecontrol:portal_spark_${portal.color}`, portal.center);
  } catch {}
}

/**
 * Runs every 2 seconds (40 ticks):
 * 1) Ensures every active saved portal in a loaded chunk has its visual entity alive & properly aligned.
 * 2) Removes any orphaned/stale `spacecontrol:portal` entities whose uid is no longer in the saved store.
 */
export function tickPortalVisualGuardian() {
  const store = getPortalsStore();
  const validUids = new Set();
  const activeRecords = [];

  for (const key in store) {
    const pair = store[key];
    if (!pair) continue;
    if (pair.entry) {
      validUids.add(pair.entry.uid);
      activeRecords.push(pair.entry);
    }
    if (pair.exit) {
      validUids.add(pair.exit.uid);
      activeRecords.push(pair.exit);
    }
  }

  // 1. Clean up orphaned portal entities across loaded chunks
  const foundByUid = new Map();
  for (const dimId of DIMENSION_IDS) {
    try {
      const dim = world.getDimension(dimId);
      for (const ent of dim.getEntities({ type: PORTAL_ENTITY_ID })) {
        const tag = ent.getTags().find((t) => t.startsWith("sc_p_"));
        const uid = tag ? tag.slice(5) : null;
        if (!uid || !validUids.has(uid) || foundByUid.has(uid)) {
          ent.remove();
        } else {
          foundByUid.set(uid, ent);
        }
      }
    } catch {}
  }

  // 2. Respawn any missing visual entity whose chunk IS currently loaded
  let dirty = false;
  for (const rec of activeRecords) {
    const existing = foundByUid.get(rec.uid);
    if (existing && existing.isValid()) {
      if (rec.entityId !== existing.id) {
        rec.entityId = existing.id;
        dirty = true;
      }
      continue;
    }

    // Check if chunk is loaded before respawning
    try {
      const dim = world.getDimension(rec.dimensionId);
      const safeY = clampY(rec.dimensionId, Math.floor(rec.pos.y));
      const blk = dim.getBlock({ x: Math.floor(rec.pos.x), y: safeY, z: Math.floor(rec.pos.z) });
      if (blk !== undefined) {
        spawnPortalVisualEntity(rec);
        dirty = true;
      }
    } catch {}
  }

  if (dirty) {
    savePortalsStore();
  }
}

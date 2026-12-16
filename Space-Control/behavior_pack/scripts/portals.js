// Space-Control v1.0.1 - Portal Guns, 50-Block Raycast, Persistent Bidirectional Portals
import { world, system, Direction } from "@minecraft/server";
import { ActionFormData, FormCancelationReason } from "@minecraft/server-ui";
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

function isValidEnt(ent) {
  if (!ent) return false;
  try {
    return typeof ent.isValid === "function" ? ent.isValid() : Boolean(ent.isValid);
  } catch {
    return false;
  }
}

// Anti-ping-pong teleport cooldown per entityId -> { untilTick, holdPortalUid, holdCenter, holdDimId }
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
        // -1.92 avoids clipping player feet into floor in 2-block-tall rooms
        exitPos: { x: cx, y: b.y - 1.92, z: cz },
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

    // Snap vertical bottom Y nicely so a 2-block-tall wall portal rests cleanly on floor
    let baseY = b.y;
    const frontX = b.x + nx;
    const frontZ = b.z + nz;
    try {
      const belowFront = dim.getBlock({ x: frontX, y: b.y - 1, z: frontZ });
      const twoBelowFront = dim.getBlock({ x: frontX, y: b.y - 2, z: frontZ });
      const aboveFront = dim.getBlock({ x: frontX, y: b.y + 1, z: frontZ });
      if (aboveFront && !aboveFront.isAir && belowFront && belowFront.isAir) {
        baseY = b.y - 1;
      } else if (belowFront && belowFront.isAir && twoBelowFront && !twoBelowFront.isAir) {
        // Aiming at eye-height on a ground-level wall outdoors -> rest portal flush on floor
        baseY = b.y - 1;
      }
    } catch {}

    // Dynamic safe exit distance: avoid suffocating inside opposite wall in 1-block-wide hallways!
    let exitOffset = 0.82;
    try {
      const secondBlock = dim.getBlock({ x: b.x + nx * 2, y: baseY, z: b.z + nz * 2 });
      const secondHead = dim.getBlock({ x: b.x + nx * 2, y: baseY + 1, z: b.z + nz * 2 });
      if ((secondBlock && !secondBlock.isAir) || (secondHead && !secondHead.isAir)) {
        exitOffset = 0.52;
      }
    } catch {}

    const yaw = yawFromNormal(nx, nz);
    return {
      dimensionId: dimId,
      orientation: "vertical",
      pos: { x: px, y: baseY + 0.02, z: pz },
      center: { x: px + nx * 0.35, y: baseY + 1.0, z: pz + nz * 0.35 },
      exitPos: { x: px + nx * exitOffset, y: baseY + 0.06, z: pz + nz * exitOffset },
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
    exitPos: { x: tx + nx * 0.95, y: ty - 0.9, z: tz + nz * 0.95 },
    normal: { x: nx, y: 0, z: nz },
    yaw,
    exitYaw: yaw,
    isMidAir: true,
    surfaceLabel: `No ar (limite ${maxDist}m)`,
    beamStart: head,
    beamEnd: { x: tx, y: ty, z: tz },
  };
}

function normalizeYaw180(yaw) {
  let y = Number(yaw) || 0;
  while (y > 180) y -= 360;
  while (y < -180) y += 360;
  return Math.max(-180, Math.min(180, y));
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
      if (isValidEnt(ent)) {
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

function syncPortalEntityYaw(ent, record) {
  try {
    ent.setRotation({ x: 0, y: 0 });
  } catch {}
  try {
    ent.setProperty("spacecontrol:yaw", normalizeYaw180(record.yaw));
  } catch {}
}

function spawnPortalVisualEntity(record) {
  try {
    const dim = world.getDimension(record.dimensionId);
    const ent = dim.spawnEntity(PORTAL_ENTITY_ID, record.pos);
    ent.triggerEvent(record.colorEvent);
    ent.triggerEvent(record.orientation === "horizontal" ? "spacecontrol:set_horizontal" : "spacecontrol:set_vertical");
    syncPortalEntityYaw(ent, record);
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

function showFormWithBusyRetry(form, player, retriesLeft = 3) {
  return form.show(player).then((res) => {
    if (res.canceled && res.cancelationReason === FormCancelationReason.UserBusy && retriesLeft > 0) {
      return new Promise((resolve) => {
        system.runTimeout(() => {
          if (!isValidEnt(player)) {
            resolve({ canceled: true });
            return;
          }
          showFormWithBusyRetry(form, player, retriesLeft - 1).then(resolve).catch(() => resolve({ canceled: true }));
        }, 3);
      });
    }
    return res;
  });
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
    .title(`${gunCfg.uiTitle || gunCfg.plainName}`)
    .body(
      `§7Mira atual: §f${placement.surfaceLabel}\n` +
        `${gunCfg.entry.label}§7: ${formatPortalSummary(pair.entry)}\n` +
        `${gunCfg.exit.label}§7: ${formatPortalSummary(pair.exit)}\n\n` +
        `§7Escolha qual portal deseja abrir no ponto mirado:`
    )
    .button(`${gunCfg.entry.buttonLabel || gunCfg.entry.label}\n§r§8Abrir no ponto mirado`)
    .button(`${gunCfg.exit.buttonLabel || gunCfg.exit.label}\n§r§8Abrir no ponto mirado`)
    .button("§4§lFechar Portais\n§r§8Remover ambos desta arma");

  showFormWithBusyRetry(form, player, 3)
    .then((res) => {
      openMenuPlayers.delete(player.id);
      if (res.canceled || res.selection === undefined) return;
      if (!isValidEnt(player)) return;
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

function isEntityBlockedByCooldown(entity, srcPortal, now) {
  const cd = entityPortalCooldown.get(entity.id);
  if (!cd) return false;
  if (now < cd.untilTick) return true;

  // Hold-until-leave: if entity is still standing on the destination portal it just arrived at,
  // do NOT bounce it back until it actually steps away from that portal!
  if (cd.holdPortalUid === srcPortal.uid && entity.dimension.id === cd.holdDimId) {
    const loc = entity.location;
    const dx = loc.x - cd.holdCenter.x;
    const dy = loc.y + (entity.typeId === "minecraft:player" ? 0.9 : 0.3) - cd.holdCenter.y;
    const dz = loc.z - cd.holdCenter.z;
    if (Math.hypot(dx, dy, dz) < 1.35) {
      return true;
    }
    // Entity has stepped away from the destination portal -> release hold!
    entityPortalCooldown.delete(entity.id);
  }
  return false;
}

function teleportThroughPortal(entity, sourcePortal, destPortal) {
  const now = system.currentTick;
  if (isEntityBlockedByCooldown(entity, sourcePortal, now)) return;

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

  // Set hold-until-leave cooldown BEFORE teleporting so double-triggers & floor ping-pong never occur
  entityPortalCooldown.set(entity.id, {
    untilTick: now + 12,
    holdPortalUid: destPortal.uid,
    holdCenter: destPortal.center,
    holdDimId: destPortal.dimensionId,
  });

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

    // For ceiling portals, small entities (items/projectiles) emerge right under the ceiling instead of player-feet height
    const targetPos =
      !isPlayer && destPortal.normal && destPortal.normal.y === -1
        ? { x: destPortal.exitPos.x, y: destPortal.pos.y - 0.72, z: destPortal.exitPos.z }
        : destPortal.exitPos;

    // Smooth teleport (for non-players, safely fails if destination chunk is unloaded)
    entity.teleport(targetPos, {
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

    // If a player teleported into a freshly loaded chunk, ensure destination visual appears right away
    if (isPlayer) {
      system.runTimeout(() => {
        tickPortalVisualGuardian();
      }, 10);
    }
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

  const isVertical = srcPortal.orientation === "vertical";
  const radius = isVertical ? (srcPortal.isMidAir ? 1.15 : 0.92) : 1.12;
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
    if (!isValidEnt(ent)) continue;
    const loc = ent.location;

    // Vertical check so entities walking directly above/below a wall portal don't prematurely trigger
    const dy = Math.abs(loc.y + (ent.typeId === "minecraft:player" ? 0.9 : 0.3) - srcPortal.center.y);
    if (isVertical && dy > 1.3) continue;
    if (!isVertical && dy > 1.12) continue;

    // Prevent entities behind a 1-block-thick wall from triggering the wall portal on the other side
    if (isVertical && !srcPortal.isMidAir && srcPortal.normal) {
      const sideDot =
        (loc.x - srcPortal.pos.x) * srcPortal.normal.x +
        (loc.z - srcPortal.pos.z) * srcPortal.normal.z;
      if (sideDot < -0.05) continue;
    }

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

  // Cleanup stale cooldown entries periodically (entities that despawned or walked far away)
  if (tick % 200 === 0) {
    for (const [eid, cd] of entityPortalCooldown) {
      if (tick < cd.untilTick) continue;
      let ent = null;
      try {
        ent = world.getEntity(eid);
      } catch {}
      if (!isValidEnt(ent)) {
        entityPortalCooldown.delete(eid);
        continue;
      }
      if (ent.dimension.id !== cd.holdDimId) {
        entityPortalCooldown.delete(eid);
        continue;
      }
      const dx = ent.location.x - cd.holdCenter.x;
      const dy = ent.location.y - cd.holdCenter.y;
      const dz = ent.location.z - cd.holdCenter.z;
      if (Math.hypot(dx, dy, dz) >= 1.5) {
        entityPortalCooldown.delete(eid);
      }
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
    if (isValidEnt(existing)) {
      syncPortalEntityYaw(existing, rec);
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

// Space-Control v1.0.1 - The World (XP-Scaled Dimension Time Stop, Proportional Resistance, Accumulated Damage & Frozen Projectiles)
import { world, system, EntityDamageCause } from "@minecraft/server";
import {
  TW_PREFIX,
  THE_WORLD_CONFIG,
  PORTAL_ENTITY_ID,
  TIMESTOP_FOG_ID,
  TIMESTOP_FOG_TAG,
  PROJECTILE_TYPE_IDS,
  getDimensionDisplayName,
} from "./config.js";
import { saveRulesBackup, loadRulesBackup } from "./storage.js";
import {
  validateItemOwnership,
  findOwnedTheWorldInPlayer,
  setPlayerTheWorldVisualState,
} from "./registry.js";

function isValidEnt(ent) {
  if (!ent) return false;
  try {
    return typeof ent.isValid === "function" ? ent.isValid() : Boolean(ent.isValid);
  } catch {
    return false;
  }
}

// Active time stops per dimensionId -> TimeStopState
const activeTimeStops = new Map();

// Per-player activation cooldown: playerId -> tick when ready again (5s = 100 ticks)
const activatorCooldowns = new Map();

// Saved original world game rules while any Time Stop is running
let originalGameRules = null;

// Guard flag while unleashing accumulated damage so entityHurt ignores our burst
let isUnleashingDamage = false;

function pushTimeStopFog(player) {
  try {
    player.runCommandAsync(`fog @s remove ${TIMESTOP_FOG_TAG}`).catch(() => {});
    player.runCommandAsync(`fog @s push ${TIMESTOP_FOG_ID} ${TIMESTOP_FOG_TAG}`).catch(() => {});
  } catch {}
}

function removeTimeStopFog(player) {
  try {
    player.runCommandAsync(`fog @s remove ${TIMESTOP_FOG_TAG}`).catch(() => {});
  } catch {}
}

function playFade(player, r, g, b, fadeIn, hold, fadeOut) {
  try {
    player.camera.fade({
      fadeColor: { red: r, green: g, blue: b },
      fadeTime: { fadeInTime: fadeIn, holdTime: hold, fadeOutTime: fadeOut },
    });
  } catch {}
}

function refreshAbsorptionBuffer(entity, durationTicks) {
  try {
    const dur = Math.max(25, Math.min(20000, Math.floor(durationTicks || 40)));
    // Must removeEffect first in Bedrock so depleted yellow hearts actually refill!
    entity.removeEffect("absorption");
    entity.addEffect("absorption", dur, { amplifier: 9, showParticles: false });
  } catch {}
}

function applyFreezeEffects(entity, includePlayerLocks, remainingTicks = 40, initAbsorption = false) {
  try {
    entity.addEffect("slowness", 20, { amplifier: 255, showParticles: false });
    entity.addEffect("weakness", 20, { amplifier: 255, showParticles: false });
    if (initAbsorption) {
      refreshAbsorptionBuffer(entity, remainingTicks + 15);
    }
    if (includePlayerLocks) {
      entity.addEffect("mining_fatigue", 20, { amplifier: 255, showParticles: false });
    }
  } catch {}
}

function clearFreezeEffects(entity) {
  try {
    entity.removeEffect("slowness");
    entity.removeEffect("weakness");
    entity.removeEffect("mining_fatigue");
    entity.removeEffect("absorption");
  } catch {}
}

function freezeWorldRulesIfNeeded() {
  if (originalGameRules) return;
  try {
    originalGameRules = {
      doDaylightCycle: world.gameRules.doDaylightCycle,
      doWeatherCycle: world.gameRules.doWeatherCycle,
      randomTickSpeed: world.gameRules.randomTickSpeed,
    };
    saveRulesBackup(originalGameRules);
    world.gameRules.doDaylightCycle = false;
    world.gameRules.doWeatherCycle = false;
    world.gameRules.randomTickSpeed = 0;
  } catch {}
}

function restoreWorldRulesIfIdle() {
  if (activeTimeStops.size > 0) return;
  const backup = originalGameRules || loadRulesBackup();
  if (backup) {
    try {
      world.gameRules.doDaylightCycle = backup.doDaylightCycle;
      world.gameRules.doWeatherCycle = backup.doWeatherCycle;
      world.gameRules.randomTickSpeed = backup.randomTickSpeed;
    } catch {}
  }
  originalGameRules = null;
  saveRulesBackup(null);
}

/**
 * Restore world rules if the world was closed/crashed during an active Time Stop.
 */
export function initTimeStopRecovery() {
  const backup = loadRulesBackup();
  if (backup) {
    try {
      world.gameRules.doDaylightCycle = backup.doDaylightCycle;
      world.gameRules.doWeatherCycle = backup.doWeatherCycle;
      world.gameRules.randomTickSpeed = backup.randomTickSpeed;
    } catch {}
    saveRulesBackup(null);
  }
}

/**
 * Clean up fog / active watch visuals when a player spawns or rejoins.
 */
export function handlePlayerSpawnTimeStopSync(player) {
  if (!isValidEnt(player)) return;
  const state = activeTimeStops.get(player.dimension.id);
  if (!state) {
    removeTimeStopFog(player);
    setPlayerTheWorldVisualState(player, false);
    return;
  }
  pushTimeStopFog(player);
  if (player.id === state.activatorId) {
    setPlayerTheWorldVisualState(player, true);
  } else {
    evaluatePlayerResistance(player, state);
  }
}

/**
 * End Time Stop cleanly if its activator disconnects from the world.
 */
export function handlePlayerLeaveTimeStop(playerId) {
  for (const [dimId, state] of Array.from(activeTimeStops.entries())) {
    if (state.activatorId === playerId) {
      system.run(() => {
        endTimeStop(dimId, true);
      });
    }
  }
}

/**
 * Cancel explosions during Time Stop and queue primed TNT/TNT minecarts to detonate when time resumes!
 */
export function handleTimeStopBeforeExplosion(ev) {
  if (!ev || !ev.dimension) return;
  const state = activeTimeStops.get(ev.dimension.id);
  if (!state) return;

  ev.cancel = true;
  try {
    const src = ev.source;
    if (src && (src.typeId === "minecraft:tnt" || src.typeId === "minecraft:tnt_minecart")) {
      const loc = { x: src.location.x, y: src.location.y, z: src.location.z };
      state.queuedExplosions.push({ location: loc, radius: 4, causesFire: false, breaksBlocks: true });
    }
  } catch {}
}

export function isDimensionTimeStopped(dimensionId) {
  return activeTimeStops.has(dimensionId);
}

/**
 * Determine if `entity` is currently frozen by an active Time Stop.
 */
export function isEntityFrozenByTimeStop(entity) {
  if (!isValidEnt(entity)) return false;
  const state = activeTimeStops.get(entity.dimension.id);
  if (!state) return false;

  if (entity.typeId === "minecraft:player") {
    if (entity.id === state.activatorId) return false;
    const res = state.resistors.get(entity.id);
    if (res && res.active && system.currentTick < res.resistEndTick) {
      return false;
    }
    return true;
  }

  if (entity.typeId === PORTAL_ENTITY_ID) return false;
  // Freshly fired projectiles get a brief 3-tick flight before freezing mid-air
  if (state.freshProjectiles.has(entity.id)) return false;
  return true;
}

function evaluatePlayerResistance(player, state) {
  if (player.id === state.activatorId) return;
  if (state.resistors.has(player.id)) return;

  const ownedWatch = findOwnedTheWorldInPlayer(player);
  const lvl = player.level || 0;
  if (ownedWatch && lvl >= 1) {
    const resistTicks = lvl * 20;
    const resistEndTick = system.currentTick + resistTicks;
    state.resistors.set(player.id, {
      playerId: player.id,
      resistEndTick,
      maxSeconds: lvl,
      active: true,
    });
    setPlayerTheWorldVisualState(player, true);
    player.sendMessage(
      `${TW_PREFIX} §b${state.activatorName} parou o tempo! Seu relógio permite resistir por até §e${lvl}s§b (sem custo de XP ou cooldown).`
    );
    try {
      player.playSound("beacon.power", { pitch: 1.4, volume: 0.8 });
    } catch {}
  } else {
    state.resistors.set(player.id, {
      playerId: player.id,
      resistEndTick: 0,
      maxSeconds: 0,
      active: false,
    });
  }
}

/**
 * Called when a player uses `spacecontrol:the_world` or `spacecontrol:the_world_active`.
 */
export function handleTheWorldUse(player, item) {
  const check = validateItemOwnership(player, item);
  if (!check.ok) {
    player.sendMessage(check.reason);
    try {
      player.playSound("note.bass", { pitch: 0.6, volume: 0.8 });
    } catch {}
    return;
  }

  const dimId = player.dimension.id;
  const existing = activeTimeStops.get(dimId);

  // Case 1: Time Stop is ALREADY active in this dimension!
  if (existing) {
    if (existing.activatorId === player.id) {
      // 15-tick (0.75s) debounce prevents Bedrock's held-button item-swap bounce from instantly canceling Time Stop!
      if (system.currentTick - existing.startTick < 15) {
        return;
      }
      // Activator cancels early! (1 XP level was already paid on activation; 5s cooldown starts now)
      endTimeStop(dimId, true);
      return;
    }

    // Another player tries to use their watch during someone else's Time Stop -> blocked!
    const res = existing.resistors.get(player.id);
    if (res && res.active && system.currentTick < res.resistEndTick) {
      const rem = Math.max(0, (res.resistEndTick - system.currentTick) / 20).toFixed(1);
      player.sendMessage(
        `${TW_PREFIX} §eO tempo já está parado por §f${existing.activatorName}§e — seu relógio está resistindo automaticamente (§b${rem}s §erestantes)!`
      );
    } else {
      player.sendMessage(
        `${TW_PREFIX} §cO tempo já está parado por §f${existing.activatorName}§c!`
      );
    }
    try {
      player.playSound("note.bass", { pitch: 0.7, volume: 0.7 });
    } catch {}
    return;
  }

  // Case 2: Check 5-second activation cooldown
  const now = system.currentTick;
  const cdUntil = activatorCooldowns.get(player.id) || 0;
  if (now < cdUntil) {
    const remSec = ((cdUntil - now) / 20).toFixed(1);
    player.onScreenDisplay.setActionBar(`${TW_PREFIX} §cRecarregando... §e${remSec}s`);
    try {
      player.playSound("note.bass", { pitch: 0.55, volume: 0.75 });
    } catch {}
    return;
  }

  // Case 3: Check XP Level (duration = player.level seconds, unlimited; cost = 1 XP level)
  const xpLevel = player.level || 0;
  if (xpLevel < THE_WORLD_CONFIG.xpCostLevels) {
    player.sendMessage(
      `${TW_PREFIX} §cVocê precisa de pelo menos §e1 nível de XP §cpara ativar o The World!`
    );
    try {
      player.playSound("note.bass", { pitch: 0.5, volume: 0.9 });
    } catch {}
    return;
  }

  const durationSeconds = xpLevel; // Exact XP level -> seconds, no cap!
  const durationTicks = durationSeconds * 20;

  // Deduct 1 XP level immediately (even if canceled early)
  try {
    player.addLevels(-THE_WORLD_CONFIG.xpCostLevels);
  } catch {}

  startTimeStop(player, durationSeconds, durationTicks);
}

function startTimeStop(activator, durationSeconds, durationTicks) {
  const dim = activator.dimension;
  const dimId = dim.id;
  const now = system.currentTick;

  const state = {
    dimensionId: dimId,
    activatorId: activator.id,
    activatorName: activator.name,
    startTick: now,
    endTick: now + durationTicks,
    durationSeconds,
    // playerId -> { playerId, resistEndTick, maxSeconds, active }
    resistors: new Map(),
    // entityId -> { location, rotation, velocity, isLiving, isProjectile, isStuckProjectile, isItem, initialHp }
    frozenEntities: new Map(),
    // playerId -> { location, rotation, initialHp }
    frozenPlayers: new Map(),
    // projectileEntityId -> { freezeAtTick }
    freshProjectiles: new Map(),
    // targetEntityId -> { totalDamage, hits, attackerId, kbX, kbZ, lastCause, initialHp }
    accumulatedDamage: new Map(),
    // Canceled TNT / TNT minecart explosions to detonate when time resumes
    queuedExplosions: [],
    // track which players currently have the fog pushed
    foggedPlayerIds: new Set(),
  };

  activeTimeStops.set(dimId, state);
  freezeWorldRulesIfNeeded();

  // Transform activator's watch into active glowing spinning state!
  setPlayerTheWorldVisualState(activator, true);

  // Dramatic activation wave, fade & sounds for everyone in this dimension
  try {
    dim.spawnParticle("spacecontrol:timestop_wave", {
      x: activator.location.x,
      y: activator.location.y + 1.0,
      z: activator.location.z,
    });
  } catch {}

  const dimName = getDimensionDisplayName(dimId);
  for (const p of world.getAllPlayers()) {
    if (!isValidEnt(p) || p.dimension.id !== dimId) continue;

    pushTimeStopFog(p);
    state.foggedPlayerIds.add(p.id);
    playFade(p, 0.95, 0.82, 0.25, 0.08, 0.14, 0.45);

    try {
      p.playSound("mob.warden.sonic_boom", { pitch: 0.55, volume: 0.85 });
      p.playSound("block.end_portal.spawn", { pitch: 0.65, volume: 0.75 });
    } catch {}

    if (p.id === activator.id) {
      p.sendMessage(
        `${TW_PREFIX} §e✦ TEMPO PARADO §7(${dimName}) por §6${durationSeconds}s§7! §8(-1 nível de XP)`
      );
    } else {
      evaluatePlayerResistance(p, state);
      const res = state.resistors.get(p.id);
      if (!res || !res.active) {
        p.sendMessage(`${TW_PREFIX} §c${activator.name} parou o tempo!`);
      }
    }
  }

  // Immediately snapshot all existing non-player entities in this dimension
  snapshotInitialDimensionEntities(dim, state);
}

function snapshotInitialDimensionEntities(dim, state) {
  try {
    for (const ent of dim.getEntities()) {
      if (!isValidEnt(ent)) continue;
      if (ent.typeId === "minecraft:player" || ent.typeId === PORTAL_ENTITY_ID) continue;
      captureFrozenEntity(ent, state);
    }
  } catch {}
}

function captureFrozenEntity(ent, state) {
  if (state.frozenEntities.has(ent.id)) return;
  let vel = { x: 0, y: 0, z: 0 };
  try {
    const v = ent.getVelocity();
    vel = { x: v.x, y: v.y, z: v.z };
  } catch {}

  let rot = { x: 0, y: 0 };
  try {
    const r = ent.getRotation();
    rot = { x: r.x, y: r.y };
  } catch {}

  const hpComp = ent.getComponent("minecraft:health");
  const isLiving = Boolean(hpComp);
  const initialHp = hpComp ? hpComp.currentValue : null;
  const isProjectile = PROJECTILE_TYPE_IDS.has(ent.typeId);
  const isItem = ent.typeId === "minecraft:item";
  const speed = Math.hypot(vel.x, vel.y, vel.z);
  const isStuckProjectile = isProjectile && speed < 0.02;

  state.frozenEntities.set(ent.id, {
    location: { x: ent.location.x, y: ent.location.y, z: ent.location.z },
    rotation: rot,
    velocity: vel,
    isLiving,
    isProjectile,
    isStuckProjectile,
    isItem,
    initialHp,
  });

  if (!isStuckProjectile) {
    try {
      ent.clearVelocity();
    } catch {}
  }
  if (isLiving) {
    const remTicks = Math.max(20, state.endTick - system.currentTick);
    applyFreezeEffects(ent, false, remTicks, true);
  }
}

/**
 * Called from main.js on `world.afterEvents.entitySpawn`.
 * Projectiles fired during Time Stop fly for 3 ticks and then freeze mid-air!
 */
export function handleTimeStopEntitySpawn(entity) {
  if (!isValidEnt(entity)) return;
  const state = activeTimeStops.get(entity.dimension.id);
  if (!state) return;
  if (entity.typeId === PORTAL_ENTITY_ID || entity.typeId === "minecraft:player") return;

  if (PROJECTILE_TYPE_IDS.has(entity.typeId)) {
    state.freshProjectiles.set(entity.id, {
      freezeAtTick: system.currentTick + THE_WORLD_CONFIG.projectileFreezeDelayTicks,
    });
  }
}

/**
 * Called from main.js on `world.afterEvents.entityHurt`.
 * Accumulates damage & knockback dealt to frozen targets during Time Stop!
 */
export function handleTimeStopEntityHurt(ev) {
  if (isUnleashingDamage) return;
  const target = ev.hurtEntity;
  if (!isValidEnt(target)) return;
  const state = activeTimeStops.get(target.dimension.id);
  if (!state) return;

  // Only accumulate damage on targets that are FROZEN (activator & resisting players take normal hits if fighting each other!)
  if (!isEntityFrozenByTimeStop(target)) return;

  const dmg = ev.damage || 0;
  if (dmg <= 0) return;

  const snap =
    target.typeId === "minecraft:player"
      ? state.frozenPlayers.get(target.id)
      : state.frozenEntities.get(target.id);

  const attacker = ev.damageSource?.damagingEntity;
  let rec = state.accumulatedDamage.get(target.id);
  if (!rec) {
    rec = {
      totalDamage: 0,
      hits: 0,
      attackerId: attacker?.id || state.activatorId,
      kbX: 0,
      kbZ: 0,
      lastCause: ev.damageSource?.cause || EntityDamageCause.entityAttack,
      initialHp: snap?.initialHp ?? null,
    };
    state.accumulatedDamage.set(target.id, rec);
  }

  rec.totalDamage += dmg;
  rec.hits += 1;
  if (isValidEnt(attacker)) {
    rec.attackerId = attacker.id;
    const dx = target.location.x - attacker.location.x;
    const dz = target.location.z - attacker.location.z;
    const len = Math.hypot(dx, dz) || 1;
    rec.kbX += dx / len;
    rec.kbZ += dz / len;
  }

  // Lock red HP at exact pre-freeze initialHp (NEVER over-heal wounded targets!)
  // and cleanly refill yellow absorption hearts so heavy combos never kill mid-timestop.
  try {
    const hp = target.getComponent("minecraft:health");
    if (hp && hp.currentValue > 0 && snap && typeof snap.initialHp === "number") {
      const targetHp = Math.min(hp.effectiveMax, snap.initialHp);
      if (Math.abs(hp.currentValue - targetHp) > 0.01) {
        hp.setCurrentValue(targetHp);
      }
    }
    const remTicks = Math.max(25, state.endTick - system.currentTick + 15);
    refreshAbsorptionBuffer(target, remTicks);
  } catch {}

  // Immediately re-lock frozen target's position (zero knockback until time resumes!)
  if (snap) {
    try {
      target.teleport(snap.location, { rotation: snap.rotation, keepVelocity: false });
      target.clearVelocity();
    } catch {}
  }

  // Crisp visual & audio cue of stacked damage
  try {
    target.dimension.spawnParticle("spacecontrol:timestop_aura", {
      x: target.location.x,
      y: target.location.y + 1.0,
      z: target.location.z,
    });
    target.dimension.playSound("random.orb", target.location, { pitch: 1.7, volume: 0.65 });
  } catch {}

  if (isValidEnt(attacker) && attacker.typeId === "minecraft:player") {
    attacker.onScreenDisplay.setActionBar(
      `§6⚡ Dano Acumulado: §c${rec.totalDamage.toFixed(1)} HP §7(${rec.hits} ${rec.hits === 1 ? "golpe" : "golpes"})`
    );
  }
}

/**
 * Main 1-tick heartbeat for all active Time Stops.
 */
export function tickTimeStops() {
  if (activeTimeStops.size === 0) return;

  const now = system.currentTick;
  const expiredDims = [];

  for (const [dimId, state] of activeTimeStops) {
    if (now >= state.endTick) {
      expiredDims.push(dimId);
      continue;
    }

    let dim;
    try {
      dim = world.getDimension(dimId);
    } catch {
      expiredDims.push(dimId);
      continue;
    }

    const remainingTicks = state.endTick - now;
    const remainingSecStr = (remainingTicks / 20).toFixed(1);
    const isWholeSecond = (now - state.startTick) % 20 === 0;
    const isHalfSecond = (now - state.startTick) % 10 === 0;

    // 1. Handle all players in this dimension (and remove fog if someone left the dimension)
    let activatorAlive = false;
    for (const p of world.getAllPlayers()) {
      if (!isValidEnt(p)) continue;

      if (p.id === state.activatorId) {
        try {
          const hp = p.getComponent("minecraft:health");
          activatorAlive = !hp || hp.currentValue > 0;
        } catch {
          activatorAlive = true;
        }
      }

      if (p.dimension.id !== dimId) {
        if (state.foggedPlayerIds.has(p.id)) {
          removeTimeStopFog(p);
          state.foggedPlayerIds.delete(p.id);
          if (p.id !== state.activatorId) {
            setPlayerTheWorldVisualState(p, false);
          }
        }
        continue;
      }

      // Push fog to anyone who just arrived in the frozen dimension
      if (!state.foggedPlayerIds.has(p.id)) {
        pushTimeStopFog(p);
        state.foggedPlayerIds.add(p.id);
      }

      // Activator: completely free to move & act!
      if (p.id === state.activatorId) {
        if (isHalfSecond) {
          setPlayerTheWorldVisualState(p, true);
        }
        if (now % 4 === 0) {
          p.onScreenDisplay.setActionBar(
            `§6⏱ THE WORLD §8| §eTempo Parado: §f${remainingSecStr}s §7(Use de novo p/ encerrar)`
          );
        }
        if (isWholeSecond) {
          try {
            p.playSound("note.hat", { pitch: remainingTicks <= 60 ? 1.6 : 1.1, volume: 0.45 });
            dim.spawnParticle("spacecontrol:timestop_aura", {
              x: p.location.x,
              y: p.location.y + 1.0,
              z: p.location.z,
            });
          } catch {}
        }
        continue;
      }

      // Evaluate resistance for other players (handles mid-stop arrival too)
      if (!state.resistors.has(p.id)) {
        evaluatePlayerResistance(p, state);
      }

      const res = state.resistors.get(p.id);
      let canMove = false;
      if (res && res.active) {
        // Must STILL possess their own bound The World in inventory AND have remaining resistance time!
        const stillHasWatch = Boolean(findOwnedTheWorldInPlayer(p));
        if (!stillHasWatch) {
          res.active = false;
          setPlayerTheWorldVisualState(p, false);
          p.sendMessage(`${TW_PREFIX} §cVocê perdeu seu relógio — o tempo te congelou!`);
        } else if (now >= res.resistEndTick) {
          res.active = false;
          setPlayerTheWorldVisualState(p, false);
          p.sendMessage(`${TW_PREFIX} §cSeu tempo de resistência (${res.maxSeconds}s) acabou — congelado!`);
          try {
            p.playSound("block.bell.hit", { pitch: 0.5, volume: 0.85 });
          } catch {}
        } else {
          canMove = true;
        }
      }

      if (canMove) {
        if (isHalfSecond) {
          setPlayerTheWorldVisualState(p, true);
        }
        if (now % 4 === 0) {
          const resRem = Math.max(0, (res.resistEndTick - now) / 20).toFixed(1);
          p.onScreenDisplay.setActionBar(
            `§b⏱ RESISTINDO §8| §eRestante: §f${resRem}s §7(Parado por ${state.activatorName})`
          );
        }
        if (isWholeSecond) {
          try {
            p.playSound("note.hat", { pitch: 1.25, volume: 0.4 });
          } catch {}
        }
      } else {
        // FROZEN PLAYER!
        let snap = state.frozenPlayers.get(p.id);
        let justFroze = false;
        if (!snap) {
          let initHp = null;
          try {
            const hp = p.getComponent("minecraft:health");
            if (hp) initHp = hp.currentValue;
          } catch {}
          snap = {
            location: { x: p.location.x, y: p.location.y, z: p.location.z },
            rotation: p.getRotation(),
            initialHp: initHp,
          };
          state.frozenPlayers.set(p.id, snap);
          justFroze = true;
        }
        try {
          p.teleport(snap.location, { rotation: snap.rotation, keepVelocity: false });
        } catch {}
        if (justFroze || now % 5 === 0) {
          applyFreezeEffects(p, true, remainingTicks, justFroze);
        }
        if (now % 5 === 0) {
          p.onScreenDisplay.setActionBar(
            `§c❄ TEMPO PARADO §8| §7Imobilizado por §e${state.activatorName}`
          );
        }
      }
    }

    if (!activatorAlive) {
      expiredDims.push(dimId);
      continue;
    }

    // 2. Promote fresh projectiles once their 3-tick launch window elapses
    for (const [projId, info] of state.freshProjectiles) {
      if (now < info.freezeAtTick) continue;
      state.freshProjectiles.delete(projId);
      try {
        const proj = world.getEntity(projId);
        if (isValidEnt(proj) && proj.dimension.id === dimId) {
          captureFrozenEntity(proj, state);
          dim.spawnParticle("spacecontrol:timestop_aura", proj.location);
        }
      } catch {}
    }

    // 3. Freeze all non-player entities in this dimension
    let entities = [];
    try {
      entities = dim.getEntities();
    } catch {}

    for (const ent of entities) {
      if (!isValidEnt(ent)) continue;
      if (ent.typeId === "minecraft:player" || ent.typeId === PORTAL_ENTITY_ID) continue;
      if (state.freshProjectiles.has(ent.id)) continue;

      if (!state.frozenEntities.has(ent.id)) {
        captureFrozenEntity(ent, state);
      }

      const snap = state.frozenEntities.get(ent.id);
      if (!snap) continue;

      // Skip per-tick teleport on already-stuck arrows/tridents (avoids 20Hz ground-hit sound spam!)
      if (!snap.isStuckProjectile) {
        let shouldTeleport = true;
        if (snap.isItem) {
          const loc = ent.location;
          const drift = Math.hypot(
            loc.x - snap.location.x,
            loc.y - snap.location.y,
            loc.z - snap.location.z
          );
          shouldTeleport = drift > 0.01;
        }
        if (shouldTeleport) {
          try {
            ent.teleport(snap.location, { rotation: snap.rotation, keepVelocity: false });
            ent.clearVelocity();
          } catch {}
        }
      }

      if (snap.isLiving && now % 5 === 0) {
        applyFreezeEffects(ent, false, remainingTicks, false);
      }

      if (snap.isProjectile && !snap.isStuckProjectile && isHalfSecond) {
        try {
          dim.spawnParticle("spacecontrol:timestop_aura", snap.location);
        } catch {}
      }
    }
  }

  for (const dimId of expiredDims) {
    endTimeStop(dimId, false);
  }
}

function endTimeStop(dimId, canceledEarly) {
  const state = activeTimeStops.get(dimId);
  if (!state) return;

  activeTimeStops.delete(dimId);
  restoreWorldRulesIfIdle();

  // Apply 5-second cooldown ONLY to the activator (resisting players get NO cooldown!)
  activatorCooldowns.set(state.activatorId, system.currentTick + THE_WORLD_CONFIG.cooldownTicks);

  // 1. Restore players (fog, active watches, freeze effects, sounds, resume fade)
  for (const p of world.getAllPlayers()) {
    if (!isValidEnt(p)) continue;

    if (state.foggedPlayerIds.has(p.id) || p.dimension.id === dimId) {
      removeTimeStopFog(p);
      playFade(p, 0.7, 0.92, 1.0, 0.05, 0.05, 0.35);
      try {
        p.playSound("block.end_portal.spawn", { pitch: 1.45, volume: 0.65 });
      } catch {}
    }

    if (p.id === state.activatorId || state.resistors.has(p.id)) {
      setPlayerTheWorldVisualState(p, false);
    }

    if (state.frozenPlayers.has(p.id)) {
      clearFreezeEffects(p);
    }

    if (p.id === state.activatorId) {
      const reason = canceledEarly ? " (encerrado manualmente)" : "";
      p.sendMessage(`${TW_PREFIX} §aO tempo voltou a fluir${reason}! §7(Cooldown: 5s)`);
      p.onScreenDisplay.setActionBar(`${TW_PREFIX} §aTempo restaurado! §7Cooldown: 5s`);
    } else if (p.dimension.id === dimId) {
      p.onScreenDisplay.setActionBar(`${TW_PREFIX} §aO tempo voltou a fluir!`);
    }
  }

  // 2. Restore frozen mobs, items & release all frozen mid-air projectiles simultaneously!
  for (const [entId, snap] of state.frozenEntities) {
    try {
      const ent = world.getEntity(entId);
      if (!isValidEnt(ent)) continue;

      if (snap.isLiving) {
        clearFreezeEffects(ent);
      }

      if (snap.isStuckProjectile) continue;

      const vx = snap.velocity?.x || 0;
      const vy = snap.velocity?.y || 0;
      const vz = snap.velocity?.z || 0;
      const speed = Math.hypot(vx, vy, vz);

      if (speed > 0.02) {
        ent.clearVelocity();
        ent.applyImpulse({ x: vx, y: vy, z: vz });
      }
    } catch {}
  }

  // 3. Detonate any primed TNT explosions that were paused during Time Stop!
  if (state.queuedExplosions && state.queuedExplosions.length > 0) {
    const queued = state.queuedExplosions.slice();
    system.runTimeout(() => {
      try {
        const dim = world.getDimension(dimId);
        for (const exp of queued) {
          try {
            dim.createExplosion(exp.location, exp.radius, {
              causesFire: exp.causesFire,
              breaksBlocks: exp.breaksBlocks,
            });
          } catch {}
        }
      } catch {}
    }, 1);
  }

  // 4. UNLEASH ALL ACCUMULATED DAMAGE & KNOCKBACK 1 tick after clearing absorption!
  const dmgEntries = Array.from(state.accumulatedDamage.entries());
  if (dmgEntries.length > 0) {
    system.runTimeout(() => {
      isUnleashingDamage = true;
      try {
        for (const [targetId, rec] of dmgEntries) {
          try {
            const target = world.getEntity(targetId);
            if (!isValidEnt(target)) continue;

            clearFreezeEffects(target);

            // Clamp red HP to at most pre-freeze initialHp before unleashing damage
            if (typeof rec.initialHp === "number") {
              try {
                const hp = target.getComponent("minecraft:health");
                if (hp && hp.currentValue > rec.initialHp) {
                  hp.setCurrentValue(rec.initialHp);
                }
              } catch {}
            }

            let attacker = null;
            if (rec.attackerId) {
              try {
                const a = world.getEntity(rec.attackerId);
                if (isValidEnt(a)) attacker = a;
              } catch {}
            }

            // Dramatic impact burst + explosion sound!
            try {
              target.dimension.spawnParticle("spacecontrol:timestop_impact", {
                x: target.location.x,
                y: target.location.y + 1.0,
                z: target.location.z,
              });
              target.dimension.playSound("random.explode", target.location, { pitch: 1.35, volume: 0.75 });
            } catch {}

            const dmgOpts = attacker
              ? { cause: EntityDamageCause.entityAttack, damagingEntity: attacker }
              : { cause: EntityDamageCause.override };
            target.applyDamage(rec.totalDamage, dmgOpts);

            // Apply combined accumulated knockback!
            const kbLen = Math.hypot(rec.kbX, rec.kbZ);
            if (kbLen > 0.01) {
              const nx = rec.kbX / kbLen;
              const nz = rec.kbZ / kbLen;
              const hStrength = Math.min(3.5, 0.65 + rec.hits * 0.35);
              const vStrength = Math.min(1.1, 0.32 + rec.hits * 0.08);
              target.applyKnockback(nx, nz, hStrength, vStrength);
            }
          } catch {}
        }
      } finally {
        isUnleashingDamage = false;
      }
    }, 1);
  }
}

/**
 * Safety tick: revert any stray `the_world_active` watches if no Time Stop is active in the player's dimension.
 */
export function tickStrayActiveWatchCleanup() {
  for (const p of world.getAllPlayers()) {
    if (!isValidEnt(p)) continue;
    const state = activeTimeStops.get(p.dimension.id);
    if (!state) {
      setPlayerTheWorldVisualState(p, false);
    }
  }
}

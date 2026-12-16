// Space-Control v1.0.1 - Main Entry Point (Stable Script API @minecraft/server 1.14.0 + @minecraft/server-ui 1.3.0)
import { world, system } from "@minecraft/server";
import { getUniqueKeyFromTypeId, isPortalGunKey } from "./config.js";
import {
  tickInventoryRegistry,
  trackDroppedEntity,
  handleTrackedEntityBeforeRemove,
  tickDroppedItemTracker,
} from "./registry.js";
import {
  handlePortalGunUse,
  tickPortals,
  tickPortalVisualGuardian,
} from "./portals.js";
import {
  initTimeStopRecovery,
  handlePlayerSpawnTimeStopSync,
  handlePlayerLeaveTimeStop,
  handleTimeStopBeforeExplosion,
  isEntityFrozenByTimeStop,
  handleTheWorldUse,
  handleTimeStopEntitySpawn,
  handleTimeStopEntityHurt,
  tickTimeStops,
  tickStrayActiveWatchCleanup,
} from "./the_world.js";

function safeSubscribe(signal, handler) {
  if (signal && typeof signal.subscribe === "function") {
    try {
      signal.subscribe(handler);
    } catch {}
  }
}

function isValidEnt(ent) {
  if (!ent) return false;
  try {
    return typeof ent.isValid === "function" ? ent.isValid() : Boolean(ent.isValid);
  } catch {
    return false;
  }
}

// ==============================================================================
// STARTUP RECOVERY
// ==============================================================================
system.run(() => {
  initTimeStopRecovery();
});

// ==============================================================================
// BEFORE EVENTS - Cancel actions of players frozen by The World
// Note: In @minecraft/server 1.14.0, itemUseOn + playerInteractWithBlock already
// cancel block placement; playerPlaceBlock does not exist in 1.14.0 (2.0+ only).
// ==============================================================================
safeSubscribe(world.beforeEvents.playerBreakBlock, (ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

safeSubscribe(world.beforeEvents.playerPlaceBlock, (ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

safeSubscribe(world.beforeEvents.playerInteractWithBlock, (ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

safeSubscribe(world.beforeEvents.playerInteractWithEntity, (ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

safeSubscribe(world.beforeEvents.itemUse, (ev) => {
  if (isEntityFrozenByTimeStop(ev.source)) {
    ev.cancel = true;
  }
});

safeSubscribe(world.beforeEvents.itemUseOn, (ev) => {
  if (isEntityFrozenByTimeStop(ev.source)) {
    ev.cancel = true;
  }
});

safeSubscribe(world.beforeEvents.explosion, (ev) => {
  handleTimeStopBeforeExplosion(ev);
});

// Track dropped bound items right before removal (destruction vs pickup check)
safeSubscribe(world.beforeEvents.entityRemove, (ev) => {
  handleTrackedEntityBeforeRemove(ev.removedEntity);
});

// Clean up active Time Stop if the activator leaves the world
safeSubscribe(world.beforeEvents.playerLeave, (ev) => {
  if (ev.player) {
    handlePlayerLeaveTimeStop(ev.player.id);
  }
});

// ==============================================================================
// AFTER EVENTS - Item Use, Entity Spawn, Damage Accumulation, Player Spawn
// ==============================================================================
safeSubscribe(world.afterEvents.itemUse, (ev) => {
  const player = ev.source;
  const item = ev.itemStack;
  if (!player || !item || player.typeId !== "minecraft:player") return;

  const key = getUniqueKeyFromTypeId(item.typeId);
  if (!key) return;

  if (isPortalGunKey(key)) {
    handlePortalGunUse(player, item, key);
  } else if (key === "the_world") {
    handleTheWorldUse(player, item);
  }
});

safeSubscribe(world.afterEvents.entitySpawn, (ev) => {
  const ent = ev.entity;
  if (!ent) return;
  if (ent.typeId === "minecraft:item") {
    trackDroppedEntity(ent);
  }
  handleTimeStopEntitySpawn(ent);
});

safeSubscribe(world.afterEvents.entityHurt, (ev) => {
  handleTimeStopEntityHurt(ev);
});

safeSubscribe(world.afterEvents.playerSpawn, (ev) => {
  if (ev.player) {
    const p = ev.player;
    system.runTimeout(() => {
      if (isValidEnt(p)) {
        handlePlayerSpawnTimeStopSync(p);
      }
    }, 5);
  }
});

// ==============================================================================
// TIMERS & GAME LOOPS
// ==============================================================================

// 1-tick loop: The World Time Stop engine (runs smoothly at 20Hz only when active)
system.runInterval(() => {
  tickTimeStops();
}, 1);

// 2-tick loop: Portal bidirectional crossing detection & dropped item tracking
system.runInterval(() => {
  tickPortals();
  tickDroppedItemTracker();
}, 2);

// 5-tick loop: Strict per-player craft registration & duplicate refund
system.runInterval(() => {
  tickInventoryRegistry();
}, 5);

// 40-tick loop (2s): Persistent portal visual guardian + stray active-watch cleanup
system.runInterval(() => {
  tickPortalVisualGuardian();
  tickStrayActiveWatchCleanup();
}, 40);

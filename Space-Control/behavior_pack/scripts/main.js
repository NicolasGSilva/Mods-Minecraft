// Space-Control v1.0.0 - Main Entry Point (Stable Script API @minecraft/server 1.14.0 + @minecraft/server-ui 1.3.0)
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
  isDimensionTimeStopped,
  isEntityFrozenByTimeStop,
  handleTheWorldUse,
  handleTimeStopEntitySpawn,
  handleTimeStopEntityHurt,
  tickTimeStops,
  tickStrayActiveWatchCleanup,
} from "./the_world.js";

// ==============================================================================
// STARTUP RECOVERY
// ==============================================================================
system.run(() => {
  initTimeStopRecovery();
});

// ==============================================================================
// BEFORE EVENTS - Cancel actions of players frozen by The World
// ==============================================================================
world.beforeEvents.playerBreakBlock.subscribe((ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

world.beforeEvents.playerPlaceBlock.subscribe((ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  if (isEntityFrozenByTimeStop(ev.player)) {
    ev.cancel = true;
  }
});

world.beforeEvents.itemUse.subscribe((ev) => {
  if (isEntityFrozenByTimeStop(ev.source)) {
    ev.cancel = true;
  }
});

world.beforeEvents.itemUseOn.subscribe((ev) => {
  if (isEntityFrozenByTimeStop(ev.source)) {
    ev.cancel = true;
  }
});

world.beforeEvents.explosion.subscribe((ev) => {
  if (ev.dimension && isDimensionTimeStopped(ev.dimension.id)) {
    ev.cancel = true;
  }
});

// Track dropped bound items right before removal (destruction vs pickup check)
if (world.beforeEvents.entityRemove) {
  world.beforeEvents.entityRemove.subscribe((ev) => {
    handleTrackedEntityBeforeRemove(ev.removedEntity);
  });
}

// ==============================================================================
// AFTER EVENTS - Item Use, Entity Spawn, Damage Accumulation, Player Spawn
// ==============================================================================
world.afterEvents.itemUse.subscribe((ev) => {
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

world.afterEvents.entitySpawn.subscribe((ev) => {
  const ent = ev.entity;
  if (!ent) return;
  if (ent.typeId === "minecraft:item") {
    trackDroppedEntity(ent);
  }
  handleTimeStopEntitySpawn(ent);
});

world.afterEvents.entityHurt.subscribe((ev) => {
  handleTimeStopEntityHurt(ev);
});

world.afterEvents.playerSpawn.subscribe((ev) => {
  if (ev.player) {
    system.runTimeout(() => {
      if (ev.player && ev.player.isValid()) {
        handlePlayerSpawnTimeStopSync(ev.player);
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

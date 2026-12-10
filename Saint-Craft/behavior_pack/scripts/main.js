// Saint Craft v0.1.0 - Main Entry Point (Stable Script API 1.14.0 + UI 1.3.0)
import { world, system } from "@minecraft/server";
import { getSanctuaryState } from "./storage.js";
import { tickCosmoSecond, handleEntityDie, handleEntityHurt } from "./cosmo.js";
import { handlePandoraUseOn, handlePandoraInteract, tickPandoraRepair } from "./pandora.js";
import { castSelectedTechnique, cycleTechnique } from "./techniques.js";
import {
  startSanctuaryBuild, tickSanctuaryRules,
  handleSanctuaryBreak, handleSanctuaryPlace, handleSanctuaryExplosion,
} from "./sanctuary.js";
import {
  activeDuels, openGuardMenu, handleDuelHurt, handleGoldBossDie, tickBossAI,
} from "./duels.js";
import { openKnightMenu, openAdminMenu } from "./ui.js";

// --- Item Use Events ---
world.afterEvents.itemUse.subscribe((ev) => {
  const player = ev.source;
  const item = ev.itemStack;
  if (!player || !item) return;

  if (item.typeId === "saintcraft:foco_cosmo") {
    if (player.isSneaking) {
      openKnightMenu(player);
    } else {
      castSelectedTechnique(player);
    }
  } else if (item.typeId === "saintcraft:admin_cetro") {
    openAdminMenu(player);
  }
});

// Sneak + interact with air / left-click alternative via scriptevent or itemUseOn for Pandora Boxes
world.beforeEvents.itemUseOn.subscribe((ev) => {
  handlePandoraUseOn(ev);
});

// Entity interaction (Pandora Box 3D & Guarda do Santuário)
world.afterEvents.playerInteractWithEntity.subscribe((ev) => {
  const target = ev.target;
  if (!target) return;
  if (target.typeId === "saintcraft:guarda_santuario") {
    openGuardMenu(ev.player);
  } else if (target.typeId.startsWith("saintcraft:pandora_")) {
    handlePandoraInteract(ev);
  }
});

// Combat, Kills, Bosses & Knockout
world.afterEvents.entityDie.subscribe((ev) => {
  handleEntityDie(ev);
  handleGoldBossDie(ev);
});

world.afterEvents.entityHurt.subscribe((ev) => {
  handleEntityHurt(ev);
  handleDuelHurt(ev);
});

// Sanctuary Indestructible Protection
world.beforeEvents.playerBreakBlock.subscribe((ev) => handleSanctuaryBreak(ev));
world.beforeEvents.playerPlaceBlock.subscribe((ev) => handleSanctuaryPlace(ev));
world.beforeEvents.explosion.subscribe((ev) => handleSanctuaryExplosion(ev));

// ScriptEvent shortcuts (/scriptevent saintcraft:menu | saintcraft:cycle | saintcraft:admin | saintcraft:build)
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  const src = ev.sourceEntity;
  if (!src || src.typeId !== "minecraft:player") return;
  if (ev.id === "saintcraft:menu") openKnightMenu(src);
  else if (ev.id === "saintcraft:cycle") cycleTechnique(src);
  else if (ev.id === "saintcraft:admin") openAdminMenu(src);
  else if (ev.id === "saintcraft:build") startSanctuaryBuild(true);
});

// Auto-build Sanctuary at (0, 0) on initial spawn or 5s after world boot
world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  const st = getSanctuaryState();
  if (!st.built && !st.building) {
    system.runTimeout(() => startSanctuaryBuild(false), 40);
  }
});

system.runTimeout(() => {
  const st = getSanctuaryState();
  if (!st.built && !st.building && world.getAllPlayers().length > 0) {
    startSanctuaryBuild(false);
  }
}, 100);

// --- Periodic Loops ---
// 1. Every 1 second (20 ticks): Cosmo regen, Sense buffs, Weight X, Divine drain, Sanctuary rules
system.runInterval(() => {
  tickCosmoSecond();
  tickSanctuaryRules(activeDuels);
}, 20);

// 2. Every 5 seconds (100 ticks): Pandora Box durability repair & Gold Saint Boss Fight AI
system.runInterval(() => {
  tickPandoraRepair();
  tickBossAI();
}, 100);

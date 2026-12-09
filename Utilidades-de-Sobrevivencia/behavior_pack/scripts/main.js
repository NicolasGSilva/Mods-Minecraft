import { world, system, EquipmentSlot } from "@minecraft/server";
import { getConfig } from "./config.js";
import { tickDynamicLighting, cleanupPlayerLight, tryQuickOffhandSwap } from "./lighting.js";
import { handleTreeCapitator, handleVeinMiner, tickFastLeafDecay } from "./tree_vein.js";
import { tryHoeHarvest, handleDoubleDoors } from "./farming_doors.js";
import {
  tickHealthBars,
  updateEntityOverheadHealth,
  restorePlayerNameTag,
} from "./health_bar.js";
import {
  refreshMainhandDurability,
  refreshArmorDurability,
  tickInventoryDurabilityLore,
  tryAutoRefill,
  recordPlayerDeath,
  getDeathDistanceText,
  getPriorityActionbar,
  cleanupPlayerDurabilityState,
} from "./durability_refill.js";
import { showMainMenu } from "./ui.js";

// Guarda o último item usado/colocado por jogador para Auto-Refill preciso (inclusive sementes/redstone)
const lastMainhandItemType = new Map();

// ============================================================================
// COMANDOS DE CHAT (!utilidades, !us, !config, !offhand)
// ============================================================================
world.beforeEvents.chatSend.subscribe((event) => {
  const msg = (event.message || "").trim().toLowerCase();
  if (msg === "!utilidades" || msg === "!us" || msg === "!config") {
    event.cancel = true;
    const player = event.sender;
    system.runTimeout(() => {
      showMainMenu(player).catch(() => {});
    }, 8);
    return;
  }

  if (msg === "!offhand" || msg === "!mao") {
    event.cancel = true;
    const player = event.sender;
    const swapped = tryQuickOffhandSwap(player);
    if (!swapped) {
      system.run(() => {
        player.sendMessage(
          "§7Segure um item de iluminação na mão principal (ou mão vazia com item de luz na secundária) para trocar."
        );
      });
    }
  }
});

// ============================================================================
// OFFHAND RÁPIDO (NO AR) — Agachar + Usar item de luz
// ============================================================================
world.beforeEvents.itemUse.subscribe((event) => {
  const player = event.source;
  if (!player || player.typeId !== "minecraft:player") return;
  if (!player.isSneaking) return;

  if (tryQuickOffhandSwap(player)) {
    event.cancel = true;
  }
});

// ============================================================================
// INTERAÇÃO COM BLOCO — Offhand Rápido + Colheita com Foice + Rastreamento Auto-Refill
// ============================================================================
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  if (!event.isFirstEvent) return;

  const player = event.player;
  const block = event.block;
  const itemStack = event.itemStack;

  if (itemStack) {
    lastMainhandItemType.set(player.id, itemStack.typeId);
  }

  // 1. Offhand rápido ao agachar + interagir em bloco com item de luz (ou mão vazia para puxar de volta)
  if (player.isSneaking && tryQuickOffhandSwap(player)) {
    event.cancel = true;
    return;
  }

  // 2. Colheita e replantio com 1 clique (apenas com foice/enxada)
  if (itemStack && !player.isSneaking) {
    const harvested = tryHoeHarvest(player, block, itemStack, (p, updatedItem, brokenTypeId) => {
      if (brokenTypeId) {
        tryAutoRefill(p, brokenTypeId);
      } else if (updatedItem) {
        refreshMainhandDurability(p, true);
      }
    });
    if (harvested) {
      event.cancel = true;
    }
  }
});

// ============================================================================
// PORTAS DUPLAS SINCRONIZADAS
// ============================================================================
world.afterEvents.playerInteractWithBlock.subscribe((event) => {
  if (!event.isFirstEvent) return;
  handleDoubleDoors(event.block);
});

// ============================================================================
// QUEBRA DE BLOCOS — Tree Capitator + Vein Miner + Durabilidade + Auto-Refill
// ============================================================================
world.afterEvents.playerBreakBlock.subscribe((event) => {
  const player = event.player;
  const brokenTypeId = event.brokenBlockPermutation.type.id;
  const originLoc = event.block.location;
  const beforeItem = event.itemStackBeforeBreak;
  const afterItem = event.itemStackAfterBreak;

  // Se a ferramenta quebrou exatamente nesse bloco
  if (beforeItem && !afterItem) {
    tryAutoRefill(player, beforeItem.typeId);
    return;
  }

  if (!afterItem) return;

  // 1. Tree Capitator (machado + tronco natural + folhas naturais, sem agachar)
  const treeRes = handleTreeCapitator(player, originLoc, brokenTypeId, afterItem);
  if (treeRes.handled) {
    if (treeRes.toolBroken) {
      tryAutoRefill(player, treeRes.toolTypeId);
    } else {
      refreshMainhandDurability(player, true);
    }
    return;
  }

  // 2. Vein Miner (apenas picareta de Diamante ou Netherite, agachado, em minérios)
  const veinRes = handleVeinMiner(player, originLoc, brokenTypeId, afterItem);
  if (veinRes.handled) {
    if (veinRes.toolBroken) {
      tryAutoRefill(player, veinRes.toolTypeId);
    } else {
      refreshMainhandDurability(player, true);
    }
    return;
  }

  // 3. Atualização normal de durabilidade no Lore + aviso crítico
  refreshMainhandDurability(player, true);
});

// ============================================================================
// COLOCAÇÃO DE BLOCOS — Auto-Refill quando acaba o stack na mão
// ============================================================================
world.afterEvents.playerPlaceBlock.subscribe((event) => {
  const player = event.player;
  const cfg = getConfig();
  if (!cfg.autoRefill) return;

  const expectedTypeId = lastMainhandItemType.get(player.id) || event.block.typeId;
  // Aguarda 1 tick para garantir que o inventário já descontou o bloco colocado
  system.run(() => {
    tryAutoRefill(player, expectedTypeId);
  });
});

// ============================================================================
// COMBATE & DANO — Barra de vida instantânea + Durabilidade de armas/armaduras
// ============================================================================
world.afterEvents.entityHitEntity.subscribe((event) => {
  const attacker = event.damagingEntity;
  if (!attacker || attacker.typeId !== "minecraft:player") return;

  // Salva o tipo da arma antes de atualizar para Auto-Refill caso quebre no golpe
  let prevTypeId = null;
  try {
    const eq = attacker.getComponent("minecraft:equippable");
    const cur = eq ? eq.getEquipment(EquipmentSlot.Mainhand) : undefined;
    if (cur) prevTypeId = cur.typeId;
  } catch {
    // ignora
  }

  system.run(() => {
    try {
      const eq = attacker.getComponent("minecraft:equippable");
      const nowItem = eq ? eq.getEquipment(EquipmentSlot.Mainhand) : undefined;
      if (!nowItem && prevTypeId) {
        tryAutoRefill(attacker, prevTypeId);
      } else if (nowItem) {
        refreshMainhandDurability(attacker, true);
      }
    } catch {
      // ignora
    }
  });
});

world.afterEvents.entityHurt.subscribe((event) => {
  const hurt = event.hurtEntity;
  if (!hurt) return;

  // Atualiza barra de vida imediatamente sobre a cabeça
  updateEntityOverheadHealth(hurt);

  // Se for jogador, atualiza durabilidade das armaduras e escudo
  if (hurt.typeId === "minecraft:player") {
    system.run(() => {
      refreshArmorDurability(hurt, true);
    });
  }
});

// ============================================================================
// MORTE DO JOGADOR — Coordenadas da morte
// ============================================================================
world.afterEvents.entityDie.subscribe((event) => {
  const dead = event.deadEntity;
  if (!dead || dead.typeId !== "minecraft:player") return;
  recordPlayerDeath(dead);
});

// ============================================================================
// SAÍDA DO JOGADOR — Limpeza de luz, nameTag e caches
// ============================================================================
world.beforeEvents.playerLeave.subscribe((event) => {
  const player = event.player;
  if (!player) return;
  const playerId = player.id;
  restorePlayerNameTag(player);
  cleanupPlayerLight(playerId);
  cleanupPlayerDurabilityState(playerId);
  lastMainhandItemType.delete(playerId);
});

// ============================================================================
// BOAS-VINDAS DISCRETAS AO ENTRAR NO MUNDO
// ============================================================================
world.afterEvents.playerSpawn.subscribe((event) => {
  if (!event.initialSpawn) return;
  const player = event.player;
  system.runTimeout(() => {
    try {
      player.sendMessage(
        "§e[Utilidades de Sobrevivência] §7Ativo! Digite §e!utilidades §7no chat para configurar."
      );
    } catch {
      // ignora
    }
  }, 40);
});

// ============================================================================
// LOOPS PRINCIPAIS
// ============================================================================

// Iluminação dinâmica (a cada 3 ticks para resposta suave e baixo custo)
system.runInterval(() => {
  tickDynamicLighting();
}, 3);

// Queda rápida de folhas + Barra de Vida + Actionbar unificada (a cada 4 ticks)
system.runInterval(() => {
  tickFastLeafDecay();
  const healthHudMap = tickHealthBars();

  const players = world.getAllPlayers();
  for (const player of players) {
    // Prioridade na Actionbar:
    // 1. Alerta de durabilidade crítica
    // 2. Barra de vida na HUD (quando modo = hud ou both e mirando em um mob)
    // 3. Distância até o local da última morte
    const msg =
      getPriorityActionbar(player.id) ||
      healthHudMap.get(player.id) ||
      getDeathDistanceText(player);

    if (msg) {
      try {
        player.onScreenDisplay.setActionBar(msg);
      } catch {
        // ignora
      }
    }
  }
}, 4);

// Varredura periódica do Lore de durabilidade no inventário (a cada 20 ticks = 1s)
system.runInterval(() => {
  tickInventoryDurabilityLore();
}, 20);

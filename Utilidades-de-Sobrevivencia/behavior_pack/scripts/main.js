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
// Cooldown para abrir o menu via Relógio (evita disparo duplo)
const menuCooldown = new Map();

/**
 * Inscreve em um evento de forma segura para que uma API indisponível nunca aborte o restante do addon.
 */
function safeSubscribe(signal, handler) {
  try {
    if (signal && typeof signal.subscribe === "function") {
      signal.subscribe(handler);
    }
  } catch {
    // ignora sinal indisponível nesta versão
  }
}

function tryOpenMenuWithClock(player, itemStack) {
  if (!player || !player.isSneaking) return false;
  if (!itemStack || itemStack.typeId !== "minecraft:clock") return false;

  const now = system.currentTick;
  const last = menuCooldown.get(player.id) || 0;
  if (now - last < 15) return true;
  menuCooldown.set(player.id, now);

  system.run(() => {
    showMainMenu(player).catch(() => {});
  });
  return true;
}

// ============================================================================
// COMANDOS VIA SCRIPTEVENT (100% estável em @minecraft/server 1.14.0 sem Beta APIs)
// Uso: /scriptevent us:menu  |  /scriptevent us:offhand
// ============================================================================
safeSubscribe(system.afterEvents?.scriptEventReceive, (event) => {
  const id = (event.id || "").toLowerCase();
  const player = event.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;

  if (id === "us:menu" || id === "us:config" || id === "us:utilidades") {
    system.runTimeout(() => {
      showMainMenu(player).catch(() => {});
    }, 6);
    return;
  }

  if (id === "us:offhand" || id === "us:mao") {
    const swapped = tryQuickOffhandSwap(player);
    if (!swapped) {
      player.sendMessage(
        "§7Segure um item de iluminação na mão principal (ou mão vazia com item de luz na secundária) para trocar."
      );
    }
  }
});

// ============================================================================
// COMANDOS DE CHAT OPCIONAIS (ativados automaticamente se Beta APIs estiver ligado)
// ============================================================================
safeSubscribe(world.beforeEvents?.chatSend, (event) => {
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
// USO DE ITEM NO AR — Menu com Relógio + Offhand Rápido
// ============================================================================
safeSubscribe(world.beforeEvents?.itemUse, (event) => {
  const player = event.source;
  if (!player || player.typeId !== "minecraft:player") return;
  if (!player.isSneaking) return;

  if (tryOpenMenuWithClock(player, event.itemStack)) {
    event.cancel = true;
    return;
  }

  if (tryQuickOffhandSwap(player)) {
    event.cancel = true;
  }
});

// ============================================================================
// INTERAÇÃO COM BLOCO — Menu com Relógio + Offhand Rápido + Colheita com Foice
// ============================================================================
safeSubscribe(world.beforeEvents?.playerInteractWithBlock, (event) => {
  if (!event.isFirstEvent) return;

  const player = event.player;
  const block = event.block;
  const itemStack = event.itemStack;

  if (itemStack) {
    lastMainhandItemType.set(player.id, itemStack.typeId);
  }

  // 1. Abrir menu de configurações (Agachar + usar Relógio)
  if (tryOpenMenuWithClock(player, itemStack)) {
    event.cancel = true;
    return;
  }

  // 2. Offhand rápido ao agachar + interagir em bloco com item de luz (ou mão vazia para puxar de volta)
  if (player.isSneaking && tryQuickOffhandSwap(player)) {
    event.cancel = true;
    return;
  }

  // 3. Colheita e replantio com 1 clique (apenas com foice/enxada)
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
safeSubscribe(world.afterEvents?.playerInteractWithBlock, (event) => {
  if (!event.isFirstEvent) return;
  handleDoubleDoors(event.block);
});

// ============================================================================
// QUEBRA DE BLOCOS — Tree Capitator + Vein Miner + Durabilidade + Auto-Refill
// ============================================================================
safeSubscribe(world.afterEvents?.playerBreakBlock, (event) => {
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
safeSubscribe(world.afterEvents?.playerPlaceBlock, (event) => {
  const player = event.player;
  const cfg = getConfig();
  if (!cfg.autoRefill) return;

  const expectedTypeId = lastMainhandItemType.get(player.id) || event.block.typeId;
  system.run(() => {
    tryAutoRefill(player, expectedTypeId);
  });
});

// ============================================================================
// COMBATE & DANO — Barra de vida instantânea + Durabilidade de armas/armaduras
// ============================================================================
safeSubscribe(world.afterEvents?.entityHitEntity, (event) => {
  const attacker = event.damagingEntity;
  if (!attacker || attacker.typeId !== "minecraft:player") return;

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

safeSubscribe(world.afterEvents?.entityHurt, (event) => {
  const hurt = event.hurtEntity;
  if (!hurt) return;

  updateEntityOverheadHealth(hurt);

  if (hurt.typeId === "minecraft:player") {
    system.run(() => {
      refreshArmorDurability(hurt, true);
    });
  }
});

// ============================================================================
// MORTE DO JOGADOR — Coordenadas da morte
// ============================================================================
safeSubscribe(world.afterEvents?.entityDie, (event) => {
  const dead = event.deadEntity;
  if (!dead || dead.typeId !== "minecraft:player") return;
  recordPlayerDeath(dead);
});

// ============================================================================
// SAÍDA DO JOGADOR — Limpeza de luz, nameTag e caches
// ============================================================================
safeSubscribe(world.beforeEvents?.playerLeave, (event) => {
  const player = event.player;
  if (!player) return;
  const playerId = player.id;
  restorePlayerNameTag(player);
  cleanupPlayerLight(playerId);
  cleanupPlayerDurabilityState(playerId);
  lastMainhandItemType.delete(playerId);
  menuCooldown.delete(playerId);
});

// ============================================================================
// BOAS-VINDAS DISCRETAS AO ENTRAR NO MUNDO
// ============================================================================
safeSubscribe(world.afterEvents?.playerSpawn, (event) => {
  if (!event.initialSpawn) return;
  const player = event.player;
  system.runTimeout(() => {
    try {
      player.sendMessage(
        "§e[Utilidades de Sobrevivência] §7Ativo! §eAgache + use um Relógio §7(ou §e/scriptevent us:menu§7) para configurar."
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
  try {
    tickDynamicLighting();
  } catch {
    // ignora
  }
}, 3);

// Queda rápida de folhas + Barra de Vida + Actionbar unificada (a cada 4 ticks)
system.runInterval(() => {
  try {
    tickFastLeafDecay();
    const healthHudMap = tickHealthBars();

    const players = world.getAllPlayers();
    for (const player of players) {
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
  } catch {
    // ignora
  }
}, 4);

// Varredura periódica do Lore de durabilidade no inventário (a cada 20 ticks = 1s)
system.runInterval(() => {
  try {
    tickInventoryDurabilityLore();
  } catch {
    // ignora
  }
}, 20);

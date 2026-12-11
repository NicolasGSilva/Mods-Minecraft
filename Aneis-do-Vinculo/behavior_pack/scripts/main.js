import { world, system, ItemStack, EquipmentSlot } from "@minecraft/server";
import { CONFIG, ITEMS, RINGS, CHILD_GIFTS, COUPLE_CONSUMABLES, isRingItem, isCoupleBedItem, HOSTILE_MOBS } from "./config.js";
import {
  makeCoupleId,
  getRelationship,
  setRelationship,
  clearRelationship,
  getSeparationPenalty,
  setSeparationPenalty,
  clearSeparationPenalty,
  getPendingSeparation,
  setPendingSeparation,
  clearPendingSeparation,
  hasRedemptionBuff,
  setRedemptionBuff,
  getCoupleBuffs,
  setCoupleBuffs,
  getCoupleStats,
  saveCoupleStats,
  incrementCoupleStat,
  getHoneymoonUntil,
} from "./storage.js";
import {
  closeCoupleVault,
  getVaultOwnerInfo,
  tickVaults,
  cleanupOrphanVaults,
} from "./vault.js";
import {
  showRingProposalForm,
  showSeparationConfirmForm,
  showCoupleMenu,
  trySummonPartner,
  showLoveLetterForm,
  findDummyEntity,
  showTestDummyMenu,
} from "./ui.js";
import {
  isInsideAnyTotem,
  placeLandTotem,
  pickupLandTotem,
  findCoupleBedAt,
  placeCoupleBed,
  breakCoupleBed,
  placeChildBed,
  tickCoupleBeds,
  getHomeLocationForCouple,
  placeWeddingAltar,
  interactWeddingAltar,
  markChildChest,
} from "./totem_bed.js";
import {
  useFamilyCradle,
  handleCradleInteract,
  openChildMenu,
  findChildDataByEntity,
  isChildImmuneInCradle,
  handleChildLowHealth,
  handleChildDeath,
  tickChildren,
  VALID_FOOD_ITEMS,
  evaluateEquipment,
  tryEquipItemOnChild,
  giveGiftToChild,
  getParentingBonusesForPlayer,
} from "./child.js";

const busyPlayers = new Set();
const affectionCooldowns = new Map();
const criticalAlertCooldowns = new Map();
const hearthstoneCooldowns = new Map();
const wasBelowHalfHealth = new Set();

function consumeMainhandItem(player, expectedTypeId) {
  try {
    const equip = player.getComponent("minecraft:equippable");
    if (!equip) return false;
    const item = equip.getEquipment(EquipmentSlot.Mainhand);
    if (!item || item.typeId !== expectedTypeId) return false;
    if (item.amount > 1) {
      item.amount -= 1;
      equip.setEquipment(EquipmentSlot.Mainhand, item);
    } else {
      equip.setEquipment(EquipmentSlot.Mainhand, undefined);
    }
    return true;
  } catch {
    return false;
  }
}

function hasItemInInventory(player, typeId) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    if (!inv || !inv.container) return false;
    for (let i = 0; i < inv.container.size; i++) {
      const it = inv.container.getItem(i);
      if (it && it.typeId === typeId) return true;
    }
    const equip = player.getComponent("minecraft:equippable");
    if (equip) {
      const off = equip.getEquipment(EquipmentSlot.Offhand);
      if (off && off.typeId === typeId) return true;
    }
  } catch {}
  return false;
}

function ensureBondItem(player) {
  if (hasItemInInventory(player, ITEMS.VINCULO_CASAL)) return;
  try {
    const inv = player.getComponent("minecraft:inventory");
    if (inv && inv.container) {
      const bondItem = new ItemStack(ITEMS.VINCULO_CASAL, 1);
      bondItem.setLore([
        "§dSlot Virtual do Anel",
        "§7Use para abrir o Menu do Casal,",
        "§7Inventário Compartilhado e Invocação.",
      ]);
      inv.container.addItem(bondItem);
    }
  } catch {}
}

function removeBondItem(player) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    if (inv && inv.container) {
      for (let i = 0; i < inv.container.size; i++) {
        const it = inv.container.getItem(i);
        if (it && it.typeId === ITEMS.VINCULO_CASAL) {
          inv.container.setItem(i, undefined);
        }
      }
    }
    const equip = player.getComponent("minecraft:equippable");
    if (equip) {
      const off = equip.getEquipment(EquipmentSlot.Offhand);
      if (off && off.typeId === ITEMS.VINCULO_CASAL) {
        equip.setEquipment(EquipmentSlot.Offhand, undefined);
      }
    }
  } catch {}
}

function spawnHeartParticles(player, count = 6) {
  try {
    const loc = player.location;
    for (let i = 0; i < count; i++) {
      player.dimension.spawnParticle("minecraft:heart_particle", {
        x: loc.x + (Math.random() - 0.5) * 1.8,
        y: loc.y + 1.2 + Math.random() * 1.0,
        z: loc.z + (Math.random() - 0.5) * 1.8,
      });
    }
  } catch {}
}

function distanceBetween(a, b) {
  const dx = a.location.x - b.location.x;
  const dy = a.location.y - b.location.y;
  const dz = a.location.z - b.location.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function addCoupleConsumableBuff(player, itemId) {
  const spec = COUPLE_CONSUMABLES[itemId];
  if (!spec) return;
  const now = system.currentTick;
  const list = getCoupleBuffs(player.id).filter(
    (b) => b.itemId !== itemId && b.expiresAtTick > now
  );
  list.push({
    itemId,
    expiresAtTick: now + spec.durationTicks,
  });
  setCoupleBuffs(player.id, list);
  player.sendMessage(
    `§d[Anéis] §a${spec.name} ativado! §7(${spec.label} enquanto o buff do casal estiver ativo)`
  );
}

// ===== Anti-Spawn de Mobs Hostis dentro dos Totens de Terreno (50x50) =====

world.afterEvents.entitySpawn.subscribe((ev) => {
  const entity = ev.entity;
  if (!entity || !entity.isValid()) return;
  if (!HOSTILE_MOBS.has(entity.typeId)) return;

  try {
    if (isInsideAnyTotem(entity.dimension.id, entity.location)) {
      entity.remove();
    }
  } catch {}
});

// ===== Proteção e Quebra da Cama de Casal (devolve o item Cama de Casal, não cama normal!) =====

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const { player, block } = ev;
  if (!block || block.typeId !== "minecraft:bed") return;

  const bed = findCoupleBedAt(block.dimension.id, block.location);
  if (!bed) return;

  const rel = getRelationship(player.id);
  if (!rel || rel.coupleId !== bed.coupleId) {
    ev.cancel = true;
    system.run(() => {
      player.sendMessage("§c[Cama de Casal] Apenas o casal dono desta cama pode dormir nela!");
    });
  }
});

world.beforeEvents.playerBreakBlock.subscribe((ev) => {
  const { player, block } = ev;
  if (!block || block.typeId !== "minecraft:bed") return;

  const bed = findCoupleBedAt(block.dimension.id, block.location);
  if (!bed) return;

  ev.cancel = true;
  const rel = getRelationship(player.id);
  if (!rel || rel.coupleId !== bed.coupleId) {
    system.run(() => {
      player.sendMessage("§c[Cama de Casal] Apenas o casal dono desta cama pode quebrá-la!");
    });
    return;
  }

  system.run(() => {
    breakCoupleBed(player, block);
  });
});

// ===== Colocação de Totem de Terreno, Cama de Casal (16 cores), Cama do Filho, Altar, Baú e Berço =====

world.beforeEvents.itemUseOn.subscribe((ev) => {
  const { source: player, block, itemStack } = ev;
  if (!player || player.typeId !== "minecraft:player" || !itemStack || !block) return;

  if (itemStack.typeId === ITEMS.TOTEM_TERRENO) {
    ev.cancel = true;
    system.run(() => {
      placeLandTotem(player, block, () => consumeMainhandItem(player, ITEMS.TOTEM_TERRENO));
    });
    return;
  }

  if (isCoupleBedItem(itemStack.typeId)) {
    ev.cancel = true;
    const bedItemId = itemStack.typeId;
    system.run(() => {
      placeCoupleBed(player, block, bedItemId, () => consumeMainhandItem(player, bedItemId));
    });
    return;
  }

  if (itemStack.typeId === ITEMS.CAMA_FILHO) {
    ev.cancel = true;
    system.run(() => {
      placeChildBed(player, block, () => consumeMainhandItem(player, ITEMS.CAMA_FILHO));
    });
    return;
  }

  if (itemStack.typeId === ITEMS.BERCO_FAMILIA) {
    ev.cancel = true;
    system.run(() => {
      useFamilyCradle(player, block, () => consumeMainhandItem(player, ITEMS.BERCO_FAMILIA));
    });
    return;
  }

  if (itemStack.typeId === ITEMS.ALTAR_CASAMENTO) {
    ev.cancel = true;
    system.run(() => {
      placeWeddingAltar(player, block, () => consumeMainhandItem(player, ITEMS.ALTAR_CASAMENTO));
    });
    return;
  }

  if (itemStack.typeId === ITEMS.BAU_FILHO) {
    ev.cancel = true;
    system.run(() => {
      markChildChest(player, block, () => consumeMainhandItem(player, ITEMS.BAU_FILHO));
    });
    return;
  }

  if (itemStack.typeId === ITEMS.BONECO_TESTE) {
    ev.cancel = true;
    system.run(() => {
      try {
        const loc = {
          x: block.location.x + 0.5,
          y: block.location.y + 1,
          z: block.location.z + 0.5,
        };
        const dummy = player.dimension.spawnEntity("aneis:boneco_teste_ent", loc);
        dummy.nameTag = "§e🧪 Parceiro de Testes";
        player.playSound("random.orb");
        player.sendMessage(
          "§e[Testes] §aParceiro de Testes invocado! Interaja com ele segurando um Anel para testar tudo sozinho."
        );
      } catch {
        player.sendMessage("§c[Testes] Não foi possível invocar o Boneco de Testes aqui.");
      }
    });
  }
});

// ===== Interação com Entidades (Cofre, Totem, Altar, Berço, Filho, Boneco de Testes, Pets, Jogadores) =====

world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const { player, target, itemStack } = ev;

  // 0) Boneco de Testes (Criativo) — simula 2º jogador para testar TUDO sozinho!
  if (target.typeId === "aneis:boneco_teste_ent") {
    ev.cancel = true;
    const typeId = itemStack?.typeId || null;
    system.run(() => {
      if (!player.isValid() || !target.isValid()) return;
      handleTestDummyInteraction(player, target, typeId);
    });
    return;
  }

  // 0.5) Altar de Casamento
  if (target.typeId === "aneis:altar_casamento_ent") {
    ev.cancel = true;
    system.run(() => interactWeddingAltar(player, target));
    return;
  }

  // 1) Proteção de privacidade do Cofre do Casal
  if (
    target.typeId === "aneis:bau_casal_18" ||
    target.typeId === "aneis:bau_casal_27"
  ) {
    const ownerInfo = getVaultOwnerInfo(target.id);
    if (
      ownerInfo &&
      player.id !== ownerInfo.ownerId &&
      player.id !== ownerInfo.partnerId
    ) {
      ev.cancel = true;
      system.run(() => {
        player.sendMessage("§c[Anéis] Este Inventário do Casal é privado!");
      });
    }
    return;
  }

  // 2) Totem de Terreno: agachar + interagir recolhe
  if (target.typeId === "aneis:totem_terreno_ent") {
    ev.cancel = true;
    if (player.isSneaking) {
      system.run(() => pickupLandTotem(player, target));
    } else {
      system.run(() => {
        player.sendMessage("§d[Totem] §7Área 50x50 protegida contra mobs hostis. Agache + interaja para recolher.");
      });
    }
    return;
  }

  // 2.5) Berço da Família
  if (target.typeId === "aneis:berco_ent") {
    ev.cancel = true;
    system.run(() => handleCradleInteract(player, target));
    return;
  }

  // 3) Filho do Casal: alimentar, equipar armadura/arma com IA, menu ou mochila
  if (target.typeId === "aneis:filho_casal") {
    const child = findChildDataByEntity(target);
    const rel = getRelationship(player.id);
    if (child && (!rel || rel.coupleId !== child.coupleId)) {
      ev.cancel = true;
      system.run(() => {
        player.sendMessage(`§c[Família] Apenas os pais de ${child.name} podem interagir com ele(a)!`);
      });
      return;
    }

    // Se ainda não configurado -> abrir registro com aprovação do cônjuge
    if (child && !child.configured) {
      ev.cancel = true;
      system.run(() => openChildMenu(player, target));
      return;
    }

    // Se segurando brinquedo ou item jovem -> aumenta amor do filho!
    if (itemStack && CHILD_GIFTS[itemStack.typeId]) {
      ev.cancel = true;
      const giftId = itemStack.typeId;
      system.run(() => {
        if (!target.isValid() || !player.isValid()) return;
        giveGiftToChild(target, child, giftId, player, () => consumeMainhandItem(player, giftId));
      });
      return;
    }

    // Se segurando comida -> alimenta o filho direto!
    if (itemStack && VALID_FOOD_ITEMS.has(itemStack.typeId)) {
      ev.cancel = true;
      const foodClone = itemStack.clone();
      system.run(() => {
        openChildMenu(player, target, foodClone, () => consumeMainhandItem(player, foodClone.typeId));
      });
      return;
    }

    // Se segurando arma ou armadura -> IA escolhe o mais eficiente e dropa o mais inútil!
    if (itemStack && evaluateEquipment(itemStack)) {
      ev.cancel = true;
      const gearClone = itemStack.clone();
      system.run(() => {
        if (!target.isValid() || !player.isValid()) return;
        if (child && child.stage === "baby") {
          player.sendMessage(`§e[Família] ${child.name} ainda é um Bebê e não pode equipar armas ou armaduras!`);
          return;
        }
        if (consumeMainhandItem(player, gearClone.typeId)) {
          tryEquipItemOnChild(target, child, gearClone, player);
        }
      });
      return;
    }

    if (player.isSneaking || (child && child.stage === "baby")) {
      ev.cancel = true;
      system.run(() => openChildMenu(player, target));
    }
    return;
  }

  // 4) Pets compartilhados a partir do Namoro (Tier 2+)
  if (target.typeId !== "minecraft:player") {
    const rel = getRelationship(player.id);
    const ring = rel ? RINGS[rel.ringType] : null;
    if (rel && ring && ring.sharesPets) {
      try {
        const isTamed = target.getComponent("minecraft:is_tamed");
        if (isTamed) {
          const petTag = `aneis_pet:${rel.coupleId}`;
          if (!target.hasTag(petTag)) {
            system.run(() => {
              if (target.isValid()) target.addTag(petTag);
            });
          } else if (player.isSneaking && !itemStack) {
            // Agachar + clicar com mão vazia transfere comando do pet do parceiro para você!
            ev.cancel = true;
            system.run(() => {
              try {
                const tameable = target.getComponent("minecraft:tameable");
                if (tameable && typeof tameable.tame === "function") {
                  tameable.tame(player);
                  player.onScreenDisplay.setActionBar("§d🐾 Pet compartilhado agora obedece aos seus comandos!");
                  spawnHeartParticles(player, 3);
                }
              } catch {}
            });
          }
        }
      } catch {}
    }
    return;
  }

  // 5) Interações entre dois jogadores
  // Carinho: agachar + interagir com a mão vazia no parceiro
  if (!itemStack && player.isSneaking) {
    const rel = getRelationship(player.id);
    if (rel && rel.partnerId === target.id) {
      ev.cancel = true;
      system.run(() => handleAffectionInteraction(player, target, rel));
    }
    return;
  }

  if (!itemStack) return;
  const typeId = itemStack.typeId;

  // Entrega de Buquê de Flores ao parceiro -> ativa em ambos!
  if (typeId === ITEMS.BUQUE_FLORES) {
    const rel = getRelationship(player.id);
    if (rel && rel.partnerId === target.id) {
      ev.cancel = true;
      system.run(() => {
        if (!consumeMainhandItem(player, ITEMS.BUQUE_FLORES)) return;
        addCoupleConsumableBuff(player, ITEMS.BUQUE_FLORES);
        addCoupleConsumableBuff(target, ITEMS.BUQUE_FLORES);
        spawnHeartParticles(player, 8);
        spawnHeartParticles(target, 8);
        try {
          player.playSound("random.levelup");
          target.playSound("random.levelup");
        } catch {}
        target.sendMessage(`§d💐 §f${player.name} §ddeu um §eBuquê de Flores §dpara você!`);
      });
    }
    return;
  }

  // Entrega / Upgrade de Anel
  if (isRingItem(typeId)) {
    ev.cancel = true;
    system.run(() => handleRingInteraction(player, target, typeId));
    return;
  }

  // Entrega da Carta de Separação
  if (typeId === ITEMS.CARTA_SEPARACAO) {
    ev.cancel = true;
    system.run(() => handleSeparationInteraction(player, target));
  }
});

function handleTestDummyInteraction(player, dummy, typeId) {
  const rel = getRelationship(player.id);

  // 1) Agachar + mão vazia -> Carinho!
  if (!typeId && player.isSneaking) {
    if (rel && rel.partnerIsDummy) {
      const now = system.currentTick;
      const nextAllowed = affectionCooldowns.get(rel.coupleId) || 0;
      if (now < nextAllowed) {
        const secLeft = Math.ceil((nextAllowed - now) / 20);
        player.onScreenDisplay.setActionBar(`§d❤ Carinho em recarga (${secLeft}s)`);
        return;
      }
      affectionCooldowns.set(rel.coupleId, now + CONFIG.AFFECTION_COOLDOWN_TICKS);
      incrementCoupleStat(rel.coupleId, "affections", 1);
      spawnHeartParticles(player, 6);
      spawnHeartParticles(dummy, 6);
      try {
        player.playSound("note.chime");
        player.addEffect("regeneration", CONFIG.AFFECTION_REGEN_TICKS, {
          amplifier: 0,
          showParticles: false,
        });
        player.onScreenDisplay.setActionBar("§d❤ Carinho no Parceiro de Testes! §a(+Regeneração I)");
      } catch {}
    } else {
      player.sendMessage("§e[Testes] Dê um Anel ao Parceiro de Testes primeiro!");
    }
    return;
  }

  // 2) Entregar Buquê de Flores
  if (typeId === ITEMS.BUQUE_FLORES) {
    if (!rel || !rel.partnerIsDummy) {
      player.sendMessage("§e[Testes] Dê um Anel ao Parceiro de Testes primeiro!");
      return;
    }
    if (consumeMainhandItem(player, ITEMS.BUQUE_FLORES)) {
      addCoupleConsumableBuff(player, ITEMS.BUQUE_FLORES);
      spawnHeartParticles(player, 8);
      spawnHeartParticles(dummy, 8);
      try {
        player.playSound("random.levelup");
      } catch {}
    }
    return;
  }

  // 3) Entregar Carta de Separação
  if (typeId === ITEMS.CARTA_SEPARACAO) {
    if (!rel || !rel.partnerIsDummy) {
      player.sendMessage("§c[Testes] Você não está vinculado ao Parceiro de Testes!");
      return;
    }
    if (RINGS[rel.ringType]?.indissoluble) {
      player.sendMessage(
        "§e[Anéis] ✦ O §lAnel do Eterno Compromisso §r§enão permite separação! Este vínculo é eterno."
      );
      return;
    }
    if (consumeMainhandItem(player, ITEMS.CARTA_SEPARACAO)) {
      closeCoupleVault(rel.coupleId);
      clearRelationship(player.id);
      removeBondItem(player);
      try {
        player.playSound("random.glass");
      } catch {}
      player.sendMessage("§c💔 [Testes] Vínculo com o Parceiro de Testes desfeito!");
    }
    return;
  }

  // 4) Entregar / Evoluir Anel (aceitação automática!)
  if (typeId && isRingItem(typeId)) {
    const ringInfo = RINGS[typeId];
    if (rel && !rel.partnerIsDummy) {
      player.sendMessage(
        `§c[Anéis] Poligamia não é permitida! Você já possui vínculo com §e${rel.partnerName}§c.`
      );
      return;
    }

    const isUpgrade = Boolean(rel && rel.partnerIsDummy);
    if (typeId === ITEMS.ETERNO) {
      if (!isUpgrade || rel.tier < 3) {
        player.sendMessage(
          "§c[Anéis] O §eAnel do Eterno Compromisso §csó pode ser usado por jogadores já §bCasados§c!"
        );
        return;
      }
      const marriedSince = rel.marriedAt ?? rel.pairedAt ?? system.currentTick;
      const marriedDays = Math.floor(
        Math.max(0, system.currentTick - marriedSince) / CONFIG.TICKS_PER_DAY
      );
      if (marriedDays < CONFIG.ETERNAL_REQUIRED_DAYS) {
        player.sendMessage(
          `§c[Anéis] O Anel do Eterno Compromisso exige §e${CONFIG.ETERNAL_REQUIRED_DAYS} dias casados§c! §7(Atual: ${marriedDays}/${CONFIG.ETERNAL_REQUIRED_DAYS}d — use o Painel Admin com /tag @s add aneis_admin para avançar!)`
        );
        return;
      }
    }

    if (isUpgrade) {
      const currentRing = RINGS[rel.ringType];
      if (currentRing && ringInfo.tier < currentRing.tier) {
        player.sendMessage(
          `§c[Anéis] Não é possível trocar por um anel de nível inferior! §7(Atual: ${currentRing.shortName})`
        );
        return;
      }
    }

    if (!consumeMainhandItem(player, typeId)) return;

    const coupleId = makeCoupleId(player.id, "dummy_partner");
    const now = system.currentTick;
    const pairedAt = isUpgrade && rel?.pairedAt ? rel.pairedAt : now;
    const marriedAt = rel?.marriedAt || (ringInfo.tier >= 3 ? now : undefined);

    closeCoupleVault(coupleId);

    setRelationship(player.id, {
      partnerId: dummy.id,
      partnerName: "Parceiro de Testes",
      partnerIsDummy: true,
      ringType: typeId,
      tier: ringInfo.tier,
      material: ringInfo.material,
      coupleId,
      pairedAt,
      marriedAt,
    });

    ensureBondItem(player);
    spawnHeartParticles(player, 10);
    spawnHeartParticles(dummy, 10);
    try {
      player.playSound("random.levelup");
    } catch {}
    player.sendMessage(
      `§e[Testes] §aO Parceiro de Testes aceitou o ${ringInfo.color}§l${ringInfo.name}§r§a! Use o §dVínculo do Casal §apara testar todas as funções.`
    );
    return;
  }

  // 5) Clique normal (sem item) -> Menu do Boneco de Testes
  showTestDummyMenu(
    player,
    dummy,
    () => {
      // Simular receber Carta de Separação (Coração Partido em MIM)
      const curRel = getRelationship(player.id);
      if (curRel) {
        closeCoupleVault(curRel.coupleId);
        clearRelationship(player.id);
        removeBondItem(player);
      }
      setSeparationPenalty(player.id, {
        active: true,
        expiresAtTick: system.currentTick + CONFIG.SEPARATION_DURATION_TICKS,
        kills: 0,
      });
      try {
        player.playSound("mob.wither.break_block");
      } catch {}
      player.sendMessage(
        `§c[Testes] 💔 Penalidade de Carta de Separação aplicada em você! Mate §e${CONFIG.REDEMPTION_KILLS_REQUIRED} mobs hostis §cpara testar o Buff Eterno.`
      );
    },
    () => {
      const curRel = getRelationship(player.id);
      if (curRel && curRel.partnerIsDummy) {
        closeCoupleVault(curRel.coupleId);
        clearRelationship(player.id);
        removeBondItem(player);
      }
      try {
        dummy.remove();
      } catch {}
      player.sendMessage("§e[Testes] Boneco de Testes removido.");
    }
  );
}

function handleAffectionInteraction(player, target, rel) {
  const now = system.currentTick;
  const nextAllowed = affectionCooldowns.get(rel.coupleId) || 0;
  if (now < nextAllowed) {
    const secLeft = Math.ceil((nextAllowed - now) / 20);
    player.onScreenDisplay.setActionBar(`§d❤ Carinho em recarga (${secLeft}s)`);
    return;
  }

  affectionCooldowns.set(rel.coupleId, now + CONFIG.AFFECTION_COOLDOWN_TICKS);
  incrementCoupleStat(rel.coupleId, "affections", 1);
  spawnHeartParticles(player);
  spawnHeartParticles(target);

  try {
    player.playSound("note.chime");
    target.playSound("note.chime");
  } catch {}

  try {
    player.addEffect("regeneration", CONFIG.AFFECTION_REGEN_TICKS, {
      amplifier: 0,
      showParticles: false,
    });
    target.addEffect("regeneration", CONFIG.AFFECTION_REGEN_TICKS, {
      amplifier: 0,
      showParticles: false,
    });
  } catch {}

  try {
    player.onScreenDisplay.setActionBar(`§d❤ Você fez carinho em ${target.name}! §a(+Regeneração I)`);
    target.onScreenDisplay.setActionBar(`§d❤ ${player.name} fez carinho em você! §a(+Regeneração I)`);
  } catch {}
}

async function handleRingInteraction(proposer, target, ringTypeId) {
  if (busyPlayers.has(proposer.id) || busyPlayers.has(target.id)) {
    proposer.sendMessage("§e[Anéis] Já existe uma solicitação pendente. Aguarde um instante.");
    return;
  }

  const ringInfo = RINGS[ringTypeId];
  const proposerRel = getRelationship(proposer.id);
  const targetRel = getRelationship(target.id);

  // Regra anti-poligamia
  if (proposerRel && proposerRel.partnerId !== target.id) {
    proposer.sendMessage(
      `§c[Anéis] Poligamia não é permitida! Você já possui vínculo com §e${proposerRel.partnerName}§c.`
    );
    return;
  }
  if (targetRel && targetRel.partnerId !== proposer.id) {
    proposer.sendMessage(
      `§c[Anéis] §e${target.name} §cjá possui um vínculo com outra pessoa!`
    );
    return;
  }

  const isUpgrade = Boolean(proposerRel && proposerRel.partnerId === target.id);

  // Regra especial do Anel do Eterno Compromisso: exige estar casado há pelo menos 100 dias!
  if (ringTypeId === ITEMS.ETERNO) {
    if (!isUpgrade || !proposerRel || proposerRel.tier < 3) {
      proposer.sendMessage(
        "§c[Anéis] O §eAnel do Eterno Compromisso §csó pode ser usado por jogadores já §bCasados§c!"
      );
      return;
    }
    const marriedSince = proposerRel.marriedAt ?? proposerRel.pairedAt ?? system.currentTick;
    const marriedDays = Math.floor(
      Math.max(0, system.currentTick - marriedSince) / CONFIG.TICKS_PER_DAY
    );
    if (marriedDays < CONFIG.ETERNAL_REQUIRED_DAYS) {
      proposer.sendMessage(
        `§c[Anéis] O Anel do Eterno Compromisso exige pelo menos §e${CONFIG.ETERNAL_REQUIRED_DAYS} dias casados§c! §7(Atual: ${marriedDays}/${CONFIG.ETERNAL_REQUIRED_DAYS} dias)`
      );
      return;
    }
  }

  // Regra de troca / upgrade: apenas mesmo nível ou superior
  if (isUpgrade) {
    const currentRing = RINGS[proposerRel.ringType];
    if (currentRing && ringInfo.tier < currentRing.tier) {
      proposer.sendMessage(
        `§c[Anéis] Não é possível trocar por um anel de nível inferior! §7(Atual: ${currentRing.shortName})`
      );
      return;
    }
  }

  busyPlayers.add(proposer.id);
  busyPlayers.add(target.id);
  proposer.sendMessage(`§d[Anéis] §fPedido de ${ringInfo.color}${ringInfo.name} §fenviado para §e${target.name}§f...`);

  try {
    const accepted = await showRingProposalForm(target, proposer, ringInfo, isUpgrade);
    if (!accepted) {
      proposer.sendMessage(`§e[Anéis] ${target.name} recusou o ${ringInfo.name}.`);
      target.sendMessage(`§7[Anéis] Você recusou o anel de ${proposer.name}.`);
      return;
    }

    if (!proposer.isValid() || !target.isValid()) return;

    if (!consumeMainhandItem(proposer, ringTypeId)) {
      proposer.sendMessage("§c[Anéis] Você precisa manter o anel na mão até ser aceito!");
      target.sendMessage("§c[Anéis] A troca foi cancelada pois o anel não estava mais na mão.");
      return;
    }

    const coupleId = makeCoupleId(proposer.id, target.id);
    const now = system.currentTick;
    const pairedAt = isUpgrade && proposerRel?.pairedAt ? proposerRel.pairedAt : now;
    const marriedAt =
      proposerRel?.marriedAt || (ringInfo.tier >= 3 ? now : undefined);

    closeCoupleVault(coupleId);

    setRelationship(proposer.id, {
      partnerId: target.id,
      partnerName: target.name,
      ringType: ringTypeId,
      tier: ringInfo.tier,
      material: ringInfo.material,
      coupleId,
      pairedAt,
      marriedAt,
    });

    setRelationship(target.id, {
      partnerId: proposer.id,
      partnerName: proposer.name,
      ringType: ringTypeId,
      tier: ringInfo.tier,
      material: ringInfo.material,
      coupleId,
      pairedAt,
      marriedAt,
    });

    ensureBondItem(proposer);
    ensureBondItem(target);

    spawnHeartParticles(proposer, 10);
    spawnHeartParticles(target, 10);

    try {
      proposer.playSound("random.levelup");
      target.playSound("random.levelup");
    } catch {}

    const verb = isUpgrade ? "atualizaram o vínculo para" : "agora estão unidos pelo";
    world.sendMessage(
      `§d❤ §f§l${proposer.name} §r§de §f§l${target.name} §r§d${verb} ${ringInfo.color}§l${ringInfo.name}§r§d!`
    );
  } finally {
    busyPlayers.delete(proposer.id);
    busyPlayers.delete(target.id);
  }
}

async function handleSeparationInteraction(initiator, target) {
  if (busyPlayers.has(initiator.id) || busyPlayers.has(target.id)) return;

  const rel = getRelationship(initiator.id);
  if (!rel || rel.partnerId !== target.id) {
    initiator.sendMessage(
      "§c[Anéis] Você só pode entregar a Carta de Separação ao seu parceiro atual!"
    );
    return;
  }

  if (RINGS[rel.ringType]?.indissoluble) {
    initiator.sendMessage(
      "§e[Anéis] ✦ O §lAnel do Eterno Compromisso §r§enão permite separação! Este vínculo é eterno."
    );
    return;
  }

  busyPlayers.add(initiator.id);
  try {
    const confirmed = await showSeparationConfirmForm(initiator, target.name, false);
    if (!confirmed) return;
    if (!initiator.isValid() || !target.isValid()) return;

    if (!consumeMainhandItem(initiator, ITEMS.CARTA_SEPARACAO)) {
      initiator.sendMessage("§c[Anéis] Mantenha a Carta de Separação na mão para confirmar.");
      return;
    }

    closeCoupleVault(rel.coupleId);
    clearRelationship(initiator.id);
    clearRelationship(target.id);
    removeBondItem(initiator);
    removeBondItem(target);

    setSeparationPenalty(target.id, {
      active: true,
      expiresAtTick: system.currentTick + CONFIG.SEPARATION_DURATION_TICKS,
      kills: 0,
    });

    try {
      initiator.playSound("random.glass");
      target.playSound("mob.wither.break_block");
    } catch {}

    world.sendMessage(
      `§c💔 §f${initiator.name} §7entregou uma §cCarta de Separação §7para §f${target.name}§7. O vínculo foi desfeito!`
    );
    target.sendMessage(
      `§c[Anéis] 💔 Seu coração foi partido! Você ficará com metade da vida e da fome por §e${CONFIG.SEPARATION_DAYS} dias §c(ou derrote §e${CONFIG.REDEMPTION_KILLS_REQUIRED} mobs hostis §cpara superar e ganhar um Buff Eterno!).`
    );
  } finally {
    busyPlayers.delete(initiator.id);
  }
}

async function handleOfflineSeparation(initiator) {
  if (busyPlayers.has(initiator.id)) return;

  const rel = getRelationship(initiator.id);
  if (!rel) {
    initiator.sendMessage("§7[Anéis] Você não possui nenhum vínculo ativo para desfazer.");
    return;
  }

  if (RINGS[rel.ringType]?.indissoluble) {
    initiator.sendMessage(
      "§e[Anéis] ✦ O §lAnel do Eterno Compromisso §r§enão permite separação! Este vínculo é eterno."
    );
    return;
  }

  const onlinePartner = world.getAllPlayers().find((p) => p.id === rel.partnerId);
  if (onlinePartner && onlinePartner.isValid()) {
    initiator.sendMessage(
      `§e[Anéis] §f${rel.partnerName} §eestá online! Interaja diretamente com ele(a) segurando a Carta de Separação para entregar.`
    );
    return;
  }

  busyPlayers.add(initiator.id);
  try {
    const confirmed = await showSeparationConfirmForm(initiator, rel.partnerName, true);
    if (!confirmed) return;
    if (!initiator.isValid()) return;

    if (!consumeMainhandItem(initiator, ITEMS.CARTA_SEPARACAO)) {
      initiator.sendMessage("§c[Anéis] Mantenha a Carta de Separação na mão para confirmar.");
      return;
    }

    closeCoupleVault(rel.coupleId);
    clearRelationship(initiator.id);
    clearRelationship(rel.partnerId);
    removeBondItem(initiator);

    setPendingSeparation(rel.partnerId, {
      fromName: initiator.name,
    });

    try {
      initiator.playSound("random.glass");
    } catch {}

    world.sendMessage(
      `§c💔 §f${initiator.name} §7enviou uma §cCarta de Separação §7para §f${rel.partnerName} §7(offline). O vínculo foi desfeito!`
    );
  } finally {
    busyPlayers.delete(initiator.id);
  }
}

// ===== Uso de Itens (Menu, Carta Offline, Buquê, Carta de Amor, Fogos de Coração) =====

world.afterEvents.itemUse.subscribe((ev) => {
  const player = ev.source;
  const item = ev.itemStack;
  if (!player || player.typeId !== "minecraft:player" || !item) return;

  if (item.typeId === ITEMS.VINCULO_CASAL) {
    const rel = getRelationship(player.id);
    if (player.isSneaking && rel && RINGS[rel.ringType]?.canSummon) {
      const health = player.getComponent("minecraft:health");
      if (health && health.currentValue < health.effectiveMax / 2) {
        trySummonPartner(player, rel);
        return;
      }
    }
    showCoupleMenu(player);
    return;
  }

  if (item.typeId === ITEMS.CARTA_SEPARACAO) {
    handleOfflineSeparation(player);
    return;
  }

  if (item.typeId === ITEMS.BUQUE_FLORES) {
    const rel = getRelationship(player.id);
    if (!rel) {
      player.sendMessage("§e[Buquê] Você precisa de um relacionamento ativo para aproveitar o efeito do Buquê!");
      return;
    }
    if (consumeMainhandItem(player, ITEMS.BUQUE_FLORES)) {
      addCoupleConsumableBuff(player, ITEMS.BUQUE_FLORES);
      spawnHeartParticles(player, 8);
      try {
        player.playSound("random.orb");
      } catch {}
    }
    return;
  }

  if (item.typeId === ITEMS.CARTA_AMOR) {
    const rel = getRelationship(player.id);
    if (!rel) {
      player.sendMessage("§e[Carta de Amor] Você precisa ter um parceiro para enviar uma Carta de Amor!");
      return;
    }
    const partner = world.getAllPlayers().find((p) => p.id === rel.partnerId);
    if (!partner || !partner.isValid()) {
      player.sendMessage(`§e[Carta de Amor] ${rel.partnerName} não está online no momento.`);
      return;
    }
    showLoveLetterForm(player, rel.partnerName).then((msg) => {
      if (!msg || !player.isValid() || !partner.isValid()) return;
      if (!consumeMainhandItem(player, ITEMS.CARTA_AMOR)) return;
      try {
        partner.onScreenDisplay.setTitle(`§d💌 ${player.name}`, {
          subtitle: `§f"${msg}"`,
          fadeInDuration: 10,
          stayDuration: 80,
          fadeOutDuration: 20,
        });
        partner.playSound("random.levelup");
        player.playSound("note.chime");
      } catch {}
      spawnHeartParticles(partner, 10);
      player.sendMessage(`§d💌 Carta de Amor enviada para §f${partner.name}§d!`);
      partner.sendMessage(`§d💌 Carta de Amor de §f${player.name}§d: §f"${msg}"`);
    });
    return;
  }

  if (item.typeId === ITEMS.FOGOS_CORACAO) {
    if (consumeMainhandItem(player, ITEMS.FOGOS_CORACAO)) {
      try {
        player.playSound("firework.blast");
        player.playSound("firework.twinkle");
      } catch {}
      spawnHeartParticles(player, 24);
    }
    return;
  }

  if (item.typeId === ITEMS.PEDRA_LAR) {
    const rel = getRelationship(player.id);
    if (!rel) {
      player.sendMessage("§e[Pedra do Lar] Você precisa ter um relacionamento ativo para usar a Pedra do Lar!");
      return;
    }
    const home = getHomeLocationForCouple(rel.coupleId, false);
    if (!home) {
      player.sendMessage(
        "§e[Pedra do Lar] Coloque uma §dCama de Casal §eou §dTotem de Terreno §eprimeiro para definir o lar do casal!"
      );
      return;
    }
    const now = system.currentTick;
    const nextUse = hearthstoneCooldowns.get(player.id) || 0;
    if (now < nextUse) {
      const sec = Math.ceil((nextUse - now) / 20);
      player.sendMessage(`§e[Pedra do Lar] Recarregando... aguarde ${sec}s.`);
      return;
    }
    try {
      const dim = world.getDimension(home.dimensionId);
      player.teleport(
        { x: home.location.x, y: home.location.y + 0.5, z: home.location.z },
        { dimension: dim, checkForBlocks: false }
      );
      hearthstoneCooldowns.set(player.id, now + CONFIG.HEARTHSTONE_COOLDOWN_TICKS);
      player.playSound("mob.endermen.portal");
      spawnHeartParticles(player, 10);
      player.sendMessage(`§d[Pedra do Lar] §aTeleportado(a) para a ${home.label}!`);
    } catch {
      player.sendMessage("§c[Pedra do Lar] Não foi possível teleportar agora.");
    }
    return;
  }

  if (isRingItem(item.typeId)) {
    const ring = RINGS[item.typeId];
    player.sendMessage(
      `§d[Anéis] ${ring.color}§l${ring.name}§r§7: ${ring.description}\n` +
        `§7Para equipar, interaja (clique direito/tocar) diretamente em outro jogador segurando este anel!`
    );
  }
});

// ===== Comidas Exclusivas do Casal =====

world.afterEvents.itemCompleteUse.subscribe((ev) => {
  const player = ev.source;
  const item = ev.itemStack;
  if (!player || player.typeId !== "minecraft:player" || !item) return;

  if (COUPLE_CONSUMABLES[item.typeId] && item.typeId !== ITEMS.BUQUE_FLORES) {
    const rel = getRelationship(player.id);
    if (!rel) {
      player.sendMessage("§7[Anéis] Comida saborosa! (O buff especial ativa quando você tem um vínculo de casal.)");
      return;
    }
    addCoupleConsumableBuff(player, item.typeId);
    spawnHeartParticles(player, 5);
  }
});

// ===== Proteção Total Contra Fogo Amigo (Casados, Pets Compartilhados e Filhos) =====

function resolvePlayerAttacker(damageSource) {
  if (!damageSource) return null;
  if (damageSource.damagingEntity?.typeId === "minecraft:player") {
    return damageSource.damagingEntity;
  }
  const proj = damageSource.damagingProjectile;
  if (proj) {
    try {
      const projComp = proj.getComponent("minecraft:projectile");
      if (projComp?.owner && projComp.owner.typeId === "minecraft:player") {
        return projComp.owner;
      }
    } catch {}
  }
  return null;
}

world.afterEvents.entityHurt.subscribe((ev) => {
  const victim = ev.hurtEntity;
  if (!victim || !victim.isValid()) return;

  // 0) Espada do Filho Pródigo na mão do Filho: total de 10 de dano (base 7 + 3 bônus)!
  const rawAttacker = ev.damageSource?.damagingEntity;
  if (rawAttacker && rawAttacker.typeId === "aneis:filho_casal" && victim.typeId !== "minecraft:player") {
    try {
      const eq = rawAttacker.getComponent("minecraft:equippable");
      const mh = eq?.getEquipment(EquipmentSlot.Mainhand);
      if (mh && mh.typeId === ITEMS.ESPADA_FILHO_PRODIGO) {
        const vh = victim.getComponent("minecraft:health");
        if (vh && vh.currentValue > 0) {
          const extra = Math.max(0, 10 - ev.damage);
          if (extra > 0) {
            vh.setCurrentValue(Math.max(0, vh.currentValue - extra));
          }
          victim.dimension.spawnParticle("minecraft:critical_hit_emitter", {
            x: victim.location.x,
            y: victim.location.y + 1.0,
            z: victim.location.z,
          });
        }
      }
    } catch {}
  }

  const attacker = resolvePlayerAttacker(ev.damageSource);

  // 1) Filho do Casal ferido
  if (victim.typeId === "aneis:filho_casal") {
    // Imunidade total enquanto o Bebê está dentro do Berço da Família!
    if (isChildImmuneInCradle(victim)) {
      try {
        const h = victim.getComponent("minecraft:health");
        if (h && h.currentValue > 0) {
          h.setCurrentValue(h.effectiveMax);
        }
        victim.extinguishFire(false);
      } catch {}
      return;
    }

    const child = findChildDataByEntity(victim);
    if (child && attacker) {
      const rel = getRelationship(attacker.id);
      if (rel && rel.coupleId === child.coupleId) {
        // Pais não machucam o próprio filho
        try {
          const h = victim.getComponent("minecraft:health");
          if (h && h.currentValue > 0) {
            h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + ev.damage));
          }
          attacker.onScreenDisplay.setActionBar(`§d❤ Você não pode ferir seu filho(a) ${child.name}!`);
        } catch {}
        return;
      }
    }
    handleChildLowHealth(victim);
    return;
  }

  // 1.5) Boneco de Testes: simula proteção sem fogo amigo de casados!
  if (victim.typeId === "aneis:boneco_teste_ent" && attacker) {
    const rel = getRelationship(attacker.id);
    const ring = rel ? RINGS[rel.ringType] : null;
    if (rel && rel.partnerIsDummy && ring && ring.friendlyFireProtected) {
      try {
        const h = victim.getComponent("minecraft:health");
        if (h && h.currentValue > 0) {
          h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + ev.damage));
        }
        victim.extinguishFire(false);
        attacker.onScreenDisplay.setActionBar("§d❤ Você não pode causar dano ao seu cônjuge!");
      } catch {}
    }
    return;
  }

  // 2) Pets compartilhados do casal (Namoro+)
  if (victim.typeId !== "minecraft:player" && attacker) {
    const rel = getRelationship(attacker.id);
    const ring = rel ? RINGS[rel.ringType] : null;
    if (rel && ring && ring.sharesPets && victim.hasTag(`aneis_pet:${rel.coupleId}`)) {
      try {
        const h = victim.getComponent("minecraft:health");
        if (h && h.currentValue > 0) {
          h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + ev.damage));
        }
        attacker.onScreenDisplay.setActionBar("§d🐾 Você não pode ferir um pet do casal!");
      } catch {}
    }
    return;
  }

  // 3) Jogadores Casados / Eterno Compromisso
  if (victim.typeId !== "minecraft:player" || !attacker || attacker.id === victim.id) return;

  const rel = getRelationship(victim.id);
  if (!rel || rel.partnerId !== attacker.id) return;

  const ring = RINGS[rel.ringType];
  if (!ring || !ring.friendlyFireProtected) return;

  try {
    const health = victim.getComponent("minecraft:health");
    if (health && health.currentValue > 0) {
      const restored = Math.min(health.effectiveMax, health.currentValue + ev.damage);
      health.setCurrentValue(restored);
    }
    try {
      victim.extinguishFire(false);
    } catch {}
    attacker.onScreenDisplay.setActionBar("§d❤ Você não pode causar dano ao seu cônjuge!");
  } catch {}
});

// ===== Mortes (Filho do Casal e Redenção da Carta de Separação) =====

world.afterEvents.entityDie.subscribe((ev) => {
  const dead = ev.deadEntity;
  if (!dead) return;

  if (dead.typeId === "aneis:filho_casal") {
    handleChildDeath(dead);
    return;
  }

  const killer = resolvePlayerAttacker(ev.damageSource);
  if (!killer) return;

  // Sincronia de Combate em Dupla: matar mob hostil a até 30 blocos do parceiro (Namoro+) dá XP extra!
  if (HOSTILE_MOBS.has(dead.typeId)) {
    const kRel = getRelationship(killer.id);
    if (kRel && kRel.tier >= 2) {
      const partner = kRel.partnerIsDummy
        ? findDummyEntity(kRel.partnerId)
        : world.getAllPlayers().find((p) => p.id === kRel.partnerId);
      if (
        partner &&
        partner.isValid() &&
        partner.dimension.id === killer.dimension.id &&
        distanceBetween(killer, partner) <= CONFIG.SYNERGY_RANGE
      ) {
        incrementCoupleStat(kRel.coupleId, "mobsTogether", 1);
        try {
          killer.addExperience(5);
          if (!kRel.partnerIsDummy) partner.addExperience(5);
        } catch {}
      }
    }
  }

  const sep = getSeparationPenalty(killer.id);
  if (!sep || !sep.active) return;

  if (!HOSTILE_MOBS.has(dead.typeId)) return;

  sep.kills = (sep.kills || 0) + 1;

  if (sep.kills >= CONFIG.REDEMPTION_KILLS_REQUIRED) {
    clearSeparationPenalty(killer.id);
    setRedemptionBuff(killer.id, true);

    try {
      killer.playSound("ui.toast.challenge_complete");
    } catch {}
    spawnHeartParticles(killer, 12);

    world.sendMessage(
      `§6✦ SUPERAÇÃO! §f§l${killer.name} §r§aderrotou §e${CONFIG.REDEMPTION_KILLS_REQUIRED} mobs hostis §ae conquistou o §6Buff Eterno de Força e Vida§a!`
    );
  } else {
    setSeparationPenalty(killer.id, sep);
    if (sep.kills % 5 === 0 || sep.kills >= CONFIG.REDEMPTION_KILLS_REQUIRED - 3) {
      killer.sendMessage(
        `§e[Superação] §fMobs hostis derrotados: §a${sep.kills}/${CONFIG.REDEMPTION_KILLS_REQUIRED}`
      );
    }
  }
});

// ===== Respawn / Entrada =====

world.afterEvents.playerSpawn.subscribe((ev) => {
  const player = ev.player;
  if (!player) return;

  system.runTimeout(() => {
    if (!player.isValid()) return;

    const pending = getPendingSeparation(player.id);
    if (pending) {
      clearPendingSeparation(player.id);
      removeBondItem(player);
      setSeparationPenalty(player.id, {
        active: true,
        expiresAtTick: system.currentTick + CONFIG.SEPARATION_DURATION_TICKS,
        kills: 0,
      });
      try {
        player.playSound("mob.wither.break_block");
      } catch {}
      player.sendMessage(
        `§c[Anéis] 💔 Enquanto você estava offline, §f${pending.fromName} §centregou uma Carta de Separação! Você ficará com metade da vida e da fome por §e${CONFIG.SEPARATION_DAYS} dias §c(ou derrote §e${CONFIG.REDEMPTION_KILLS_REQUIRED} mobs hostis §cpara superar e ganhar o Buff Eterno!).`
      );
      return;
    }

    const rel = getRelationship(player.id);
    if (rel) {
      ensureBondItem(player);
    }
  }, 15);
});

// ===== Loop Principal (20 ticks = 1s) =====

function applyBuffEffect(player, effectId, amplifier, duration = 60) {
  if (amplifier < 0) return;
  try {
    player.addEffect(effectId, duration, {
      amplifier,
      showParticles: false,
    });
  } catch {}
}

system.runInterval(() => {
  const players = world.getAllPlayers();
  const playerMap = new Map();
  for (const p of players) {
    playerMap.set(p.id, p);
  }

  // Monitora despertar na Cama de Casal
  tickCoupleBeds(players);

  const now = system.currentTick;

  for (const player of players) {
    if (!player.isValid()) continue;

    let bestHealthAmp = -1;
    let bestStrengthAmp = -1;
    let bestSpeedAmp = -1;
    let bestResistanceAmp = -1;
    let poisonImmune = false;

    // 1) Buff Eterno de Superação
    if (hasRedemptionBuff(player.id)) {
      bestHealthAmp = Math.max(bestHealthAmp, CONFIG.REDEMPTION_BUFF.healthBoostAmplifier);
      bestStrengthAmp = Math.max(bestStrengthAmp, CONFIG.REDEMPTION_BUFF.strengthAmplifier);
    }

    // 2) Penalidade da Carta de Separação
    const sep = getSeparationPenalty(player.id);
    let sepActive = false;
    if (sep && sep.active) {
      if (now >= sep.expiresAtTick) {
        clearSeparationPenalty(player.id);
        player.sendMessage(
          "§a[Anéis] Os 50 dias passaram e a penalidade da Carta de Separação terminou."
        );
      } else {
        sepActive = true;
        try {
          const health = player.getComponent("minecraft:health");
          if (health && health.currentValue > CONFIG.SEPARATION_MAX_HEALTH) {
            health.setCurrentValue(CONFIG.SEPARATION_MAX_HEALTH);
          }
        } catch {}

        let hungerCapped = false;
        try {
          const hunger = player.getComponent("minecraft:player.hunger");
          if (hunger && typeof hunger.currentValue === "number") {
            if (hunger.currentValue > CONFIG.SEPARATION_MAX_HUNGER) {
              hunger.setCurrentValue(CONFIG.SEPARATION_MAX_HUNGER);
            }
            hungerCapped = true;
          }
        } catch {}

        if (!hungerCapped) {
          applyBuffEffect(player, "hunger", 1);
        }

        const daysLeft = Math.ceil((sep.expiresAtTick - now) / CONFIG.TICKS_PER_DAY);
        try {
          player.onScreenDisplay.setActionBar(
            `§c💔 Coração Partido §7| §e${sep.kills}/${CONFIG.REDEMPTION_KILLS_REQUIRED} mobs §7| §c${daysLeft}d restantes`
          );
        } catch {}
      }
    }

    // 3) Buffs do Anel Equipado + Comidas/Buquê + Alerta Crítico
    const rel = getRelationship(player.id);
    if (rel && !sepActive) {
      const ring = RINGS[rel.ringType];
      if (ring) {
        const partner = rel.partnerIsDummy
          ? findDummyEntity(rel.partnerId)
          : playerMap.get(rel.partnerId);
        let coupleBuffActive = true;
        let distText = "";

        if (ring.id === ITEMS.ETERNO) {
          // Tier 4: dentro de 50 blocos = poder supremo; fora = Casamento de Diamante
          let within50 = false;
          if (partner && partner.isValid() && partner.dimension.id === player.dimension.id) {
            const dist = Math.floor(distanceBetween(player, partner));
            within50 = dist <= CONFIG.ETERNAL_RANGE;
            distText = within50
              ? `§e✦ ETERNO (${dist}m)`
              : `§bDiamante (${dist}m > ${CONFIG.ETERNAL_RANGE}m)`;
          } else {
            distText = "§bDiamante (Parceiro longe)";
          }

          if (within50) {
            bestHealthAmp = Math.max(bestHealthAmp, ring.closeHealthBoostAmplifier);
            bestStrengthAmp = Math.max(bestStrengthAmp, ring.closeStrengthAmplifier);
            bestSpeedAmp = Math.max(bestSpeedAmp, ring.closeSpeedAmplifier);
            bestResistanceAmp = Math.max(bestResistanceAmp, ring.closeResistanceAmplifier);
            poisonImmune = true;
          } else {
            bestHealthAmp = Math.max(bestHealthAmp, ring.healthBoostAmplifier);
            bestStrengthAmp = Math.max(bestStrengthAmp, ring.strengthAmplifier);
          }
        } else if (ring.requiresProximity) {
          if (partner && partner.isValid() && partner.dimension.id === player.dimension.id) {
            const dist = Math.floor(distanceBetween(player, partner));
            coupleBuffActive = dist <= CONFIG.COMMITMENT_RANGE;
            distText = coupleBuffActive
              ? `§a(${dist}m ✓)`
              : `§c(${dist}m > ${CONFIG.COMMITMENT_RANGE}m)`;
          } else {
            coupleBuffActive = false;
            distText = "§7(Parceiro longe/offline)";
          }

          if (coupleBuffActive) {
            bestHealthAmp = Math.max(bestHealthAmp, ring.healthBoostAmplifier);
            bestStrengthAmp = Math.max(bestStrengthAmp, ring.strengthAmplifier);
          }
        } else {
          bestHealthAmp = Math.max(bestHealthAmp, ring.healthBoostAmplifier);
          bestStrengthAmp = Math.max(bestStrengthAmp, ring.strengthAmplifier);
        }

        // Aplica buffs do Buquê de Flores e Comidas Exclusivas enquanto o buff do casal estiver ativo
        if (coupleBuffActive) {
          const activeFoodBuffs = getCoupleBuffs(player.id).filter((b) => b.expiresAtTick > now);
          if (activeFoodBuffs.length > 0) {
            for (const fb of activeFoodBuffs) {
              const spec = COUPLE_CONSUMABLES[fb.itemId];
              if (!spec) continue;
              for (const eff of spec.effects) {
                if (eff.id === "resistance") {
                  bestResistanceAmp = Math.max(bestResistanceAmp, eff.amplifier);
                } else if (eff.id === "night_vision") {
                  applyBuffEffect(player, "night_vision", eff.amplifier, 240);
                } else {
                  applyBuffEffect(player, eff.id, eff.amplifier, 60);
                }
              }
            }
          }
        }

        // Marcos de Aniversário Automáticos (25, 50, 75, 100 dias juntos)
        const daysTogether = Math.floor(
          Math.max(0, now - (rel.pairedAt || now)) / CONFIG.TICKS_PER_DAY
        );
        const stats = getCoupleStats(rel.coupleId);
        const nextMilestone = CONFIG.ANNIVERSARY_MILESTONES.find(
          (m) => m > (stats.lastAnniversaryDay || 0) && daysTogether >= m
        );
        if (nextMilestone) {
          stats.lastAnniversaryDay = nextMilestone;
          saveCoupleStats(rel.coupleId, stats);
          const celebrateList = [player];
          if (partner && partner.isValid()) celebrateList.push(partner);

          world.sendMessage(
            `§6🎉 ANIVERSÁRIO! §f§l${player.name} §r§de §f§l${rel.partnerName} §r§dcompletaram §e§l${nextMilestone} dias juntos§r§d! Recebam seu Bolo de Aniversário e Fogos de Coração!`
          );
          for (const p of celebrateList) {
            try {
              p.onScreenDisplay.setTitle(`§6🎉 ${nextMilestone} Dias Juntos!`, {
                subtitle: "§dFeliz Aniversário do Casal! ❤",
                fadeInDuration: 10,
                stayDuration: 80,
                fadeOutDuration: 20,
              });
              p.playSound("ui.toast.challenge_complete");
              p.playSound("firework.blast");
              spawnHeartParticles(p, 20);
              const inv = p.getComponent("minecraft:inventory");
              if (inv && inv.container) {
                inv.container.addItem(new ItemStack(ITEMS.BOLO_ANIVERSARIO, 2));
                inv.container.addItem(new ItemStack(ITEMS.FOGOS_CORACAO, 4));
              }
            } catch {}
          }
        }

        // Alerta de vida crítica para casados (< 50% de vida)
        if (ring.canSummon) {
          try {
            const health = player.getComponent("minecraft:health");
            if (health) {
              const isLow = health.currentValue > 0 && health.currentValue < health.effectiveMax / 2;
              if (isLow && !wasBelowHalfHealth.has(player.id)) {
                wasBelowHalfHealth.add(player.id);
                const nextAlert = criticalAlertCooldowns.get(player.id) || 0;
                if (now >= nextAlert) {
                  criticalAlertCooldowns.set(player.id, now + CONFIG.CRITICAL_ALERT_COOLDOWN_TICKS);
                  player.onScreenDisplay.setActionBar(
                    `§b⚡ Vida baixa! Agache + use o Vínculo do Casal para invocar ${rel.partnerName}!`
                  );
                  if (partner && partner.isValid()) {
                    const distInfo =
                      partner.dimension.id === player.dimension.id
                        ? `${Math.floor(distanceBetween(player, partner))} blocos`
                        : "outra dimensão";
                    try {
                      partner.playSound("note.pling");
                    } catch {}
                    partner.sendMessage(
                      `§c⚠ ALERTA: §fSeu cônjuge §e${player.name} §festá com menos da metade da vida! §7(${distInfo})`
                    );
                    partner.onScreenDisplay.setActionBar(
                      `§c⚠ ${player.name} está com vida crítica! (${distInfo})`
                    );
                  }
                }
              } else if (!isLow) {
                wasBelowHalfHealth.delete(player.id);
              }
            }
          } catch {}
        }

        // Buffs de Paternidade/Maternidade: SOMAM aos buffs do anel do cônjuge!
        const pBonus = getParentingBonusesForPlayer(player, rel);
        if (pBonus.strengthAdd > 0) {
          bestStrengthAmp = bestStrengthAmp < 0 ? pBonus.strengthAdd - 1 : bestStrengthAmp + pBonus.strengthAdd;
        }
        if (pBonus.healthBoostAdd > 0) {
          bestHealthAmp = bestHealthAmp < 0 ? pBonus.healthBoostAdd - 1 : bestHealthAmp + pBonus.healthBoostAdd;
        }
        if (pBonus.speedAdd > 0) {
          bestSpeedAmp = bestSpeedAmp < 0 ? pBonus.speedAdd - 1 : bestSpeedAmp + pBonus.speedAdd;
        }
        if (pBonus.resistanceAdd > 0) {
          bestResistanceAmp = Math.min(
            3,
            bestResistanceAmp < 0 ? pBonus.resistanceAdd - 1 : bestResistanceAmp + pBonus.resistanceAdd
          );
        }
        if (pBonus.hasteAmp >= 0) {
          applyBuffEffect(player, "haste", pBonus.hasteAmp, 60);
        }
        if (pBonus.nightVision) {
          applyBuffEffect(player, "night_vision", 0, 240);
        }
        if (pBonus.regenAmp >= 0) {
          applyBuffEffect(player, "regeneration", pBonus.regenAmp, 60);
        }

        // Buff de Lua de Mel (3 dias após celebrar no Altar de Casamento)
        if (getHoneymoonUntil(player.id) > now) {
          bestSpeedAmp = Math.max(bestSpeedAmp, 0);
          applyBuffEffect(player, "regeneration", 0, 60);
          applyBuffEffect(player, "absorption", 1, 60);
        }

        // Atualiza HUD do Slot Virtual do Anel (quando segurando o Vínculo)
        try {
          const equip = player.getComponent("minecraft:equippable");
          const mainItem = equip?.getEquipment(EquipmentSlot.Mainhand);
          const offItem = equip?.getEquipment(EquipmentSlot.Offhand);
          const holdingBond =
            mainItem?.typeId === ITEMS.VINCULO_CASAL ||
            offItem?.typeId === ITEMS.VINCULO_CASAL;

          if (holdingBond) {
            player.onScreenDisplay.setActionBar(
              `§d💍 ${ring.color}${ring.shortName} §7• §f${rel.partnerName} ${distText}`
            );
          }
        } catch {}
      }
    }

    // Aplica efeitos finais
    if (!sepActive) {
      applyBuffEffect(player, "health_boost", bestHealthAmp);
      applyBuffEffect(player, "strength", bestStrengthAmp);
      applyBuffEffect(player, "speed", bestSpeedAmp);
      applyBuffEffect(player, "resistance", bestResistanceAmp);
      if (poisonImmune) {
        try {
          player.removeEffect("poison");
          player.removeEffect("fatal_poison");
        } catch {}
      }
    }
  }
}, 20);

// Sincronização do Cofre do Casal a cada 10 ticks (0.5s)
system.runInterval(() => {
  tickVaults();
}, 10);

// Loop dos Filhos do Casal a cada 40 ticks (2s)
system.runInterval(() => {
  tickChildren(world.getAllPlayers());
}, 40);

// Limpeza de cofres órfãos ao carregar o mundo
system.runTimeout(() => {
  cleanupOrphanVaults();
}, 40);

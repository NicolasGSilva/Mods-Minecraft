// Saint Craft v0.1.0 - Cosmo System, Senses, Armor Rules, Weight X & Divine Cloth
import { world, system, EquipmentSlot, ItemStack, GameMode } from "@minecraft/server";
import {
  KILLS_TO_UNLOCK, SENSE_THRESHOLDS, COSMO_REGEN, DIVINE_DRAIN_PER_SEC,
  IKHOR_ITEMS, ARMOR_SLOTS, BRONZE_IDS, GOLD_IDS, CONSTELLATIONS, UNARMED_TECHNIQUES,
} from "./config.js";
import {
  getArmorRegistry, saveArmorRegistry, setArmorOwner, releaseArmorToPool,
  getAvailableBronzeCloths, getPlayerData, savePlayerData,
} from "./storage.js";

const SLOT_MAP = {
  helmet: EquipmentSlot.Head,
  chestplate: EquipmentSlot.Chest,
  leggings: EquipmentSlot.Legs,
  boots: EquipmentSlot.Feet,
};

const HOSTILE_FAMILIES = new Set([
  "minecraft:zombie", "minecraft:skeleton", "minecraft:creeper", "minecraft:spider",
  "minecraft:cave_spider", "minecraft:enderman", "minecraft:witch", "minecraft:slime",
  "minecraft:magma_cube", "minecraft:blaze", "minecraft:ghast", "minecraft:phantom",
  "minecraft:drowned", "minecraft:husk", "minecraft:stray", "minecraft:pillager",
  "minecraft:vindicator", "minecraft:evocation_illager", "minecraft:ravager",
  "minecraft:piglin_brute", "minecraft:hoglin", "minecraft:zoglin", "minecraft:wither_skeleton",
  "minecraft:guardian", "minecraft:elder_guardian", "minecraft:shulker", "minecraft:silverfish",
  "minecraft:endermite", "minecraft:vex", "minecraft:warden", "minecraft:breeze",
  "minecraft:bogged", "minecraft:wither", "minecraft:ender_dragon",
]);

const STRONG_MOBS = new Set([
  "minecraft:warden", "minecraft:ravager", "minecraft:elder_guardian",
  "minecraft:piglin_brute", "minecraft:evocation_illager",
]);

const BOSS_MOBS = new Set(["minecraft:wither", "minecraft:ender_dragon"]);

// Track last positions to detect standing still vs moving
const lastPositions = new Map();
// Track saved gold cloth durability while transformed into Divine Cloth
const savedDivineDurability = new Map();
// Track previously equipped Saint Craft armor piece count to detect breakage
const lastEquippedCount = new Map();

export function parseArmorItem(typeId) {
  if (!typeId || !typeId.startsWith("saintcraft:")) return null;
  const raw = typeId.slice("saintcraft:".length);
  for (const slot of ARMOR_SLOTS) {
    if (raw.endsWith("_" + slot)) {
      const clothId = raw.slice(0, -(slot.length + 1));
      const isDivine = clothId.endsWith("_divina");
      const baseId = isDivine ? clothId.slice(0, -"_divina".length) : clothId;
      if (!CONSTELLATIONS[baseId]) return null;
      const tier = isDivine ? "divine" : CONSTELLATIONS[baseId].tier;
      return { clothId, baseId, tier, isDivine, slot };
    }
  }
  return null;
}

export function getEquippedClothInfo(player) {
  const eq = player.getComponent("minecraft:equippable");
  if (!eq) return { pieces: {}, count: 0, mixed: false, complete: false, baseId: null, tier: null, isDivine: false };

  const pieces = {};
  const foundBaseIds = new Set();
  const foundTiers = new Set();
  let count = 0;

  for (const slot of ARMOR_SLOTS) {
    const item = eq.getEquipment(SLOT_MAP[slot]);
    if (!item) continue;
    const info = parseArmorItem(item.typeId);
    if (info) {
      pieces[slot] = { item, ...info };
      foundBaseIds.add(info.baseId);
      foundTiers.add(info.tier);
      count++;
    }
  }

  const mixed = foundBaseIds.size > 1 || foundTiers.size > 1;
  const baseId = foundBaseIds.size === 1 ? [...foundBaseIds][0] : null;
  const tier = foundTiers.size === 1 ? [...foundTiers][0] : null;
  const isDivine = tier === "divine";
  const complete = count === 4 && !mixed;

  return { pieces, count, mixed, complete, baseId, tier, isDivine };
}

export function hasIkhorItem(player) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return false;
  for (let i = 0; i < inv.size; i++) {
    const item = inv.getItem(i);
    if (item && IKHOR_ITEMS.includes(item.typeId)) return true;
  }
  return false;
}

export function giveItemSafe(player, itemStack) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) {
    const leftover = inv.addItem(itemStack);
    if (!leftover) return;
  }
  try {
    player.dimension.spawnItem(itemStack, player.location);
  } catch {}
}

export function stripClothFromPlayer(player, baseId) {
  const eq = player.getComponent("minecraft:equippable");
  if (eq) {
    for (const slot of ARMOR_SLOTS) {
      const item = eq.getEquipment(SLOT_MAP[slot]);
      const info = item ? parseArmorItem(item.typeId) : null;
      if (info && info.baseId === baseId) {
        eq.setEquipment(SLOT_MAP[slot], undefined);
      }
    }
  }
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) {
    const pandoraId = `saintcraft:pandora_${baseId}`;
    for (let i = 0; i < inv.size; i++) {
      const item = inv.getItem(i);
      if (!item) continue;
      if (item.typeId === pandoraId) {
        inv.setItem(i, undefined);
        continue;
      }
      const info = parseArmorItem(item.typeId);
      if (info && info.baseId === baseId) {
        inv.setItem(i, undefined);
      }
    }
  }
  const data = getPlayerData(player);
  if (data.divineActive && data.divineCloth === baseId) {
    data.divineActive = false;
    data.divineCloth = null;
    savePlayerData(player, data);
  }
}

export function getDamageMultiplierForSense(sense) {
  if (sense >= 8) return 2.2;
  if (sense >= 7) return 1.55;
  if (sense >= 6) return 1.0;
  return 0.7;
}

export function activateDivineCloth(player) {
  const data = getPlayerData(player);
  if (data.divineActive) {
    deactivateDivineCloth(player, "§eVocê desativou sua Armadura Divina.");
    return true;
  }

  const eqInfo = getEquippedClothInfo(player);
  if (!eqInfo.complete || eqInfo.tier !== "gold") {
    player.sendMessage("§c[Saint Craft] Você precisa vestir uma Armadura de Ouro completa para despertar a Armadura Divina!");
    return false;
  }
  if (data.sense < 8 || data.cosmoMax < SENSE_THRESHOLDS[8]) {
    player.sendMessage(`§c[Saint Craft] É necessário atingir o §e8º Sentido (${SENSE_THRESHOLDS[8]} Cosmo Máx)§c para suportar uma Armadura Divina!`);
    return false;
  }
  if (!hasIkhorItem(player)) {
    player.sendMessage("§c[Saint Craft] Você precisa portar um item com §dIkhor (Adaga Dourada ou Pulseira de Flores)§c no inventário!");
    return false;
  }
  if (data.cosmo < 60) {
    player.sendMessage("§c[Saint Craft] Cosmo atual muito baixo! Carregue pelo menos 60 pts de Cosmo.");
    return false;
  }

  const eq = player.getComponent("minecraft:equippable");
  const savedDmg = {};
  for (const slot of ARMOR_SLOTS) {
    const oldItem = eq.getEquipment(SLOT_MAP[slot]);
    const dur = oldItem?.getComponent("minecraft:durability");
    savedDmg[slot] = dur ? dur.damage : 0;
    const divItem = new ItemStack(`saintcraft:${eqInfo.baseId}_divina_${slot}`, 1);
    eq.setEquipment(SLOT_MAP[slot], divItem);
  }
  savedDivineDurability.set(player.id, savedDmg);

  data.divineActive = true;
  data.divineCloth = eqInfo.baseId;
  savePlayerData(player, data);

  const cname = CONSTELLATIONS[eqInfo.baseId].name;
  player.dimension.playSound("random.totem", player.location, { volume: 1.5, pitch: 0.9 });
  player.dimension.playSound("ambient.weather.thunder", player.location, { volume: 1.2, pitch: 1.2 });
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    try {
      player.dimension.spawnParticle("minecraft:totem_particle", {
        x: player.location.x + Math.cos(ang) * 1.8,
        y: player.location.y + 1.0 + (i % 3) * 0.5,
        z: player.location.z + Math.sin(ang) * 1.8,
      });
    } catch {}
  }
  world.sendMessage(`§6§l✦ ${player.name} DESPERTOU A ARMADURA DIVINA DE ${cname.toUpperCase()}! ✦`);
  return true;
}

export function deactivateDivineCloth(player, reasonMsg = "§eSeu Cosmo se esgotou! A Armadura Divina retornou à forma de Ouro.") {
  const data = getPlayerData(player);
  const baseId = data.divineCloth;
  if (!data.divineActive || !baseId) return;

  const eq = player.getComponent("minecraft:equippable");
  const savedDmg = savedDivineDurability.get(player.id) || {};
  if (eq) {
    for (const slot of ARMOR_SLOTS) {
      const current = eq.getEquipment(SLOT_MAP[slot]);
      const info = current ? parseArmorItem(current.typeId) : null;
      if (info && info.isDivine && info.baseId === baseId) {
        const goldItem = new ItemStack(`saintcraft:${baseId}_${slot}`, 1);
        const dur = goldItem.getComponent("minecraft:durability");
        if (dur && savedDmg[slot]) {
          dur.damage = Math.min(dur.maxDurability - 1, savedDmg[slot]);
        }
        eq.setEquipment(SLOT_MAP[slot], goldItem);
      }
    }
  }
  // Clean any divine pieces from inventory if player manually unequipped during transformation
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) {
    for (let i = 0; i < inv.size; i++) {
      const item = inv.getItem(i);
      const info = item ? parseArmorItem(item.typeId) : null;
      if (info && info.isDivine) {
        const goldItem = new ItemStack(`saintcraft:${info.baseId}_${info.slot}`, 1);
        inv.setItem(i, goldItem);
      }
    }
  }

  savedDivineDurability.delete(player.id);
  data.divineActive = false;
  data.divineCloth = null;
  savePlayerData(player, data);
  player.sendMessage(reasonMsg);
  try {
    player.dimension.playSound("beacon.deactivate", player.location, { volume: 1.0, pitch: 1.0 });
  } catch {}
}

function checkSenseUpgrade(player, data) {
  let newSense = data.sense;
  if (data.cosmoMax >= SENSE_THRESHOLDS[8] && data.sense < 8) {
    newSense = 8;
  } else if (data.cosmoMax >= SENSE_THRESHOLDS[7] && data.sense < 7) {
    newSense = 7;
  } else if (data.cosmoUnlocked && data.cosmoMax >= SENSE_THRESHOLDS[6] && data.sense < 6) {
    newSense = 6;
  }

  if (newSense > data.sense) {
    data.sense = newSense;
    const label = newSense === 8 ? "§e§l8º SENTIDO (ARAYASHIKI)" : (newSense === 7 ? "§6§l7º SENTIDO" : "§b§l6º SENTIDO");
    world.sendMessage(`§6✦ §f${player.name} §edespertou o ${label}§e!`);
    player.onScreenDisplay.setTitle(`${label}`, {
      subtitle: "§7Seu Cosmo alcançou um novo patamar!",
      fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20,
    });
    try {
      player.dimension.playSound("ui.toast.challenge_complete", player.location, { volume: 1.2, pitch: 1.0 });
    } catch {}
  }
}

export function handleEntityDie(ev) {
  const dead = ev.deadEntity;
  const killer = ev.damageSource?.damagingEntity;
  if (!killer || killer.typeId !== "minecraft:player") return;

  const data = getPlayerData(killer);
  const deadType = dead.typeId;

  // Ender Dragon -> Pulseira de Flores (Ikhor)
  if (deadType === "minecraft:ender_dragon") {
    giveItemSafe(killer, new ItemStack("saintcraft:pulseira_flores", 1));
    world.sendMessage(`§d§l✿ ${killer.name} derrotou o Dragão do Fim e obteve a Pulseira de Flores [Ikhor]!`);
  }

  // Hostile mob check for Cosmo & Kills
  if (!HOSTILE_FAMILIES.has(deadType) && !deadType.startsWith("saintcraft:boss_")) return;

  data.kills = (data.kills || 0) + 1;

  // Unlock 6th Sense at 30 hostile kills
  if (!data.cosmoUnlocked) {
    if (data.kills >= KILLS_TO_UNLOCK) {
      data.cosmoUnlocked = true;
      data.cosmoMax = SENSE_THRESHOLDS[6];
      data.cosmo = SENSE_THRESHOLDS[6];
      data.sense = 6;
      savePlayerData(killer, data);

      giveItemSafe(killer, new ItemStack("saintcraft:foco_cosmo", 1));

      // Roll random available Bronze Cloth
      const available = getAvailableBronzeCloths(BRONZE_IDS);
      if (available.length > 0) {
        const picked = available[Math.floor(Math.random() * available.length)];
        setArmorOwner(picked, killer.id, killer.name);
        giveItemSafe(killer, new ItemStack(`saintcraft:pandora_${picked}`, 1));
        const cname = CONSTELLATIONS[picked].name;
        world.sendMessage(`§b§l✦ ${killer.name} despertou o 6º Sentido e foi escolhido pela Armadura de Bronze de ${cname}!`);
        killer.onScreenDisplay.setTitle("§b§l6º SENTIDO DESPERTO!", {
          subtitle: `§fArmadura sorteada: §b${cname} §7(Caixa de Pandora no inventário)`,
          fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20,
        });
      } else {
        world.sendMessage(`§b§l✦ ${killer.name} despertou o 6º Sentido! §7(Todas as 5 Armaduras de Bronze já possuem dono)`);
        killer.onScreenDisplay.setTitle("§b§l6º SENTIDO DESPERTO!", {
          subtitle: "§7Use seu Foco de Cosmo e conquiste uma Armadura!",
          fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20,
        });
      }
      try {
        killer.dimension.playSound("ui.toast.challenge_complete", killer.location, { volume: 1.2, pitch: 1.0 });
      } catch {}
      return;
    } else {
      savePlayerData(killer, data);
      if (data.kills % 5 === 0 || data.kills === 1) {
        killer.sendMessage(`§b[Cosmo] §7Abates hostis: §f${data.kills}/${KILLS_TO_UNLOCK} §7para despertar o 6º Sentido.`);
      }
      return;
    }
  }

  // Cosmo Max growth after unlock
  let gain = 2;
  if (deadType.startsWith("saintcraft:boss_")) gain = 150;
  else if (BOSS_MOBS.has(deadType)) gain = 80;
  else if (STRONG_MOBS.has(deadType)) gain = 15;

  data.cosmoMax = (data.cosmoMax || 100) + gain;
  data.cosmo = Math.min(data.cosmoMax, (data.cosmo || 0) + Math.ceil(gain * 2));

  // Cancer passive: soul drain heal on kill
  const eqInfo = getEquippedClothInfo(killer);
  if (eqInfo.complete && eqInfo.baseId === "cancer") {
    const hp = killer.getComponent("minecraft:health");
    if (hp) hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + 4));
  }

  checkSenseUpgrade(killer, data);
  savePlayerData(killer, data);
}

export function handleEntityHurt(ev) {
  const victim = ev.hurtEntity;
  if (!victim || victim.typeId !== "minecraft:player") return;
  const damage = ev.damage || 0;
  if (damage <= 0) return;

  const eqInfo = getEquippedClothInfo(victim);
  if (!eqInfo.complete) return;

  const hp = victim.getComponent("minecraft:health");
  if (!hp) return;

  // Tier damage mitigation (Bronze = Iron+Prot II, Gold = Netherite+Prot II, Divine = 3x Gold)
  let healBackRatio = 0;
  if (eqInfo.tier === "bronze") healBackRatio = 0.16;
  else if (eqInfo.tier === "gold") healBackRatio = 0.34;
  else if (eqInfo.tier === "divine") healBackRatio = 0.74;

  if (healBackRatio > 0 && hp.currentValue > 0) {
    const healAmt = damage * healBackRatio;
    try {
      hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + healAmt));
    } catch {}
  }

  // Pisces passive: poison attacker on hit
  const attacker = ev.damageSource?.damagingEntity;
  if (eqInfo.baseId === "peixes" && attacker && attacker.id !== victim.id) {
    try { attacker.addEffect("poison", 80, { amplifier: 1, showParticles: true }); } catch {}
  }
  // Aquarius passive: slow attacker on hit
  if (eqInfo.baseId === "aquario" && attacker && attacker.id !== victim.id) {
    try { attacker.addEffect("slowness", 60, { amplifier: 1, showParticles: true }); } catch {}
  }

  // Phoenix Resurrection passive
  if (eqInfo.baseId === "fenix" && hp.currentValue <= 3) {
    const data = getPlayerData(victim);
    const now = Date.now();
    if (data.cosmo >= 40 && now >= (data.phoenixCdUntil || 0)) {
      data.cosmo -= 40;
      data.phoenixCdUntil = now + 180000; // 3 min cooldown
      savePlayerData(victim, data);
      hp.setCurrentValue(hp.effectiveMax);
      victim.addEffect("fire_resistance", 200, { amplifier: 0, showParticles: false });
      victim.sendMessage("§c§l🔥 RESSURREIÇÃO DA FÊNIX! Você renasceu das cinzas!");
      try {
        victim.dimension.playSound("mob.ghast.fireball", victim.location, { volume: 1.5, pitch: 0.7 });
        victim.dimension.spawnParticle("minecraft:huge_explosion_emitter", victim.location);
      } catch {}
      // Burn nearby enemies
      const nearby = victim.dimension.getEntities({ location: victim.location, maxDistance: 6 });
      for (const e of nearby) {
        if (e.id === victim.id) continue;
        try {
          e.setOnFire(6, true);
          e.applyDamage(12, { damagingEntity: victim });
        } catch {}
      }
    }
  }
}

export function tickCosmoSecond() {
  const reg = getArmorRegistry();

  for (const player of world.getAllPlayers()) {
    const data = getPlayerData(player);

    // 1. Process pending offline revocations (lost house while offline)
    if (Array.isArray(data.pendingRevoke) && data.pendingRevoke.length > 0) {
      for (const lostCloth of data.pendingRevoke) {
        stripClothFromPlayer(player, lostCloth);
        const cname = CONSTELLATIONS[lostCloth]?.name || lostCloth;
        player.sendMessage(`§c§l[12 Casas] §cEnquanto você estava offline, seu guardião perdeu a defesa da Casa de ${cname}! A Armadura de Ouro foi removida de você.`);
      }
      data.pendingRevoke = [];
      savePlayerData(player, data);
    }

    const eqInfo = getEquippedClothInfo(player);
    const eq = player.getComponent("minecraft:equippable");
    const isCreative = player.getGameMode() === GameMode.creative;

    // 2. Detect Armor Break (Option B: if a piece breaks in battle, player loses right & cloth returns to pool/NPC)
    const prevTrack = lastEquippedCount.get(player.id);
    if (prevTrack && prevTrack.baseId && !isCreative && !data.divineActive) {
      if (eqInfo.baseId === prevTrack.baseId && eqInfo.count < prevTrack.count) {
        // Check if missing piece is in inventory or actually broke!
        const inv = player.getComponent("minecraft:inventory")?.container;
        let hasInInv = false;
        if (inv) {
          for (let i = 0; i < inv.size; i++) {
            const it = inv.getItem(i);
            const pi = it ? parseArmorItem(it.typeId) : null;
            if (pi && pi.baseId === prevTrack.baseId) { hasInInv = true; break; }
          }
        }
        if (!hasInInv && eqInfo.count === 3) {
          // Piece broke!
          const brokenId = prevTrack.baseId;
          stripClothFromPlayer(player, brokenId);
          releaseArmorToPool(brokenId);
          const cname = CONSTELLATIONS[brokenId]?.name || brokenId;
          world.sendMessage(`§c§l✦ A Armadura de ${cname} de ${player.name} se despedaçou em batalha e retornou ao destino para um novo usuário!`);
        }
      }
    }
    lastEquippedCount.set(player.id, { baseId: eqInfo.baseId, count: eqInfo.count });

    // 3. Enforce No Mixing Pieces!
    if (eqInfo.mixed && eq) {
      const firstSlot = Object.keys(eqInfo.pieces)[0];
      const keepBase = eqInfo.pieces[firstSlot].baseId;
      for (const [slot, pInfo] of Object.entries(eqInfo.pieces)) {
        if (pInfo.baseId !== keepBase) {
          eq.setEquipment(SLOT_MAP[slot], undefined);
          giveItemSafe(player, pInfo.item);
        }
      }
      player.sendMessage("§c[Saint Craft] Você não pode misturar peças de armaduras diferentes!");
    }

    // 4. Enforce Unique Ownership in Survival
    if (!isCreative && eqInfo.baseId && reg[eqInfo.baseId] && reg[eqInfo.baseId].ownerId && reg[eqInfo.baseId].ownerId !== player.id) {
      for (const [slot, pInfo] of Object.entries(eqInfo.pieces)) {
        eq.setEquipment(SLOT_MAP[slot], undefined);
        giveItemSafe(player, pInfo.item);
      }
      player.sendMessage(`§c[Saint Craft] Esta armadura pertence exclusivamente a §f${reg[eqInfo.baseId].ownerName}§c!`);
      continue;
    }

    // 5. Enforce Minimum Cosmo / Sense Weight X Penalty!
    let crushedByWeight = false;
    if (!isCreative && eqInfo.count > 0 && eqInfo.tier) {
      const reqSense = eqInfo.tier === "divine" ? 8 : (eqInfo.tier === "gold" ? 7 : 6);
      const reqCosmo = SENSE_THRESHOLDS[reqSense];
      if (data.sense < reqSense || data.cosmoMax < reqCosmo) {
        crushedByWeight = true;
        player.addEffect("slowness", 45, { amplifier: 5, showParticles: false });
        player.addEffect("mining_fatigue", 45, { amplifier: 4, showParticles: false });
        player.addEffect("weakness", 45, { amplifier: 4, showParticles: false });
        const hp = player.getComponent("minecraft:health");
        if (hp && hp.currentValue > 2) {
          hp.setCurrentValue(2); // 1 heart!
        }
        player.onScreenDisplay.setActionBar(`§c§l⚠ PESO X! Requer ${reqSense}º Sentido (${reqCosmo} Cosmo) para vestir esta armadura!`);
      }
    }

    // 6. Cosmo Regeneration & Divine Drain
    if (data.cosmoUnlocked) {
      checkSenseUpgrade(player, data);
      const pos = player.location;
      const prev = lastPositions.get(player.id);
      const moved = prev && (Math.abs(pos.x - prev.x) > 0.15 || Math.abs(pos.z - prev.z) > 0.15 || Math.abs(pos.y - prev.y) > 0.2);
      lastPositions.set(player.id, { x: pos.x, y: pos.y, z: pos.z });

      if (data.divineActive) {
        if (!hasIkhorItem(player) || !eqInfo.isDivine) {
          deactivateDivineCloth(player, "§eSua Armadura Divina foi desativada (falta de Ikhor ou peça removida).");
        } else {
          data.cosmo = Math.max(0, (data.cosmo || 0) - DIVINE_DRAIN_PER_SEC);
          // Radiant golden aura
          try {
            player.dimension.spawnParticle("minecraft:totem_particle", {
              x: pos.x, y: pos.y + 1.2, z: pos.z,
            });
          } catch {}
          if (data.cosmo <= 0) {
            deactivateDivineCloth(player);
          }
        }
      } else {
        let regen = moved ? COSMO_REGEN.moving : COSMO_REGEN.still;
        if (eqInfo.complete && eqInfo.baseId === "virgem") regen += 1;
        data.cosmo = Math.min(data.cosmoMax, (data.cosmo || 0) + regen);
      }

      // 7. Sense Buffs (Without Armor vs With Armor) & Constellation Passives
      if (!crushedByWeight) {
        const hasCloth = eqInfo.complete;
        if (data.sense >= 8) {
          player.addEffect("speed", 45, { amplifier: hasCloth ? 2 : 1, showParticles: false });
          player.addEffect("strength", 45, { amplifier: hasCloth ? 2 : 1, showParticles: false });
          player.addEffect("resistance", 45, { amplifier: hasCloth ? (eqInfo.isDivine ? 2 : 1) : 0, showParticles: false });
          if (hasCloth) player.addEffect("jump_boost", 45, { amplifier: 1, showParticles: false });
          // 8th sense purifies wither/poison/weakness
          try {
            player.removeEffect("wither");
            player.removeEffect("poison");
            player.removeEffect("weakness");
          } catch {}
        } else if (data.sense >= 7) {
          player.addEffect("speed", 45, { amplifier: hasCloth ? 1 : 1, showParticles: false });
          player.addEffect("strength", 45, { amplifier: hasCloth ? 1 : 0, showParticles: false });
          if (hasCloth) {
            player.addEffect("resistance", 45, { amplifier: 0, showParticles: false });
            player.addEffect("jump_boost", 45, { amplifier: 0, showParticles: false });
          }
        } else if (data.sense >= 6) {
          player.addEffect("speed", 45, { amplifier: 0, showParticles: false });
          if (hasCloth) {
            player.addEffect("strength", 45, { amplifier: 0, showParticles: false });
            player.addEffect("haste", 45, { amplifier: 0, showParticles: false });
          }
        }

        // Constellation Passives
        if (hasCloth) {
          const cid = eqInfo.baseId;
          if (cid === "fenix") player.addEffect("fire_resistance", 45, { amplifier: 0, showParticles: false });
          if (cid === "sagitario") player.addEffect("slow_falling", 45, { amplifier: 0, showParticles: false });
          if (cid === "andromeda") player.addEffect("regeneration", 45, { amplifier: 0, showParticles: false });
          if (cid === "leao") player.addEffect("haste", 45, { amplifier: 1, showParticles: false });
          if (cid === "touro") player.addEffect("health_boost", 60, { amplifier: 1, showParticles: false });
          if (cid === "pegaso") {
            const hp = player.getComponent("minecraft:health");
            if (hp && hp.currentValue <= hp.effectiveMax * 0.35) {
              player.addEffect("strength", 45, { amplifier: 2, showParticles: false });
              player.addEffect("speed", 45, { amplifier: 2, showParticles: false });
            }
          }
          if (cid === "peixes") {
            try { player.removeEffect("poison"); } catch {}
          }
        }

        // 8. ActionBar HUD
        const techList = hasCloth ? CONSTELLATIONS[eqInfo.baseId].techniques : UNARMED_TECHNIQUES;
        const idx = (data.selectedTech || 0) % techList.length;
        const sel = techList[idx];
        const clothLabel = hasCloth
          ? `${eqInfo.isDivine ? "§e§l★ " : CONSTELLATIONS[eqInfo.baseId].color}${CONSTELLATIONS[eqInfo.baseId].name}${eqInfo.isDivine ? " DIVINA" : ""}`
          : "§7Sem Armadura";
        const senseTag = data.sense === 8 ? "§e8º" : (data.sense === 7 ? "§67º" : "§b6º");
        player.onScreenDisplay.setActionBar(
          `${senseTag} Sentido §8| §bCosmo: §f${Math.floor(data.cosmo)}/${data.cosmoMax} §8| ${clothLabel} §8| §e[${sel.name} §7(${sel.cost})§e]`
        );
      }

      savePlayerData(player, data);
    }
  }
}

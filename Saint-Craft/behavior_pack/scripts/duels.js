// Saint Craft v0.1.0 - 12 Houses Boss Fights, Direct Duels, Protector Succession & Offline Defense
import { world, system, ItemStack } from "@minecraft/server";
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { GOLD_IDS, CONSTELLATIONS, getHouseCenter } from "./config.js";
import {
  getArmorRegistry, setArmorOwner, releaseArmorToPool,
  getPlayerData, getPlayerDataById, savePlayerData, queueOfflineRevoke, getSanctuaryState,
} from "./storage.js";
import { stripClothFromPlayer, giveItemSafe } from "./cosmo.js";
import { ensureGoldSaintSpawned } from "./sanctuary.js";
import { executeTechnique } from "./techniques.js";

// Active duels map: playerId -> { houseNum, clothId, opponentType: "npc"|"player", opponentId, prevOwnerId, isProtector }
export const activeDuels = new Map();

function getEntranceLoc() {
  const st = getSanctuaryState();
  return { x: 0.5, y: (st.baseY || 70) + 1, z: 5.5 };
}

function findOnlinePlayerById(id) {
  for (const p of world.getAllPlayers()) {
    if (p.id === id) return p;
  }
  return null;
}

export async function openGuardMenu(player) {
  const reg = getArmorRegistry();
  const form = new ActionFormData()
    .title("§6§lGuarda do Santuário — 12 Casas")
    .body("§7Escolha uma Casa do Zodíaco para §eDesafiar em Duelo Direto§7.\n§8• Duelo Direto: nocaute (sem morte).\n§8• Invasão a pé: morte convencional.\n§8• Se o Protetor recusar, perde a armadura na hora para um NPC!");

  for (let i = 0; i < GOLD_IDS.length; i++) {
    const cid = GOLD_IDS[i];
    const c = CONSTELLATIONS[cid];
    const entry = reg[cid];
    let status = `§6NPC: ${c.guardian}`;
    if (entry && entry.state === "player" && entry.ownerId) {
      const online = findOnlinePlayerById(entry.ownerId);
      status = online ? `§aProtetor: ${entry.ownerName} (Online)` : `§cProtetor: ${entry.ownerName} (Offline)`;
    }
    form.button(`§e${i + 1}ª Casa: ${c.name}\n${status}`);
  }

  const res = await form.show(player);
  if (res.canceled || res.selection === undefined) return;

  const houseNum = res.selection + 1;
  const clothId = GOLD_IDS[res.selection];
  initiateHouseDuel(player, houseNum, clothId);
}

async function initiateHouseDuel(challenger, houseNum, clothId) {
  if (activeDuels.has(challenger.id)) {
    challenger.sendMessage("§c[Duelo] Você já está em um duelo ativo!");
    return;
  }

  const reg = getArmorRegistry();
  const entry = reg[clothId];
  const c = CONSTELLATIONS[clothId];
  const st = getSanctuaryState();
  const center = getHouseCenter(houseNum, st.baseY || 70);

  // Already owner
  if (entry && entry.state === "player" && entry.ownerId === challenger.id) {
    challenger.sendMessage(`§6[12 Casas] Você já é o Protetor da ${houseNum}ª Casa (${c.name})!`);
    return;
  }

  // Case 1: House defended by NPC
  if (!entry || entry.state !== "player" || !entry.ownerId) {
    startNpcDuel(challenger, houseNum, clothId, null, 0);
    return;
  }

  // Case 2: House defended by a Player
  const protectorId = entry.ownerId;
  const protectorName = entry.ownerName || "Cavaleiro";
  const protectorOnline = findOnlinePlayerById(protectorId);

  if (!protectorOnline) {
    // Offline protector: summon scaled NPC matching protector's Cosmo!
    const protData = getPlayerDataById(protectorId);
    const scaledCosmo = protData?.cosmoMax || 1000;
    challenger.sendMessage(`§e[Duelo] §f${protectorName} §eestá offline! Um Guardião NPC com o mesmo poder (${scaledCosmo} Cosmo) defenderá a Casa de ${c.name}.`);
    startNpcDuel(challenger, houseNum, clothId, protectorId, scaledCosmo);
    return;
  }

  // Online protector: send 30-second duel prompt!
  challenger.sendMessage(`§e[Duelo] Desafio enviado para §f${protectorName}§e pela Casa de ${c.name}! Aguardando resposta (30s)...`);
  protectorOnline.sendMessage(`§c§l⚔ DESAFIO NA ${houseNum}ª CASA (${c.name.toUpperCase()})! §f${challenger.name} §edesafiou você! Recusar fará você perder a Armadura de Ouro imediatamente!`);

  let responded = false;
  const timeoutHandle = system.runTimeout(() => {
    if (responded) return;
    responded = true;
    handleProtectorRefusal(challenger, protectorOnline, houseNum, clothId, "tempo esgotado (30s)");
  }, 600); // 30s

  const prompt = new MessageFormData()
    .title(`§c§lDesafio na ${houseNum}ª Casa (${c.name})`)
    .body(`§f${challenger.name} §edesafiou você pela posse da §6Armadura de Ouro de ${c.name}§e!\n\n§cAtenção: Se você RECUSAR, perderá a Armadura de Ouro no ato e um NPC assumirá o duelo!`)
    .button1("§a§lACEITAR DUELO")
    .button2("§c§lRECUSAR (Perder Armadura)");

  try {
    const ans = await prompt.show(protectorOnline);
    if (responded) return;
    responded = true;
    system.clearRun(timeoutHandle);

    // button1 = index 0 (Accept)
    if (!ans.canceled && ans.selection === 0) {
      startPvpDuel(challenger, protectorOnline, houseNum, clothId, center);
    } else {
      handleProtectorRefusal(challenger, protectorOnline, houseNum, clothId, "recusou o desafio");
    }
  } catch {
    if (!responded) {
      responded = true;
      system.clearRun(timeoutHandle);
      handleProtectorRefusal(challenger, protectorOnline, houseNum, clothId, "não respondeu");
    }
  }
}

function handleProtectorRefusal(challenger, protector, houseNum, clothId, reason) {
  const c = CONSTELLATIONS[clothId];
  stripClothFromPlayer(protector, clothId);
  releaseArmorToPool(clothId);
  world.sendMessage(`§c§l✦ ${protector.name} ${reason} e PERDEU a Armadura de Ouro de ${c.name}! ${c.guardian} assumiu a defesa da ${houseNum}ª Casa!`);
  startNpcDuel(challenger, houseNum, clothId, null, 0);
}

function startNpcDuel(challenger, houseNum, clothId, offlineOwnerId, scaledCosmo) {
  const st = getSanctuaryState();
  const center = getHouseCenter(houseNum, st.baseY || 70);
  const c = CONSTELLATIONS[clothId];

  challenger.teleport({ x: center.x + 0.5, y: center.y + 1, z: center.z + 4.5 });
  ensureGoldSaintSpawned(clothId, houseNum, scaledCosmo);

  activeDuels.set(challenger.id, {
    houseNum,
    clothId,
    opponentType: "npc",
    opponentId: null,
    prevOwnerId: offlineOwnerId,
    isProtector: false,
  });

  challenger.sendMessage(`§6§l⚔ DUELO INICIADO! §eDerrote o guardião da ${houseNum}ª Casa (${c.name}) para conquistar sua Armadura de Ouro!`);
}

function startPvpDuel(challenger, protector, houseNum, clothId, center) {
  const c = CONSTELLATIONS[clothId];
  challenger.teleport({ x: center.x + 0.5, y: center.y + 1, z: center.z + 5.0 });
  protector.teleport({ x: center.x + 0.5, y: center.y + 1, z: center.z - 5.0 });

  activeDuels.set(challenger.id, {
    houseNum, clothId, opponentType: "player", opponentId: protector.id, prevOwnerId: protector.id, isProtector: false,
  });
  activeDuels.set(protector.id, {
    houseNum, clothId, opponentType: "player", opponentId: challenger.id, prevOwnerId: protector.id, isProtector: true,
  });

  world.sendMessage(`§6§l⚔ DUELO NA ${houseNum}ª CASA (${c.name.toUpperCase()})! §f${challenger.name} §7vs §6${protector.name}§e!`);
}

// Handle Knockout (no death) in Direct Duels!
export function handleDuelHurt(ev) {
  const victim = ev.hurtEntity;
  if (!victim || victim.typeId !== "minecraft:player") return;
  const duel = activeDuels.get(victim.id);
  if (!duel) return;

  const hp = victim.getComponent("minecraft:health");
  if (!hp || hp.currentValue > 2) return;

  // Knockout! Prevent death, heal, teleport out!
  hp.setCurrentValue(hp.effectiveMax);
  victim.teleport(getEntranceLoc());
  activeDuels.delete(victim.id);

  const c = CONSTELLATIONS[duel.clothId];

  if (duel.opponentType === "npc") {
    victim.sendMessage(`§c§l[Nocaute] §cVocê foi incapacitado na ${duel.houseNum}ª Casa (${c.name}) e retornou à entrada do Santuário.`);
    return;
  }

  // PvP Duel resolution
  const opponent = findOnlinePlayerById(duel.opponentId);
  if (opponent) {
    activeDuels.delete(opponent.id);
    const ohp = opponent.getComponent("minecraft:health");
    if (ohp) ohp.setCurrentValue(ohp.effectiveMax);
    opponent.teleport(getEntranceLoc());
  }

  if (duel.isProtector && opponent) {
    // Protector lost PvP duel -> Challenger wins Gold Cloth!
    stripClothFromPlayer(victim, duel.clothId);
    setArmorOwner(duel.clothId, opponent.id, opponent.name);
    giveItemSafe(opponent, new ItemStack(`saintcraft:pandora_${duel.clothId}`, 1));
    world.sendMessage(`§6§l✦ ${opponent.name} VENCEU ${victim.name} e se tornou o novo Cavaleiro de Ouro de ${c.name}! ✦`);
  } else if (!duel.isProtector && opponent) {
    world.sendMessage(`§6§l✦ ${opponent.name} DEFENDEU com honra a ${duel.houseNum}ª Casa (${c.name}) contra ${victim.name}! ✦`);
  }
}

// Handle Gold Saint NPC Boss Death (both Direct Duel & Invasion!)
export function handleGoldBossDie(ev) {
  const dead = ev.deadEntity;
  if (!dead || !dead.typeId.startsWith("saintcraft:boss_")) return;
  const clothId = dead.typeId.slice("saintcraft:boss_".length);
  const c = CONSTELLATIONS[clothId];
  if (!c) return;

  const killer = ev.damageSource?.damagingEntity;
  if (!killer || killer.typeId !== "minecraft:player") return;

  const houseNum = c.house;
  const reg = getArmorRegistry();
  const entry = reg[clothId];
  const duel = activeDuels.get(killer.id);

  // Update Invasion progression
  const pData = getPlayerData(killer);
  if (houseNum > (pData.highestHouseCleared || 0)) {
    pData.highestHouseCleared = houseNum;
    savePlayerData(killer, pData);
  }

  // If this was an offline-protector defense, revoke offline protector's armor!
  if (duel && duel.prevOwnerId && duel.prevOwnerId !== killer.id) {
    queueOfflineRevoke(duel.prevOwnerId, clothId);
  }

  // Award unique Gold Cloth if available or won in duel!
  const canClaim = !entry || entry.state !== "player" || (duel && duel.prevOwnerId);
  if (canClaim) {
    setArmorOwner(clothId, killer.id, killer.name);
    giveItemSafe(killer, new ItemStack(`saintcraft:pandora_${clothId}`, 1));
    world.sendMessage(`§6§l✦ ${killer.name} DERROTOU O GUARDIÃO DA ${houseNum}ª CASA E CONQUISTOU A ARMADURA DE OURO DE ${c.name.toUpperCase()}! ✦`);
    killer.onScreenDisplay.setTitle(`§6§lCASA DE ${c.name.toUpperCase()} CONQUISTADA!`, {
      subtitle: "§eVocê agora é o Protetor desta Casa! Caixa de Pandora entregue.",
      fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20,
    });
  } else {
    killer.sendMessage(`§6[12 Casas] §eVocê venceu a ${houseNum}ª Casa (${c.name})! Caminho liberado para a próxima Casa.`);
  }

  if (duel) {
    activeDuels.delete(killer.id);
    killer.teleport(getEntranceLoc());
  }
}

// Boss Fight AI: Gold Saints cast their constellation techniques every 5 seconds when fighting!
export function tickBossAI() {
  const st = getSanctuaryState();
  if (!st.built) return;
  const overworld = world.getDimension("overworld");

  for (const cid of GOLD_IDS) {
    const c = CONSTELLATIONS[cid];
    const center = getHouseCenter(c.house, st.baseY || 70);
    try {
      const bosses = overworld.getEntities({
        type: `saintcraft:boss_${cid}`,
        location: center,
        maxDistance: 20,
      });
      for (const boss of bosses) {
        const players = overworld.getPlayers({ location: boss.location, maxDistance: 13 });
        if (players.length === 0) continue;
        // Pick one of the boss's 3 iconic techniques
        const tech = c.techniques[Math.floor(Math.random() * c.techniques.length)];
        const scaledCosmo = boss.getDynamicProperty("sc_scaled_cosmo") || 0;
        const mult = scaledCosmo >= 3000 ? 0.65 : (scaledCosmo >= 1500 ? 0.5 : 0.35);
        executeTechnique(boss, tech, mult, c.name);
      }
    } catch {}
  }
}

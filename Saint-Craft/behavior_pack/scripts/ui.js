// Saint Craft v0.1.0 - Knight Menu UI & Admin Scepter Panel
import { world, ItemStack, GameMode } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import {
  CONSTELLATIONS, KNIGHT_BUFFS, UNARMED_TECHNIQUES,
  ALL_BASE_CLOTHS, SENSE_THRESHOLDS,
} from "./config.js";
import {
  getPlayerData, savePlayerData, getArmorRegistry, releaseArmorToPool,
} from "./storage.js";
import {
  getEquippedClothInfo, activateDivineCloth, hasIkhorItem, giveItemSafe,
} from "./cosmo.js";
import { startSanctuaryBuild, spawnSanctuaryNPCs } from "./sanctuary.js";

export async function openKnightMenu(player) {
  const data = getPlayerData(player);
  const eqInfo = getEquippedClothInfo(player);
  const senseTxt = data.sense === 8 ? "§e8º Sentido (Arayashiki)" : (data.sense === 7 ? "§67º Sentido" : (data.sense === 6 ? "§b6º Sentido" : "§7Desperto (0)"));
  const clothTxt = eqInfo.complete
    ? `${eqInfo.isDivine ? "§e§l" : CONSTELLATIONS[eqInfo.baseId].color}${CONSTELLATIONS[eqInfo.baseId].name}${eqInfo.isDivine ? " (DIVINA)" : ""}`
    : "§7Nenhuma";
  const ikhorTxt = hasIkhorItem(player) ? "§dSim [Ikhor detectado]" : "§8Não";

  const body = [
    `§bSentido Atual: ${senseTxt}`,
    `§bCosmo: §f${Math.floor(data.cosmo)} / ${data.cosmoMax}`,
    `§bAbates Hostis: §f${data.kills}`,
    `§bArmadura: ${clothTxt}`,
    `§bIkhor no Inventário: ${ikhorTxt}`,
    `§bCasas Vencidas: §6${data.highestHouseCleared || 0}/12`,
    `§8(6º: 100 | 7º: 1.000 | 8º: 3.000)`,
  ].join("\n");

  const form = new ActionFormData()
    .title("§6§lMenu do Cavaleiro — Saint Craft")
    .body(body)
    .button("§eTrocar Técnica Ativa")
    .button("§bAtivar Buffs de Cavaleiro (Cosmo)")
    .button(data.divineActive ? "§cDesativar Armadura Divina" : "§e§lDespertar Armadura Divina §7(8º + Ikhor)")
    .button("§6Ver Donos das 17 Armaduras");

  const res = await form.show(player);
  if (res.canceled) return;

  if (res.selection === 0) {
    openTechniquePicker(player);
  } else if (res.selection === 1) {
    openBuffsMenu(player);
  } else if (res.selection === 2) {
    activateDivineCloth(player);
  } else if (res.selection === 3) {
    openArmorRegistryView(player);
  }
}

async function openTechniquePicker(player) {
  const data = getPlayerData(player);
  const eqInfo = getEquippedClothInfo(player);
  const list = eqInfo.complete ? CONSTELLATIONS[eqInfo.baseId].techniques : UNARMED_TECHNIQUES;

  const form = new ActionFormData()
    .title("§e§lEscolher Técnica")
    .body("§7Selecione a técnica para disparar com o §bFoco de Cosmo§7:");

  for (const t of list) {
    const locked = data.sense < t.senseReq ? ` §c[Req. ${t.senseReq}º]` : "";
    form.button(`§e${t.name}${locked}\n§7Custo: §b${t.cost} §8| §7CD: §f${t.cooldown}s`);
  }

  const res = await form.show(player);
  if (res.canceled || res.selection === undefined) return;
  data.selectedTech = res.selection;
  savePlayerData(player, data);
  player.sendMessage(`§e[Técnica] Selecionada: §f${list[res.selection].name}`);
}

async function openBuffsMenu(player) {
  const data = getPlayerData(player);
  const form = new ActionFormData()
    .title("§b§lBuffs de Cavaleiro")
    .body(`§7Cosmo atual: §f${Math.floor(data.cosmo)}/${data.cosmoMax}\n§7Gaste Cosmo para ativar buffs temporários:`);

  for (const b of KNIGHT_BUFFS) {
    const lock = data.sense < b.senseReq ? ` §c[${b.senseReq}º Sentido]` : "";
    form.button(`§b${b.name}${lock}\n§7Custo: §f${b.cost} Cosmo §8| §7Duração: §f${b.duration}s`);
  }

  const res = await form.show(player);
  if (res.canceled || res.selection === undefined) return;

  const buff = KNIGHT_BUFFS[res.selection];
  if (data.sense < buff.senseReq) {
    player.sendMessage(`§cRequer ${buff.senseReq}º Sentido!`);
    return;
  }
  if (data.cosmo < buff.cost) {
    player.sendMessage(`§cCosmo insuficiente! Necessário ${buff.cost}.`);
    return;
  }
  data.cosmo -= buff.cost;
  savePlayerData(player, data);

  const bonusAmp = data.sense >= 8 ? 2 : (data.sense >= 7 ? 1 : 0);
  player.addEffect(buff.effect, buff.duration * 20, { amplifier: buff.ampBase + bonusAmp, showParticles: true });
  player.dimension.playSound("beacon.power", player.location, { volume: 1.0, pitch: 1.3 });
  player.sendMessage(`§b✦ Buff §f${buff.name} §bativado por ${buff.duration}s!`);
}

async function openArmorRegistryView(player) {
  const reg = getArmorRegistry();
  const lines = ALL_BASE_CLOTHS.map((cid) => {
    const c = CONSTELLATIONS[cid];
    const e = reg[cid];
    const owner = e && e.state === "player" && e.ownerName
      ? `§a${e.ownerName}`
      : (c.tier === "gold" ? `§6NPC (${c.guardian})` : "§7Disponível (Roleta)");
    return `${c.color}${c.name}§8: ${owner}`;
  });

  const form = new ActionFormData()
    .title("§6§lRegistro Único das 17 Armaduras")
    .body(lines.join("\n"))
    .button("§7Fechar");
  await form.show(player);
}

// Admin Panel (Cetro do Grande Mestre or /scriptevent saintcraft:admin)
export async function openAdminMenu(player) {
  const form = new ActionFormData()
    .title("§c§lPainel do Grande Mestre (Admin)")
    .body("§7Ferramentas administrativas do §6Saint Craft v0.1.0§7:")
    .button("§6Construir / Reconstruir Santuário (0, 0)")
    .button("§eRespawnar NPCs das 12 Casas")
    .button("§bAjustar meu Cosmo (6º / 7º / 8º Sentido)")
    .button("§dReceber Adaga Dourada + Pulseira de Flores")
    .button("§cResetar Dono de uma Armadura");

  const res = await form.show(player);
  if (res.canceled) return;

  if (res.selection === 0) {
    startSanctuaryBuild(true);
  } else if (res.selection === 1) {
    spawnSanctuaryNPCs();
    player.sendMessage("§e[Admin] NPCs do Santuário verificados/invocados!");
  } else if (res.selection === 2) {
    const sub = new ActionFormData()
      .title("§bAjustar Cosmo")
      .button("6º Sentido (100 Cosmo)")
      .button("7º Sentido (1.000 Cosmo)")
      .button("8º Sentido (3.000 Cosmo)")
      .button("Cosmo Máximo (5.000 Cosmo)");
    const sr = await sub.show(player);
    if (sr.canceled) return;
    const vals = [100, 1000, 3000, 5000];
    const senses = [6, 7, 8, 8];
    const data = getPlayerData(player);
    data.cosmoUnlocked = true;
    data.kills = Math.max(data.kills, 30);
    data.cosmoMax = vals[sr.selection];
    data.cosmo = vals[sr.selection];
    data.sense = senses[sr.selection];
    savePlayerData(player, data);
    giveItemSafe(player, new ItemStack("saintcraft:foco_cosmo", 1));
    player.sendMessage(`§b[Admin] Cosmo ajustado para §f${vals[sr.selection]} §7(${senses[sr.selection]}º Sentido)!`);
  } else if (res.selection === 3) {
    giveItemSafe(player, new ItemStack("saintcraft:adaga_dourada", 1));
    giveItemSafe(player, new ItemStack("saintcraft:pulseira_flores", 1));
    player.sendMessage("§d[Admin] Itens com Ikhor entregues!");
  } else if (res.selection === 4) {
    const sub = new ActionFormData().title("§cResetar Armadura");
    for (const cid of ALL_BASE_CLOTHS) {
      sub.button(`${CONSTELLATIONS[cid].color}${CONSTELLATIONS[cid].name}`);
    }
    const sr = await sub.show(player);
    if (sr.canceled) return;
    const cid = ALL_BASE_CLOTHS[sr.selection];
    releaseArmorToPool(cid);
    spawnSanctuaryNPCs();
    player.sendMessage(`§c[Admin] Posse de §f${CONSTELLATIONS[cid].name} §cresetada para o destino/NPC!`);
  }
}

import { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";
import { world, system } from "@minecraft/server";
import { CONFIG, RINGS } from "./config.js";
import {
  getRelationship,
  setRelationship,
  getSeparationPenalty,
  setSeparationPenalty,
  hasRedemptionBuff,
  getCoupleTotems,
  getCoupleChildren,
  getCoupleBed,
  getCoupleStats,
  incrementCoupleStat,
} from "./storage.js";
import { openCoupleVault, closeCoupleVault, isVaultOpenForCouple } from "./vault.js";
import { adminAdvanceChildGrowth, adminAdjustChildLove } from "./child.js";

// Cooldown de invocação por jogador (playerId -> nextAllowedTick)
const summonCooldowns = new Map();

export async function showRingProposalForm(target, proposer, ringInfo, isUpgrade) {
  const form = new MessageFormData()
    .title(isUpgrade ? "§d💍 Troca / Evolução de Anel" : "§d💍 Pedido de Relacionamento")
    .body(
      (isUpgrade
        ? `§f${proposer.name} §7deseja trocar/evoluir seu anel para:\n\n`
        : `§f${proposer.name} §7está lhe oferecendo um anel:\n\n`) +
        `${ringInfo.color}§l${ringInfo.name}\n§r§7${ringInfo.description}\n\n` +
        `§eAtenção: §fAnéis aceitos não podem ser removidos manualmente (apenas com uma Carta de Separação).`
    )
    .button1("§2§l Aceitar Anel")
    .button2("§4§l Recusar");

  try {
    const res = await form.show(target);
    if (res.canceled) return false;
    return res.selection === 0;
  } catch {
    return false;
  }
}

export async function showSeparationConfirmForm(initiator, partnerName, isOffline = false) {
  const offlineNote = isOffline
    ? `\n§eNota: §f${partnerName} está offline. O vínculo será desfeito agora e a penalidade começará assim que ele(a) entrar no mundo.`
    : "";

  const form = new MessageFormData()
    .title("§4§l Carta de Separação")
    .body(
      `§fVocê tem certeza que deseja entregar a §cCarta de Separação §fpara §e${partnerName}§f?\n\n` +
        `§7• O vínculo e os anéis de ambos serão removidos.\n` +
        `§7• §c${partnerName} §7ficará com metade da vida e da fome por §e${CONFIG.SEPARATION_DAYS} dias §7(a menos que derrote §e${CONFIG.REDEMPTION_KILLS_REQUIRED} mobs hostis §7para conquistar o buff eterno).` +
        offlineNote
    )
    .button1("§4§l Confirmar Separação")
    .button2("§0§lCancelar");

  try {
    const res = await form.show(initiator);
    if (res.canceled) return false;
    return res.selection === 0;
  } catch {
    return false;
  }
}

function getCardinalDirection(dx, dz) {
  // No Minecraft: -Z = Norte, +Z = Sul, +X = Leste, -X = Oeste
  const angle = Math.atan2(dx, -dz) * (180 / Math.PI); // 0 = Norte, 90 = Leste, -90 = Oeste
  const norm = (angle + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return "Norte";
  if (norm < 67.5) return "Nordeste";
  if (norm < 112.5) return "Leste";
  if (norm < 157.5) return "Sudeste";
  if (norm < 202.5) return "Sul";
  if (norm < 247.5) return "Sudoeste";
  if (norm < 292.5) return "Oeste";
  return "Noroeste";
}

function formatDimensionName(dimId) {
  if (dimId === "minecraft:overworld") return "Mundo Superior";
  if (dimId === "minecraft:nether") return "Nether";
  if (dimId === "minecraft:the_end") return "The End";
  return dimId;
}

function getPartnerTrackerInfo(player, partner) {
  if (!partner || !partner.isValid()) {
    return { status: "§7Offline", locationLine: "§7Localização: §7Indisponível (offline)" };
  }
  if (partner.dimension.id !== player.dimension.id) {
    const dimName = formatDimensionName(partner.dimension.id);
    return {
      status: `§eEm outra dimensão (${dimName})`,
      locationLine: `§7Localização: §e${dimName}`,
    };
  }
  const dx = partner.location.x - player.location.x;
  const dy = partner.location.y - player.location.y;
  const dz = partner.location.z - player.location.z;
  const dist = Math.floor(Math.sqrt(dx * dx + dy * dy + dz * dz));
  const dir = dist < 3 ? "Ao seu lado" : getCardinalDirection(dx, dz);
  const px = Math.floor(partner.location.x);
  const py = Math.floor(partner.location.y);
  const pz = Math.floor(partner.location.z);
  return {
    status: `§aOnline (${dist} blocos)`,
    locationLine: `§7Direção: §b${dir} §7• Coords: §fX:${px} Y:${py} Z:${pz}`,
  };
}

export function findDummyEntity(dummyId) {
  for (const dName of ["overworld", "nether", "the_end"]) {
    try {
      const dim = world.getDimension(dName);
      const list = dim.getEntities({ type: "aneis:boneco_teste_ent" });
      for (const e of list) {
        if (e.id === dummyId) return e;
      }
      if (list.length > 0) return list[0];
    } catch {}
  }
  return null;
}

export async function showCoupleMenu(player) {
  const rel = getRelationship(player.id);
  const sep = getSeparationPenalty(player.id);
  const redeemed = hasRedemptionBuff(player.id);

  if (!rel) {
    let body = "§7Você não possui nenhum anel equipado no momento.\n\n";
    if (sep && sep.active) {
      const ticksLeft = Math.max(0, sep.expiresAtTick - system.currentTick);
      const daysLeft = Math.ceil(ticksLeft / CONFIG.TICKS_PER_DAY);
      body +=
        `§c💔 Coração Partido Ativo!\n` +
        `§7• Tempo restante: §e${daysLeft} dias no jogo\n` +
        `§7• Redenção: §e${sep.kills}/${CONFIG.REDEMPTION_KILLS_REQUIRED} §7mobs hostis derrotados\n\n`;
    }
    if (redeemed) {
      body += "§6✦ Buff Eterno de Superação: §aATIVO §7(+4 corações e Força I permanentes)\n\n";
    }
    body += "§7Para iniciar um vínculo, crie um Anel na bancada e interaja com outro jogador segurando o anel.";

    const infoForm = new ActionFormData()
      .title("§5§l Vínculo do Casal")
      .body(body)
      .button("§0§lFechar");
    try {
      await infoForm.show(player);
    } catch {}
    return;
  }

  const ring = RINGS[rel.ringType];
  const partner = rel.partnerIsDummy
    ? findDummyEntity(rel.partnerId)
    : world.getAllPlayers().find((p) => p.id === rel.partnerId);
  const tracker = getPartnerTrackerInfo(player, partner);
  const daysTogether = Math.floor(
    Math.max(0, system.currentTick - (rel.pairedAt || 0)) / CONFIG.TICKS_PER_DAY
  );
  const daysLabel = daysTogether === 1 ? "1 dia" : `${daysTogether} dias`;

  const totems = getCoupleTotems(rel.coupleId);
  const bed = getCoupleBed(rel.coupleId);
  const children = getCoupleChildren(rel.coupleId);
  const childrenNames =
    children.length > 0 ? children.map((c) => c.name).join(", ") : "Nenhum";

  let body =
    `§7Parceiro(a): §d§l${rel.partnerName} §r(${tracker.status})\n` +
    `${tracker.locationLine}\n` +
    `§7Juntos há: §e${daysLabel} no Minecraft\n` +
    `§7Anel Equipado: ${ring ? ring.color + ring.name : rel.ringType}\n` +
    `§7Efeito: §f${ring ? ring.description : ""}\n\n` +
    `§7Totens de Terreno: §e${totems.length}/${CONFIG.MAX_TOTEMS_PER_COUPLE} §7| Cama de Casal: ${bed ? "§aAtiva" : "§7Não colocada"}\n` +
    `§7Filhos (${children.length}/${CONFIG.MAX_CHILDREN_PER_COUPLE}): §d${childrenNames}\n`;

  if (redeemed) {
    body += `\n§6✦ Buff Eterno de Superação: §aATIVO\n`;
  }

  const actions = [];
  const form = new ActionFormData().title("§5§l Menu do Casal").body(body);

  if (ring && ring.vaultSlots > 0) {
    const open = isVaultOpenForCouple(rel.coupleId);
    form.button(
      open
        ? `§e📦 Reinvocar Inventário do Casal (${ring.vaultSlots} slots)`
        : `§d📦 Abrir Inventário do Casal (${ring.vaultSlots} slots)`
    );
    actions.push("open_vault");

    if (open) {
      form.button("§0§l Salvar e Fechar Inventário do Casal");
      actions.push("close_vault");
    }
  }

  if (ring && ring.canSummon) {
    form.button("§1§l Invocar Parceiro (Emergência < 50% vida)");
    actions.push("summon_partner");
  }

  form.button("§6§l Álbum de Memórias do Casal");
  actions.push("album");

  if (player.hasTag("aneis_admin")) {
    form.button("§6§l Painel Admin / Testes Rápidos");
    actions.push("admin");
  }

  form.button("§0§lFechar");
  actions.push("close");

  let res;
  try {
    res = await form.show(player);
  } catch {
    return;
  }
  if (res.canceled || res.selection === undefined) return;

  const chosen = actions[res.selection];
  if (chosen === "open_vault") {
    openCoupleVault(player, rel, ring.vaultSlots);
  } else if (chosen === "close_vault") {
    closeCoupleVault(rel.coupleId, player);
  } else if (chosen === "summon_partner") {
    trySummonPartner(player, rel);
  } else if (chosen === "album") {
    await showMemoryAlbum(player, rel, daysLabel, children);
  } else if (chosen === "admin") {
    await showAdminTestPanel(player, rel);
  }
}

async function showMemoryAlbum(player, rel, daysLabel, children) {
  const stats = getCoupleStats(rel.coupleId);
  const marriedDays = rel.marriedAt
    ? Math.floor(Math.max(0, system.currentTick - rel.marriedAt) / CONFIG.TICKS_PER_DAY)
    : 0;

  let childrenDetails = "Nenhum filho ainda.";
  if (children.length > 0) {
    childrenDetails = children
      .map((c) => `• §d${c.name} §7(${c.gender}, ${c.stage}, Amor: ${c.loveScore ?? 50}/100)`)
      .join("\n");
  }

  const body =
    `§d❤ História de ${player.name} & ${rel.partnerName}\n\n` +
    `§7• Tempo juntos: §e${daysLabel}\n` +
    `§7• Dias casados: §b${marriedDays} dias §7(Meta Eterno: ${CONFIG.ETERNAL_REQUIRED_DAYS}d)\n` +
    `§7• Último Aniversário: §6${stats.lastAnniversaryDay > 0 ? stats.lastAnniversaryDay + " dias" : "Nenhum"}\n` +
    `§7• Carinhos trocados: §d${stats.affections || 0}\n` +
    `§7• Mobs derrotados em dupla: §a${stats.mobsTogether || 0}\n` +
    `§7• Invocações de emergência: §b${stats.summons || 0}\n\n` +
    `§7Filhos:\n${childrenDetails}`;

  const form = new ActionFormData()
    .title("§6§l Álbum de Memórias")
    .body(body)
    .button("§0§lVoltar");

  try {
    await form.show(player);
  } catch {}
}

async function showAdminTestPanel(player, rel) {
  const form = new ActionFormData()
    .title("§6§l Painel Admin / Testes")
    .body(
      "§7Ferramentas rápidas para testar mecânicas de longo prazo.\n" +
        "§7(Visível apenas com a tag §faneis_admin§7)"
    )
    .button("§6§l⏩ Avançar +25 dias juntos (Aniversário)")
    .button("§1§l⏩ Avançar +100 dias casados (Anel Eterno)")
    .button("§2§l Avançar +30 dias crescimento dos filhos")
    .button("§5§l Filhos: +30 de Amor")
    .button("§4§l Filhos: -30 de Amor (Testar Revoltado)")
    .button("§0§lFechar");

  let res;
  try {
    res = await form.show(player);
  } catch {
    return;
  }
  if (res.canceled || res.selection === undefined) return;

  const partnerRel = getRelationship(rel.partnerId);

  if (res.selection === 0) {
    const shift = 25 * CONFIG.TICKS_PER_DAY;
    rel.pairedAt = (rel.pairedAt || system.currentTick) - shift;
    if (rel.marriedAt) rel.marriedAt -= shift;
    setRelationship(player.id, rel);
    if (partnerRel) {
      partnerRel.pairedAt = rel.pairedAt;
      partnerRel.marriedAt = rel.marriedAt;
      setRelationship(rel.partnerId, partnerRel);
    }
    player.sendMessage("§6[Admin] §aAvançados +25 dias no relacionamento!");
  } else if (res.selection === 1) {
    const shift = 100 * CONFIG.TICKS_PER_DAY;
    rel.pairedAt = (rel.pairedAt || system.currentTick) - shift;
    rel.marriedAt = (rel.marriedAt || system.currentTick) - shift;
    setRelationship(player.id, rel);
    if (partnerRel) {
      partnerRel.pairedAt = rel.pairedAt;
      partnerRel.marriedAt = rel.marriedAt;
      setRelationship(rel.partnerId, partnerRel);
    }
    player.sendMessage("§6[Admin] §aAvançados +100 dias de casamento! Anel Eterno liberado.");
  } else if (res.selection === 2) {
    const count = adminAdvanceChildGrowth(rel.coupleId, 30);
    player.sendMessage(`§6[Admin] §aAvançados +30 dias de crescimento em ${count} filho(s)!`);
  } else if (res.selection === 3) {
    const count = adminAdjustChildLove(rel.coupleId, 30);
    player.sendMessage(`§6[Admin] §d+30 de Amor aplicado em ${count} filho(s)!`);
  } else if (res.selection === 4) {
    const count = adminAdjustChildLove(rel.coupleId, -30);
    player.sendMessage(`§6[Admin] §c-30 de Amor aplicado em ${count} filho(s)!`);
  }
}

export function trySummonPartner(player, rel) {
  const ring = RINGS[rel.ringType];
  if (!ring || !ring.canSummon) {
    player.sendMessage("§c[Anéis] Apenas jogadores casados podem invocar o parceiro.");
    return;
  }

  const health = player.getComponent("minecraft:health");
  if (!health) return;

  const halfHealth = health.effectiveMax / 2;
  if (health.currentValue >= halfHealth) {
    player.sendMessage(
      `§e[Anéis] Você só pode invocar seu cônjuge quando estiver com menos da metade da vida! §7(Atual: ${Math.ceil(health.currentValue)}/${Math.ceil(health.effectiveMax)})`
    );
    return;
  }

  const now = system.currentTick;
  const nextAllowed = summonCooldowns.get(player.id) || 0;
  if (now < nextAllowed) {
    const secLeft = Math.ceil((nextAllowed - now) / 20);
    player.sendMessage(`§e[Anéis] Aguarde ${secLeft}s para invocar seu cônjuge novamente.`);
    return;
  }

  const partner = rel.partnerIsDummy
    ? findDummyEntity(rel.partnerId)
    : world.getAllPlayers().find((p) => p.id === rel.partnerId);
  if (!partner || !partner.isValid()) {
    player.sendMessage(`§c[Anéis] ${rel.partnerName} não está online no momento.`);
    return;
  }

  try {
    partner.teleport(player.location, {
      dimension: player.dimension,
      checkForBlocks: false,
    });
    summonCooldowns.set(player.id, now + CONFIG.SUMMON_COOLDOWN_TICKS);
    incrementCoupleStat(rel.coupleId, "summons", 1);

    try {
      player.playSound("mob.endermen.portal");
      if (!rel.partnerIsDummy) partner.playSound("mob.endermen.portal");
    } catch {}

    player.sendMessage(`§b[Anéis] ❤ Você invocou ${rel.partnerName} para te ajudar!`);
    if (!rel.partnerIsDummy) {
      partner.sendMessage(`§b[Anéis] ❤ ${player.name} está com pouca vida e invocou você!`);
    }
  } catch {
    player.sendMessage("§c[Anéis] Não foi possível teleportar seu cônjuge agora.");
  }
}

export async function showTestDummyMenu(player, dummyEntity, onSimulateReceiveSeparation, onRemoveDummy) {
  const form = new ActionFormData()
    .title("§6§l Parceiro de Testes")
    .body(
      "§7Use este boneco exclusivo do Criativo para testar todas as mecânicas solo:\n\n" +
        "§7• Clique segurando um §dAnel §7para vincular/evoluir\n" +
        "§7• Agache + clique (mão vazia) para testar §dCarinho\n" +
        "§7• Clique segurando §dBuquê §7ou §cCarta de Separação\n" +
        "§7• Aprovação automática ao nomear seu §dFilho\n"
    )
    .button("§4§l Simular Receber Carta de Separação (em MIM)")
    .button("§0§l Remover Boneco de Testes")
    .button("§0§lFechar");

  try {
    const res = await form.show(player);
    if (res.canceled || res.selection === undefined) return;
    if (res.selection === 0) {
      onSimulateReceiveSeparation();
    } else if (res.selection === 1) {
      onRemoveDummy();
    }
  } catch {}
}

export async function showLoveLetterForm(player, partnerName) {
  const form = new ModalFormData()
    .title("§5§l Carta de Amor")
    .textField(`Escreva uma mensagem para ${partnerName}:`, "Ex: Te amo! Vamos minerar juntos?", "");

  try {
    const res = await form.show(player);
    if (res.canceled || !res.formValues) return null;
    const msg = String(res.formValues[0] || "").trim();
    return msg.length > 0 ? msg.slice(0, 120) : null;
  } catch {
    return null;
  }
}

import { world, system, ItemStack, EquipmentSlot } from "@minecraft/server";
import { ActionFormData, MessageFormData, ModalFormData } from "@minecraft/server-ui";
import { CONFIG, ITEMS, RINGS, CHILD_GIFTS } from "./config.js";
import {
  getRelationship,
  getCoupleTotems,
  getCoupleBed,
  getCoupleChildBeds,
  getCoupleChildChest,
  getCoupleChildren,
  saveCoupleChildren,
  getAllChildren,
  serializeItem,
  deserializeItem,
} from "./storage.js";
import { getHomeLocationForCouple } from "./totem_bed.js";

const STAGE_LABELS = {
  baby: "Bebê",
  child: "Criança",
  youth: "Jovem Aventureiro",
};

const VOCATION_LABELS = {
  blacksmith: "⚒ Ferreiro",
  alchemist: "⚗ Alquimista",
  explorer: "🧭 Explorador",
};

const vocationCooldowns = new Map();
const depositCooldowns = new Map();

const MODE_LABELS = {
  follow: "Seguindo",
  stay: "Em Casa",
  helper: "Colheita / Ajudante",
  hunt: "Caçando",
  mine: "Minerando",
  guardian: "Guardião",
};

const BOY_SKINS = [
  { label: "Cabelo Castanho (Roupa Azul)", variant: 0 },
  { label: "Cabelo Escuro (Roupa Verde)", variant: 2 },
];

const GIRL_SKINS = [
  { label: "Cabelo Loiro (Roupa Rosa)", variant: 1 },
  { label: "Cabelo Ruivo (Roupa Roxa)", variant: 3 },
];

export const VALID_FOOD_ITEMS = new Set([
  "minecraft:apple",
  "minecraft:golden_apple",
  "minecraft:bread",
  "minecraft:cooked_beef",
  "minecraft:cooked_porkchop",
  "minecraft:cooked_chicken",
  "minecraft:cooked_mutton",
  "minecraft:cooked_rabbit",
  "minecraft:cooked_cod",
  "minecraft:cooked_salmon",
  "minecraft:baked_potato",
  "minecraft:carrot",
  "minecraft:golden_carrot",
  "minecraft:melon_slice",
  "minecraft:sweet_berries",
  "minecraft:cookie",
  "minecraft:pumpkin_pie",
  "minecraft:milk_bucket",
  ITEMS.TORTA_CASAL,
  ITEMS.BOMBOM_CACAU,
  ITEMS.JANTAR_ROMANTICO,
]);

// ===== IA de Eficiência de Armas e Armaduras =====

const WEAPON_SCORES = {
  "minecraft:wooden_sword": 10,
  "minecraft:golden_sword": 12,
  "minecraft:stone_sword": 15,
  "minecraft:iron_sword": 22,
  "minecraft:diamond_sword": 32,
  "minecraft:netherite_sword": 42,
  "minecraft:wooden_axe": 9,
  "minecraft:golden_axe": 11,
  "minecraft:stone_axe": 14,
  "minecraft:iron_axe": 20,
  "minecraft:diamond_axe": 30,
  "minecraft:netherite_axe": 39,
  "minecraft:trident": 34,
  [ITEMS.ESPADA_FILHO_PRODIGO]: 60,
};

const ARMOR_SCORES = {
  // Head
  "minecraft:leather_helmet": { slot: EquipmentSlot.Head, base: 10 },
  "minecraft:golden_helmet": { slot: EquipmentSlot.Head, base: 14 },
  "minecraft:chainmail_helmet": { slot: EquipmentSlot.Head, base: 16 },
  "minecraft:turtle_helmet": { slot: EquipmentSlot.Head, base: 18 },
  "minecraft:iron_helmet": { slot: EquipmentSlot.Head, base: 22 },
  "minecraft:diamond_helmet": { slot: EquipmentSlot.Head, base: 34 },
  "minecraft:netherite_helmet": { slot: EquipmentSlot.Head, base: 44 },
  // Chest
  "minecraft:leather_chestplate": { slot: EquipmentSlot.Chest, base: 12 },
  "minecraft:golden_chestplate": { slot: EquipmentSlot.Chest, base: 16 },
  "minecraft:chainmail_chestplate": { slot: EquipmentSlot.Chest, base: 18 },
  "minecraft:iron_chestplate": { slot: EquipmentSlot.Chest, base: 26 },
  "minecraft:diamond_chestplate": { slot: EquipmentSlot.Chest, base: 38 },
  "minecraft:netherite_chestplate": { slot: EquipmentSlot.Chest, base: 48 },
  // Legs
  "minecraft:leather_leggings": { slot: EquipmentSlot.Legs, base: 11 },
  "minecraft:golden_leggings": { slot: EquipmentSlot.Legs, base: 15 },
  "minecraft:chainmail_leggings": { slot: EquipmentSlot.Legs, base: 17 },
  "minecraft:iron_leggings": { slot: EquipmentSlot.Legs, base: 24 },
  "minecraft:diamond_leggings": { slot: EquipmentSlot.Legs, base: 36 },
  "minecraft:netherite_leggings": { slot: EquipmentSlot.Legs, base: 46 },
  // Feet
  "minecraft:leather_boots": { slot: EquipmentSlot.Feet, base: 10 },
  "minecraft:golden_boots": { slot: EquipmentSlot.Feet, base: 14 },
  "minecraft:chainmail_boots": { slot: EquipmentSlot.Feet, base: 16 },
  "minecraft:iron_boots": { slot: EquipmentSlot.Feet, base: 22 },
  "minecraft:diamond_boots": { slot: EquipmentSlot.Feet, base: 34 },
  "minecraft:netherite_boots": { slot: EquipmentSlot.Feet, base: 44 },
};

export function evaluateEquipment(item) {
  if (!item) return null;
  let slot = null;
  let base = 0;

  if (WEAPON_SCORES[item.typeId]) {
    slot = EquipmentSlot.Mainhand;
    base = WEAPON_SCORES[item.typeId];
  } else if (ARMOR_SCORES[item.typeId]) {
    slot = ARMOR_SCORES[item.typeId].slot;
    base = ARMOR_SCORES[item.typeId].base;
  } else {
    return null;
  }

  let enchBonus = 0;
  try {
    const ench = item.getComponent("minecraft:enchantable");
    if (ench) {
      for (const e of ench.getEnchantments()) {
        enchBonus += e.level * 4;
      }
    }
  } catch {}

  return { slot, score: base + enchBonus };
}

export function tryEquipItemOnChild(entity, child, newItem, giverPlayer = null) {
  if (!entity || !entity.isValid() || !newItem) return false;
  if (child.stage === "baby") {
    if (giverPlayer) {
      giverPlayer.sendMessage(`§e[Família] ${child.name} ainda é um Bebê e não pode equipar armas ou armaduras!`);
    }
    return false;
  }

  const evalNew = evaluateEquipment(newItem);
  if (!evalNew) return false;

  const equip = entity.getComponent("minecraft:equippable");
  if (!equip) return false;

  const currentItem = equip.getEquipment(evalNew.slot);
  const evalCur = evaluateEquipment(currentItem);
  const currentScore = evalCur ? evalCur.score : 0;

  if (evalNew.score > currentScore) {
    // Equipa o item mais eficiente e dropa o antigo (mais inútil)
    equip.setEquipment(evalNew.slot, newItem.clone());
    if (currentItem) {
      try {
        entity.dimension.spawnItem(currentItem, entity.location);
      } catch {}
    }
    if (giverPlayer) {
      adjustChildLove(child, 3, entity);
      updateChildRecord(child);
      const dropMsg = currentItem ? " Soltei o anterior no chão por ser mais fraco." : "";
      giverPlayer.sendMessage(`§d[${child.name}]: §aEquipei esse item mais eficiente!${dropMsg} §7(+3 Amor)`);
    }
    try {
      entity.dimension.spawnParticle("minecraft:heart_particle", {
        x: entity.location.x,
        y: entity.location.y + 1.1,
        z: entity.location.z,
      });
    } catch {}
    return true;
  } else {
    // O item dado é pior/igual -> dropa o mais inútil!
    try {
      entity.dimension.spawnItem(newItem.clone(), entity.location);
    } catch {}
    if (giverPlayer) {
      giverPlayer.sendMessage(
        `§d[${child.name}]: §7Já estou usando algo mais eficiente! Deixei esse item no chão.`
      );
    }
    return true;
  }
}

const fleePromptCooldowns = new Map();
const dialogueCooldowns = new Map();
const careCooldowns = new Map();
const giftToParentCooldowns = new Map();
const vandalismCooldowns = new Map();
const activityBondCooldowns = new Map();
const pendingFleePrompts = new Set();
const busyConfig = new Set();
const starveWarned = new Set();
const sleptTonight = new Set();

const REBELLIOUS_LINES = [
  "Não sou obrigado a te obedecer!",
  "Você nem cuidou de mim quando eu precisava!",
  "Me deixa em paz, eu faço o que eu quiser!",
  "Sai de perto de mim!",
  "Preferia ter crescido sozinho!",
];

const LOVE_GIFT_ITEMS = [
  { id: "minecraft:poppy", name: "uma flor" },
  { id: "minecraft:oxeye_daisy", name: "uma margarida" },
  { id: "minecraft:cooked_beef", name: "carne assada da caçada" },
  { id: "minecraft:cooked_chicken", name: "frango assado" },
  { id: "minecraft:apple", name: "uma maçã fresquinha" },
  { id: "minecraft:iron_ingot", name: "uma barra de ferro" },
  { id: "minecraft:gold_ingot", name: "uma barra de ouro" },
];

const HATE_GIFT_ITEMS = [
  { id: "minecraft:dirt", name: "terra" },
  { id: "minecraft:stick", name: "um graveto velho" },
  { id: "minecraft:rotten_flesh", name: "carne podre" },
  { id: "minecraft:cobblestone", name: "pedregulho inútil" },
];

const VANDALISM_BLOCKS = new Set([
  "minecraft:glass",
  "minecraft:glass_pane",
  "minecraft:torch",
  "minecraft:poppy",
  "minecraft:dandelion",
  "minecraft:flower_pot",
  "minecraft:dirt",
  "minecraft:grass_block",
]);

function randomRebelliousLine() {
  return REBELLIOUS_LINES[Math.floor(Math.random() * REBELLIOUS_LINES.length)];
}

export function getChildAffinity(child) {
  const love = typeof child.loveScore === "number" ? child.loveScore : CONFIG.CHILD_INITIAL_LOVE;
  if (love <= CONFIG.CHILD_LOVE_HATE_MAX) return "hate";
  if (love >= CONFIG.CHILD_LOVE_HIGH_MIN) return "love";
  return "neutral";
}

export function adjustChildLove(child, delta, entity = null) {
  const prevAffinity = getChildAffinity(child);
  const cur = typeof child.loveScore === "number" ? child.loveScore : CONFIG.CHILD_INITIAL_LOVE;
  child.loveScore = Math.max(0, Math.min(100, cur + delta));
  if (delta > 0) {
    child.lastCareTick = system.currentTick;
  }

  const newAffinity = getChildAffinity(child);

  // Personalidade dinâmica mesmo depois de Jovem!
  if (child.stage === "youth") {
    if (newAffinity === "hate") {
      child.personality = "rebellious";
      if (prevAffinity !== "hate") {
        child.mode = "stay";
        try {
          entity?.triggerEvent("aneis:enable_passive");
        } catch {}
        world.sendMessage(
          `§c⚡ §e${child.name} §cficou revoltado(a) com a falta de cuidado! Ele(a) não obedece mais os pais.`
        );
      }
    } else if (newAffinity === "love") {
      child.personality = "caring";
      if (prevAffinity !== "love") {
        world.sendMessage(
          `§d❤ §e${child.name} §aagora §dama profundamente seus pais§a! (Recebe buffs ao lado deles e traz presentes!)`
        );
      }
    } else {
      child.personality = "neutral";
      if (prevAffinity === "hate") {
        world.sendMessage(
          `§e✨ §f${child.name} §ese acalmou e voltou a ouvir seus pais!`
        );
      }
    }
    if (entity && entity.isValid()) {
      updateChildNameTag(entity, child);
    }
  }
}

function findChildEntity(childData) {
  const dims = ["overworld", "nether", "the_end"];
  for (const dName of dims) {
    try {
      const dim = world.getDimension(dName);
      const list = dim.getEntities({ type: "aneis:filho_casal" });
      for (const e of list) {
        if (e.id === childData.entityId || e.hasTag(`aneis_cid:${childData.id}`)) {
          return e;
        }
      }
    } catch {}
  }
  return null;
}

export function findChildDataByEntity(entity) {
  const tags = entity.getTags();
  const cidTag = tags.find((t) => t.startsWith("aneis_cid:"));
  const cid = cidTag ? cidTag.slice("aneis_cid:".length) : null;
  for (const c of getAllChildren()) {
    if (c.entityId === entity.id || (cid && c.id === cid)) {
      return c;
    }
  }
  return null;
}

export function findChildDataByCradle(cradleEntity) {
  const tags = cradleEntity.getTags();
  const cidTag = tags.find((t) => t.startsWith("aneis_cradle_cid:"));
  const cid = cidTag ? cidTag.slice("aneis_cradle_cid:".length) : null;
  if (!cid) return null;
  for (const c of getAllChildren()) {
    if (c.id === cid) return c;
  }
  return null;
}

export function isChildImmuneInCradle(entity) {
  const child = findChildDataByEntity(entity);
  return Boolean(child && child.stage === "baby" && child.inCradle);
}

function updateChildRecord(updated) {
  const list = getCoupleChildren(updated.coupleId);
  const idx = list.findIndex((c) => c.id === updated.id);
  if (idx !== -1) {
    list[idx] = updated;
    saveCoupleChildren(updated.coupleId, list);
  }
}

function updateChildNameTag(entity, child) {
  if (!child.configured) {
    try {
      entity.nameTag = `§e👶 Recém-nascido (${child.gender}) §7- Clique para nomear!`;
    } catch {}
    return;
  }
  const icon = child.stage === "baby" ? "👶" : child.stage === "child" ? "🧒" : "⚔";
  const stageShort = STAGE_LABELS[child.stage] || "Filho";
  let extra = "";
  if (child.stage === "baby" && child.inCradle) {
    extra = " §a[No Berço]";
  } else if (child.stage === "youth") {
    const aff = getChildAffinity(child);
    extra = aff === "hate" ? " §c[Revoltado]" : aff === "love" ? " §d[Amoroso]" : " §e[Jovem]";
  }
  try {
    entity.nameTag = `§d${icon} ${child.name} §7(${stageShort})${extra}`;
  } catch {}
}

function getCurrentDayIndex() {
  return Math.floor(system.currentTick / CONFIG.TICKS_PER_DAY);
}

function feedChild(entity, child, notifyPlayer = null) {
  const today = getCurrentDayIndex();
  if (child.lastFeedDay !== today) {
    child.lastFeedDay = today;
    child.feedsToday = 0;
  }

  const maxFeeds =
    child.stage === "baby" ? CONFIG.BABY_MAX_FEEDS_PER_DAY : CONFIG.CHILD_MAX_FEEDS_PER_DAY;

  if (child.feedsToday >= maxFeeds) {
    if (notifyPlayer) {
      notifyPlayer.sendMessage(
        `§e[${child.name}] Já se alimentou §f${maxFeeds}/${maxFeeds} §evezes hoje e está satisfeito(a)!`
      );
    }
    return false;
  }

  child.feedsToday += 1;
  child.lastFedTick = system.currentTick;
  starveWarned.delete(child.id);

  if (notifyPlayer) {
    adjustChildLove(child, 3, entity);
  }

  // Buff de crescimento de +0,5 dia para Bebê e Criança
  if (child.stage === "baby" || child.stage === "child") {
    child.growthTicks += Math.floor(CONFIG.CHILD_FEED_GROWTH_BONUS_DAYS * CONFIG.TICKS_PER_DAY);
    checkChildGrowth(entity, child);
  }

  try {
    const h = entity.getComponent("minecraft:health");
    if (h) h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + 6));
    entity.dimension.spawnParticle("minecraft:heart_particle", {
      x: entity.location.x,
      y: entity.location.y + 1.0,
      z: entity.location.z,
    });
  } catch {}

  updateChildRecord(child);
  if (notifyPlayer) {
    const bonusText =
      child.stage !== "youth" ? " §a(+0,5 dia de crescimento, +3 Amor!)" : " §a(+Vida, +3 Amor!)";
    notifyPlayer.sendMessage(
      `§d[${child.name}] §fAlimentado(a)! §7(${child.feedsToday}/${maxFeeds} hoje)${bonusText}`
    );
  }
  return true;
}

// ===== Nascimento no Berço da Família (Requisitos: Casado + Totem + Cama de Casal <= 20 blocos) =====

export function useFamilyCradle(player, block, consumeItemFn) {
  const rel = getRelationship(player.id);
  if (!rel) {
    player.sendMessage("§c[Família] Você precisa estar casado(a) para usar o Berço da Família!");
    return;
  }

  const ring = RINGS[rel.ringType];
  if (!ring || ring.tier < 3) {
    player.sendMessage("§c[Família] Apenas casais §bCasados §cou com §eEterno Compromisso §cpodem ter filhos!");
    return;
  }

  const totems = getCoupleTotems(rel.coupleId);
  if (totems.length === 0) {
    player.sendMessage(
      "§c[Família] O casal precisa ter pelo menos 1 §dTotem de Terreno §ccolocado antes de ter um filho!"
    );
    return;
  }

  const coupleBed = getCoupleBed(rel.coupleId);
  if (!coupleBed || coupleBed.dimensionId !== player.dimension.id) {
    player.sendMessage(
      "§c[Família] O casal precisa ter uma §dCama de Casal §ccolocada nesta dimensão!"
    );
    return;
  }

  const sx = block.location.x + 0.5;
  const sy = block.location.y + 1;
  const sz = block.location.z + 0.5;

  const dx = sx - coupleBed.center.x;
  const dy = sy - coupleBed.center.y;
  const dz = sz - coupleBed.center.z;
  const distFromBed = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (distFromBed > CONFIG.CRADLE_MAX_DISTANCE_FROM_BED) {
    player.sendMessage(
      `§c[Família] O Berço da Família só pode ser colocado a até §e${CONFIG.CRADLE_MAX_DISTANCE_FROM_BED} blocos §cda Cama de Casal! §7(Distância atual: ${Math.floor(distFromBed)}m)`
    );
    return;
  }

  const existing = getCoupleChildren(rel.coupleId);
  if (existing.length >= CONFIG.MAX_CHILDREN_PER_COUPLE) {
    player.sendMessage(
      `§c[Família] O casal já atingiu o limite de §e${CONFIG.MAX_CHILDREN_PER_COUPLE} filhos§c!`
    );
    return;
  }

  let cradleEnt;
  let babyEnt;
  try {
    cradleEnt = player.dimension.spawnEntity("aneis:berco_ent", { x: sx, y: sy, z: sz });
    babyEnt = player.dimension.spawnEntity("aneis:filho_casal", { x: sx, y: sy + 0.35, z: sz });
  } catch {
    try {
      cradleEnt?.remove();
      babyEnt?.remove();
    } catch {}
    player.sendMessage("§c[Família] Não foi possível colocar o Berço da Família aqui.");
    return;
  }

  if (!consumeItemFn()) {
    try {
      cradleEnt.remove();
      babyEnt.remove();
    } catch {}
    return;
  }

  const cid = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const gender = Math.random() < 0.5 ? "Menino" : "Menina";
  const defaultVariant = gender === "Menino" ? 0 : 1;

  cradleEnt.addTag(`aneis_cradle_cid:${cid}`);
  cradleEnt.nameTag = `§d🛏 Berço da Família`;

  babyEnt.addTag(`aneis_cid:${cid}`);
  babyEnt.addTag(`aneis_couple:${rel.coupleId}`);
  try {
    babyEnt.triggerEvent(`aneis:set_variant_${defaultVariant}`);
  } catch {}

  const now = system.currentTick;
  const childData = {
    id: cid,
    entityId: babyEnt.id,
    cradleEntityId: cradleEnt.id,
    cradlePos: { dimensionId: player.dimension.id, x: sx, y: sy, z: sz },
    coupleId: rel.coupleId,
    gender,
    name: `Bebê (${gender})`,
    variant: defaultVariant,
    configured: false,
    inCradle: true,
    stage: "baby",
    personality: "neutral",
    loveScore: CONFIG.CHILD_INITIAL_LOVE,
    lastCareTick: now,
    lastLoveDecayDay: getCurrentDayIndex(),
    bornAtTick: now,
    growthTicks: 0,
    lastFedTick: now,
    lastFeedDay: getCurrentDayIndex(),
    feedsToday: 0,
    mode: "stay",
    followParentId: player.id,
    despawnedForOffline: false,
  };

  updateChildNameTag(babyEnt, childData);
  existing.push(childData);
  saveCoupleChildren(rel.coupleId, existing);

  // Notificação de nascimento para ambos os pais!
  const partner = world.getAllPlayers().find((p) => p.id === rel.partnerId);
  for (const p of [player, partner]) {
    if (!p || !p.isValid()) continue;
    try {
      p.playSound("ui.toast.challenge_complete");
      p.onScreenDisplay.setTitle(`§d👶 Nasceu um${gender === "Menina" ? "a" : ""} ${gender}!`, {
        subtitle: "§fInteraja no Berço para escolher o nome e aparência!",
        fadeInDuration: 10,
        stayDuration: 80,
        fadeOutDuration: 20,
      });
    } catch {}
  }

  world.sendMessage(
    `§d👶 §f§l${player.name} §r§de §f§l${rel.partnerName} §r§dtiveram um${gender === "Menina" ? "a" : ""} §e§l${gender}§r§d! Interajam no Berço para escolher nome e aparência (com aprovação dos dois).`
  );
}

// ===== Primeira Interação: Escolha de Nome e Aparência com Aprovação do Cônjuge =====

async function configureNewborn(player, entity, child) {
  if (busyConfig.has(child.id)) {
    player.sendMessage("§e[Família] Já existe uma proposta de nome aguardando aprovação!");
    return;
  }

  const rel = getRelationship(player.id);
  if (!rel || rel.coupleId !== child.coupleId) return;

  const isDummyPartner = Boolean(rel.partnerIsDummy);
  const partner = isDummyPartner
    ? null
    : world.getAllPlayers().find((p) => p.id === rel.partnerId);

  if (!isDummyPartner && (!partner || !partner.isValid())) {
    player.sendMessage(
      `§e[Família] §f${rel.partnerName} §eprecisa estar online para aprovar o nome e a aparência do(a) ${child.gender}!`
    );
    return;
  }

  const skins = child.gender === "Menino" ? BOY_SKINS : GIRL_SKINS;
  const form = new ModalFormData()
    .title(`§5§l Registrar ${child.gender}`)
    .textField(
      `Gênero sorteado: ${child.gender}\nEscolha o nome:`,
      child.gender === "Menino" ? "Ex: Lucas, Miguel..." : "Ex: Sofia, Luna...",
      child.gender === "Menino" ? "Lucas" : "Sofia"
    )
    .dropdown(
      "Aparência:",
      skins.map((s) => s.label),
      0
    );

  busyConfig.add(child.id);
  try {
    const res = await form.show(player);
    if (res.canceled || !res.formValues) return;

    const rawName = String(res.formValues[0] || "").trim();
    const chosenName = rawName.length > 0 ? rawName.slice(0, 20) : child.gender;
    const skinChoice = skins[Number(res.formValues[1]) || 0] || skins[0];

    if (!isDummyPartner) {
      player.sendMessage(
        `§d[Família] §fAguardando §e${partner.name} §faprovar o nome §e${chosenName}§f...`
      );

      const approveForm = new MessageFormData()
        .title("§5§l Aprovar Nome do Filho")
        .body(
          `§f${player.name} §7sugeriu para o(a) nosso(a) §e${child.gender}§7:\n\n` +
            `§7• Nome: §d§l${chosenName}\n` +
            `§r§7• Aparência: §f${skinChoice.label}\n\n` +
            `§fVocê aprova esta escolha?`
        )
        .button1("§2§l Aprovar")
        .button2("§4§l Recusar");

      const appRes = await approveForm.show(partner);
      if (appRes.canceled || appRes.selection !== 0) {
        player.sendMessage(`§e[Família] ${partner.name} não aprovou a escolha. Tentem novamente!`);
        partner.sendMessage("§7[Família] Você recusou a sugestão de nome.");
        return;
      }
    } else {
      player.sendMessage(`§e[Testes] §aO Parceiro de Testes aprovou automaticamente o nome §f${chosenName}§a!`);
    }

    child.name = chosenName;
    child.variant = skinChoice.variant;
    child.configured = true;

    const babyEntity = entity && entity.isValid() ? entity : findChildEntity(child);
    if (babyEntity && babyEntity.isValid()) {
      try {
        babyEntity.triggerEvent(`aneis:set_variant_${child.variant}`);
        if (child.inCradle) {
          babyEntity.triggerEvent("aneis:enter_cradle");
        }
      } catch {}
      updateChildNameTag(babyEntity, child);
    }

    updateChildRecord(child);

    try {
      player.playSound("random.levelup");
      if (partner) partner.playSound("random.levelup");
    } catch {}

    world.sendMessage(
      `§d❤ §fO(a) filho(a) de §e${player.name} §fe §e${rel.partnerName} §ffoi registrado(a) como §d§l${child.name} §r§7(${child.gender})§f!`
    );
  } catch {
  } finally {
    busyConfig.delete(child.id);
  }
}

// ===== Interação com o Berço =====

export function handleCradleInteract(player, cradleEntity) {
  const child = findChildDataByCradle(cradleEntity);
  if (!child) {
    player.sendMessage("§7[Berço] Este berço está vazio.");
    return;
  }

  const rel = getRelationship(player.id);
  if (!rel || rel.coupleId !== child.coupleId) {
    player.sendMessage("§c[Berço] Apenas os pais podem interagir com este berço!");
    return;
  }

  const babyEntity = findChildEntity(child);
  if (!child.configured) {
    configureNewborn(player, babyEntity, child);
    return;
  }

  if (babyEntity && babyEntity.isValid()) {
    openChildMenu(player, babyEntity);
  } else {
    player.sendMessage(`§e[Berço] ${child.name} não está por perto no momento.`);
  }
}

// ===== Menu de Controle do Filho =====

export async function openChildMenu(player, entity, heldFoodItem = null, consumeFoodFn = null) {
  const child = findChildDataByEntity(entity);
  if (!child) return;

  const rel = getRelationship(player.id);
  if (!rel || rel.coupleId !== child.coupleId) {
    player.sendMessage(`§c[Família] Apenas os pais de ${child.name} podem interagir com ele(a)!`);
    return;
  }

  if (!child.configured) {
    await configureNewborn(player, entity, child);
    return;
  }

  // Se o pai/mãe clicou segurando comida -> alimenta direto!
  if (heldFoodItem && VALID_FOOD_ITEMS.has(heldFoodItem.typeId) && consumeFoodFn) {
    if (feedChild(entity, child, player)) {
      consumeFoodFn();
      try {
        player.playSound("random.eat");
      } catch {}
    }
    return;
  }

  const health = entity.getComponent("minecraft:health");
  const hpText = health
    ? `${Math.ceil(health.currentValue)}/${Math.ceil(health.effectiveMax)}`
    : "?";

  let growthLine = "§aFase máxima atingida!";
  if (child.stage === "baby") {
    const daysDone = (child.growthTicks / CONFIG.TICKS_PER_DAY).toFixed(1);
    growthLine = `§e${daysDone}/30 dias §7para Criança`;
  } else if (child.stage === "child") {
    const daysDone = (child.growthTicks / CONFIG.TICKS_PER_DAY).toFixed(1);
    growthLine = `§e${daysDone}/50 dias §7para Jovem`;
  }

  const today = getCurrentDayIndex();
  const feedsToday = child.lastFeedDay === today ? child.feedsToday : 0;
  const maxFeeds =
    child.stage === "baby" ? CONFIG.BABY_MAX_FEEDS_PER_DAY : CONFIG.CHILD_MAX_FEEDS_PER_DAY;

  let hungerLine = "";
  if (child.stage === "baby") {
    const ticksSinceFed = system.currentTick - (child.lastFedTick || child.bornAtTick);
    const daysLeft = Math.max(
      0,
      (CONFIG.BABY_STARVE_TICKS - ticksSinceFed) / CONFIG.TICKS_PER_DAY
    ).toFixed(1);
    hungerLine = `§7Fome (Bebê): §e${daysLeft}d §7antes de passar fome\n`;
  }

  const love = typeof child.loveScore === "number" ? child.loveScore : CONFIG.CHILD_INITIAL_LOVE;
  const affinity = getChildAffinity(child);
  const isRebellious = child.stage === "youth" && affinity === "hate";
  const persLabel =
    affinity === "hate"
      ? "§cOdeia / Revoltado (Recusa ordens)"
      : affinity === "love"
      ? "§dAma os Pais (Buffs + Presentes!)"
      : "§eNeutro (Faça atividades juntos!)";

  const vocLine = child.vocation
    ? `§7Vocação: §6${VOCATION_LABELS[child.vocation]}\n`
    : child.stage === "youth" && affinity === "love"
    ? "§7Vocação: §aDisponível para escolher!\n"
    : "";

  const body =
    `§7Nome: §d§l${child.name} §r§7(${child.gender})\n` +
    `§7Fase: §e${STAGE_LABELS[child.stage]}\n` +
    `§7Relação: ${persLabel}\n` +
    `§7Amor: §d❤ ${love}/100 §7(70+ Ama | 0-29 Odeia)\n` +
    vocLine +
    `§7Vida: §c❤ ${hpText}\n` +
    `§7Crescimento: ${growthLine}\n` +
    `§7Refeições hoje: §a${feedsToday}/${maxFeeds}\n` +
    hungerLine +
    `§7Tarefa Atual: §b${child.stage === "baby" && child.inCradle ? "No Berço (Imune)" : MODE_LABELS[child.mode]}\n`;

  const actions = [];
  const form = new ActionFormData().title(`§5§l ${child.name}`).body(body);

  if (child.stage === "youth" && affinity === "love" && !child.vocation) {
    form.button("§6§l⭐ Escolher Vocação Permanente!");
    actions.push("choose_vocation");
  }

  form.button("§5§l Fazer Carinho (+2 Amor)");
  actions.push("pet_care");

  if (child.stage === "baby") {
    form.button(
      child.inCradle
        ? "§e🚼 Tirar do Berço (Seguir-me)"
        : "§a🛏 Colocar no Berço (Local Seguro / Imune)"
    );
    actions.push("toggle_cradle");
  }

  if (child.stage !== "baby" || !child.inCradle) {
    form.button("§1§l Seguir-me");
    actions.push("follow");

    form.button("§6§l Ficar em Casa / Patrulhar");
    actions.push("stay");
  }

  if (child.stage === "child" || child.stage === "youth") {
    form.button("§2§l Tarefa: Colher / Ajudante (+Velocidade)");
    actions.push("helper");

    form.button("§9 Tarefa: Minerar (+Pressa II & Visão Noturna)");
    actions.push("mine");
  }

  if (child.stage === "youth") {
    form.button("§6§l Tarefa: Caçar (+Força somada!)");
    actions.push("hunt");

    form.button("§4§l Tarefa: Guardião (+Resistência & +Vida)");
    actions.push("guardian");
  }

  form.button("§5§l Enviar para Casa Agora");
  actions.push("send_home");

  form.button("§0§lFechar");
  actions.push("close");

  let res;
  try {
    res = await form.show(player);
  } catch {
    return;
  }
  if (res.canceled || res.selection === undefined || !entity.isValid()) return;

  const act = actions[res.selection];

  if (act === "choose_vocation") {
    const vForm = new ActionFormData()
      .title(`§6§l⭐ Vocação de ${child.name}`)
      .body(
        "§7Escolha a vocação permanente do seu filho(a):\n\n" +
          "§7• §6⚒ Ferreiro: §fConserta periodicamente o item na sua mão (+25 durabilidade).\n" +
          "§7• §5⚗ Alquimista: §fPrepara elixires (Resistência ao Fogo, Regeneração II, Velocidade II).\n" +
          "§7• §b🧭 Explorador: §fFareja Diamantes, Esmeraldas, Ouro e Detritos Ancestrais por perto!"
      )
      .button("§6§l Ferreiro")
      .button("§5§l Alquimista")
      .button("§1§l Explorador")
      .button("§0§lCancelar");
    try {
      const vRes = await vForm.show(player);
      if (vRes.canceled || vRes.selection === undefined || vRes.selection === 3) return;
      const map = ["blacksmith", "alchemist", "explorer"];
      child.vocation = map[vRes.selection];
      updateChildNameTag(entity, child);
      updateChildRecord(child);
      player.playSound("ui.toast.challenge_complete");
      world.sendMessage(
        `§6⭐ §e${child.name} §aescolheu a vocação de §6${VOCATION_LABELS[child.vocation]}§a!`
      );
    } catch {}
    return;
  }

  if (act === "pet_care") {
    const now = system.currentTick;
    const nextCare = careCooldowns.get(child.id) || 0;
    if (now < nextCare) {
      const sec = Math.ceil((nextCare - now) / 20);
      player.sendMessage(`§e[${child.name}] Aguarde ${sec}s para fazer carinho novamente.`);
      return;
    }
    careCooldowns.set(child.id, now + 120 * 20); // 2 minutos de cooldown
    adjustChildLove(child, 2, entity);
    updateChildRecord(child);
    try {
      entity.dimension.spawnParticle("minecraft:heart_particle", {
        x: entity.location.x,
        y: entity.location.y + 1.1,
        z: entity.location.z,
      });
      player.playSound("note.chime");
    } catch {}
    if (isRebellious) {
      player.sendMessage(
        `§c[${child.name}]: §7Hmph... tá bom. §d(Amor: ${child.loveScore}/100 — chegue a 30 para acalmar)`
      );
    } else {
      player.sendMessage(`§d[${child.name}]: §fObrigado pelo carinho, ${player.name}! ❤ §7(Amor: ${child.loveScore}/100)`);
    }
    return;
  }

  // Filho que odeia os pais NÃO aceita nenhum pedido!
  if (isRebellious && act !== "close") {
    player.sendMessage(`§c[${child.name}]: §7${randomRebelliousLine()}`);
    return;
  }

  if (act === "toggle_cradle") {
    child.inCradle = !child.inCradle;
    if (child.inCradle && child.cradlePos) {
      child.mode = "stay";
      try {
        entity.triggerEvent("aneis:enter_cradle");
        const dim = world.getDimension(child.cradlePos.dimensionId);
        entity.teleport(
          { x: child.cradlePos.x, y: child.cradlePos.y + 0.35, z: child.cradlePos.z },
          { dimension: dim, checkForBlocks: false }
        );
      } catch {}
      player.sendMessage(`§d[${child.name}] §aColocado(a) no Berço! Agora está seguro(a) e imune a danos.`);
    } else {
      child.mode = "follow";
      child.followParentId = player.id;
      try {
        entity.triggerEvent("aneis:leave_cradle");
      } catch {}
      player.sendMessage(`§d[${child.name}] §eRetirado(a) do Berço! Agora vai te seguir.`);
    }
    updateChildNameTag(entity, child);
    updateChildRecord(child);
  } else if (act === "follow") {
    child.inCradle = false;
    child.mode = "follow";
    child.followParentId = player.id;
    try {
      entity.triggerEvent("aneis:leave_cradle");
      entity.triggerEvent("aneis:enable_passive");
    } catch {}
    updateChildNameTag(entity, child);
    updateChildRecord(child);
    player.sendMessage(`§d[${child.name}] §bVou te seguir, ${player.name}!`);
  } else if (act === "stay") {
    child.mode = "stay";
    try {
      entity.triggerEvent("aneis:enable_passive");
    } catch {}
    updateChildRecord(child);
    player.sendMessage(`§d[${child.name}] §eTudo bem, vou ficar em casa!`);
  } else if (act === "helper") {
    child.mode = "helper";
    child.followParentId = player.id;
    try {
      entity.triggerEvent("aneis:enable_passive");
    } catch {}
    updateChildRecord(child);
    player.sendMessage(`§d[${child.name}] §aTarefa Colheita ativada! (+Velocidade & Regeneração perto de mim)`);
  } else if (act === "mine") {
    child.mode = "mine";
    child.followParentId = player.id;
    try {
      entity.triggerEvent("aneis:enable_passive");
    } catch {}
    updateChildRecord(child);
    player.sendMessage(`§d[${child.name}] §9Tarefa Mineração ativada! (+Pressa II & Visão Noturna perto de mim)`);
  } else if (act === "hunt") {
    child.mode = "hunt";
    child.followParentId = player.id;
    try {
      entity.triggerEvent("aneis:enable_hunter");
    } catch {}
    updateChildRecord(child);
    player.sendMessage(`§d[${child.name}] §6Tarefa Caçada ativada! (+1 nível de Força somado perto de mim!)`);
  } else if (act === "guardian") {
    child.mode = "guardian";
    child.followParentId = player.id;
    try {
      entity.triggerEvent("aneis:enable_guardian");
    } catch {}
    updateChildRecord(child);
    player.sendMessage(`§d[${child.name}] §cModo Guardião ativado! (+Resistência & +Vida somados perto de mim!)`);
  } else if (act === "send_home") {
    teleportChildHome(entity, child, player);
  }
}

function teleportChildHome(entity, child, notifyPlayer = null) {
  if (child.stage === "baby" && child.cradlePos) {
    try {
      entity.triggerEvent("aneis:enter_cradle");
      const dim = world.getDimension(child.cradlePos.dimensionId);
      entity.teleport(
        { x: child.cradlePos.x, y: child.cradlePos.y + 0.35, z: child.cradlePos.z },
        { dimension: dim, checkForBlocks: false }
      );
      child.inCradle = true;
      child.mode = "stay";
      updateChildNameTag(entity, child);
      updateChildRecord(child);
      if (notifyPlayer) {
        notifyPlayer.sendMessage(`§d[${child.name}] §aVoltou em segurança para o Berço!`);
      }
      return true;
    } catch {}
  }

  const home = getHomeLocationForCouple(child.coupleId, child.stage !== "baby");
  if (!home) {
    if (notifyPlayer) {
      notifyPlayer.sendMessage("§e[Família] Nenhuma Cama do Filho, Cama de Casal ou Totem encontrado!");
    }
    return false;
  }
  try {
    const dim = world.getDimension(home.dimensionId);
    entity.teleport(
      { x: home.location.x, y: home.location.y + 0.5, z: home.location.z },
      { dimension: dim, checkForBlocks: false }
    );
    child.mode = "stay";
    entity.triggerEvent("aneis:enable_passive");
    const h = entity.getComponent("minecraft:health");
    if (h) h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + 10));
    updateChildRecord(child);
    if (notifyPlayer) {
      notifyPlayer.sendMessage(`§d[${child.name}] §aChegou em segurança na ${home.label}!`);
    }
    return true;
  } catch {
    return false;
  }
}

// ===== Fuga sob Permissão (< 35% HP) =====

export function handleChildLowHealth(entity) {
  const child = findChildDataByEntity(entity);
  if (!child) return;

  const health = entity.getComponent("minecraft:health");
  if (!health || health.currentValue <= 0) return;

  const ratio = health.currentValue / health.effectiveMax;
  if (ratio > CONFIG.CHILD_FLEE_HEALTH_RATIO) return;

  const now = system.currentTick;
  const nextPrompt = fleePromptCooldowns.get(child.id) || 0;
  if (now < nextPrompt || pendingFleePrompts.has(child.id)) return;

  const parents = world.getAllPlayers().filter((p) => {
    const rel = getRelationship(p.id);
    return rel && rel.coupleId === child.coupleId && p.isValid();
  });
  if (parents.length === 0) return;

  const parent = parents[0];
  pendingFleePrompts.add(child.id);
  fleePromptCooldowns.set(child.id, now + 30 * 20);

  system.run(async () => {
    try {
      const form = new MessageFormData()
        .title(`§4§l ${child.name} está em perigo!`)
        .body(
          `§fSeu filho(a) §d${child.name} §festá muito ferido(a) (§c${Math.ceil(health.currentValue)}/${Math.ceil(health.effectiveMax)} HP§f) e pede permissão para §afugir para casa§f!\n\n` +
            `§7• Se você §aaceitar§7, ele(a) volta para casa (§a+10 Amor§7).\n` +
            `§7• Se você §crecusar ou ignorar§7, ele(a) continua tomando dano (§c-15 Amor§7) e pode morrer.`
        )
        .button1("§2§l Permitir Fugir para Casa")
        .button2("§4§l Ficar e Continuar");

      const res = await form.show(parent);
      if (!entity.isValid()) return;

      if (!res.canceled && res.selection === 0) {
        adjustChildLove(child, 10, entity);
        const ok = teleportChildHome(entity, child, parent);
        if (!ok) {
          entity.teleport(parent.location, { dimension: parent.dimension });
          child.mode = "stay";
          entity.triggerEvent("aneis:enable_passive");
          updateChildRecord(child);
          parent.sendMessage(`§d[${child.name}] §aFugiu para perto de você em segurança! (+10 Amor)`);
        }
      } else {
        adjustChildLove(child, -15, entity);
        updateChildRecord(child);
        parent.sendMessage(`§e[${child.name}] §cPermaneceu no local! (-15 Amor) Proteja-o(a)!`);
      }
    } catch {
    } finally {
      pendingFleePrompts.delete(child.id);
    }
  });
}

export function handleChildDeath(entity) {
  const child = findChildDataByEntity(entity);
  if (!child) return;
  const list = getCoupleChildren(child.coupleId).filter((c) => c.id !== child.id);
  saveCoupleChildren(child.coupleId, list);
  world.sendMessage(`§c💔 §f${child.name} §7partiu...`);
}

// ===== Crescimento (30d Bebê -> Criança, 50d Criança -> Jovem + Personalidade) =====

function checkChildGrowth(entity, child) {
  if (child.stage === "baby" && child.growthTicks >= CONFIG.CHILD_GROW_TO_CHILD_TICKS) {
    child.stage = "child";
    child.growthTicks = 0;
    child.inCradle = false;
    try {
      entity.triggerEvent("aneis:grow_child");
    } catch {}
    updateChildNameTag(entity, child);
    world.sendMessage(
      `§d✨ §e${child.name} §acresceu e agora é uma §bCriança§a! (20 HP, pega comida em baús, equipa armaduras/armas e Modo Ajudante desbloqueado!)`
    );
  } else if (child.stage === "child" && child.growthTicks >= CONFIG.CHILD_GROW_TO_YOUTH_TICKS) {
    child.stage = "youth";
    child.growthTicks = 0;
    const aff = getChildAffinity(child);
    if (aff === "hate") {
      child.personality = "rebellious";
      child.mode = "stay";
      try {
        entity.triggerEvent("aneis:enable_passive");
      } catch {}
    } else if (aff === "love") {
      child.personality = "caring";
    } else {
      child.personality = "neutral";
    }
    try {
      entity.triggerEvent("aneis:grow_youth");
    } catch {}
    updateChildNameTag(entity, child);
    if (aff === "love") {
      world.sendMessage(
        `§d✨ §e${child.name} §acresceu cercado(a) de amor e se tornou um(a) §dJovem Amoroso(a)§a! (32 HP, Buffs junto aos pais, Caçar, Minerar e Guardião!)`
      );
    } else if (aff === "hate") {
      world.sendMessage(
        `§c⚡ §e${child.name} §ccresceu odiando o descuido dos pais e se tornou um(a) §cJovem Revoltado(a)§c! Ele(a) foge, recusa ordens e pode quebrar a casa!`
      );
    } else {
      world.sendMessage(
        `§e✨ §f${child.name} §ecresceu e agora é um(a) §6Jovem Aventureiro(a)§e! (32 HP, Caçar, Minerar e Guardião desbloqueados! Continue cuidando para alcançar 70+ de Amor!)`
      );
    }
  }
}

// ===== Auto-Alimentação em Baús Próximos (Criança e Jovem) =====

function tryAutoEatFromNearbyChests(entity, child) {
  const today = getCurrentDayIndex();
  if (child.lastFeedDay !== today) {
    child.lastFeedDay = today;
    child.feedsToday = 0;
  }
  if (child.feedsToday >= CONFIG.CHILD_MAX_FEEDS_PER_DAY) return;

  if (system.currentTick - (child.lastFedTick || 0) < 2400) return;

  const cx = Math.floor(entity.location.x);
  const cy = Math.floor(entity.location.y);
  const cz = Math.floor(entity.location.z);
  const dim = entity.dimension;

  for (let dx = -5; dx <= 5; dx += 2) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -5; dz <= 5; dz += 2) {
        try {
          const b = dim.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
          if (!b || (b.typeId !== "minecraft:chest" && b.typeId !== "minecraft:barrel")) continue;
          const inv = b.getComponent("minecraft:inventory");
          if (!inv || !inv.container) continue;
          for (let i = 0; i < inv.container.size; i++) {
            const it = inv.container.getItem(i);
            if (!it || !VALID_FOOD_ITEMS.has(it.typeId)) continue;
            if (it.amount > 1) {
              it.amount -= 1;
              inv.container.setItem(i, it);
            } else {
              inv.container.setItem(i, undefined);
            }
            feedChild(entity, child, null);
            return;
          }
        } catch {}
      }
    }
  }
}

function autoOptimizeChildBackpack(entity, child) {
  if (child.stage === "baby") return;
  try {
    const inv = entity.getComponent("minecraft:inventory");
    if (!inv || !inv.container) return;
    const container = inv.container;
    for (let i = 0; i < container.size; i++) {
      const it = container.getItem(i);
      if (!it) continue;
      if (evaluateEquipment(it)) {
        container.setItem(i, undefined);
        tryEquipItemOnChild(entity, child, it, null);
      }
    }
  } catch {}
}

function runHelperBehavior(entity) {
  try {
    const inv = entity.getComponent("minecraft:inventory");
    if (!inv || !inv.container) return;
    const container = inv.container;

    const drops = entity.dimension.getEntities({
      type: "minecraft:item",
      location: entity.location,
      maxDistance: 5,
    });
    for (const drop of drops) {
      const itemComp = drop.getComponent("minecraft:item");
      if (!itemComp || !itemComp.itemStack) continue;
      const leftover = container.addItem(itemComp.itemStack);
      if (!leftover) drop.remove();
    }

    const cx = Math.floor(entity.location.x);
    const cy = Math.floor(entity.location.y);
    const cz = Math.floor(entity.location.z);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const b = entity.dimension.getBlock({ x: cx + dx, y: cy, z: cz + dz });
        if (!b) continue;
        if (
          b.typeId === "minecraft:wheat" ||
          b.typeId === "minecraft:carrots" ||
          b.typeId === "minecraft:potatoes"
        ) {
          const growth = b.permutation.getState("growth");
          if (growth === 7) {
            const rewardId =
              b.typeId === "minecraft:wheat"
                ? "minecraft:wheat"
                : b.typeId === "minecraft:carrots"
                ? "minecraft:carrot"
                : "minecraft:potato";
            container.addItem(new ItemStack(rewardId, 2));
            b.setPermutation(b.permutation.withState("growth", 0));
          }
        }
      }
    }
  } catch {}
}

// ===== Multiplayer: Despawn quando ambos os pais estão offline / Respawn quando um entra =====

function despawnChildForOffline(entity, child) {
  try {
    child.savedPos = {
      dimensionId: entity.dimension.id,
      x: entity.location.x,
      y: entity.location.y,
      z: entity.location.z,
    };

    // Salva mochila e equipamentos antes de despawnar
    const savedInv = [];
    const inv = entity.getComponent("minecraft:inventory");
    if (inv && inv.container) {
      for (let i = 0; i < inv.container.size; i++) {
        const it = inv.container.getItem(i);
        savedInv.push(serializeItem(it));
        inv.container.setItem(i, undefined);
      }
    }
    child.savedInv = savedInv;

    const savedEquip = {};
    const equip = entity.getComponent("minecraft:equippable");
    if (equip) {
      for (const slot of [
        EquipmentSlot.Mainhand,
        EquipmentSlot.Head,
        EquipmentSlot.Chest,
        EquipmentSlot.Legs,
        EquipmentSlot.Feet,
      ]) {
        const it = equip.getEquipment(slot);
        if (it) {
          savedEquip[slot] = serializeItem(it);
          equip.setEquipment(slot, undefined);
        }
      }
    }
    child.savedEquip = savedEquip;
    child.despawnedForOffline = true;
    updateChildRecord(child);
    entity.remove();
  } catch {}
}

function respawnChildForOnline(child, fallbackParent) {
  const pos = child.savedPos || child.cradlePos || {
    dimensionId: fallbackParent.dimension.id,
    x: fallbackParent.location.x,
    y: fallbackParent.location.y,
    z: fallbackParent.location.z,
  };

  let entity;
  try {
    const dim = world.getDimension(pos.dimensionId);
    entity = dim.spawnEntity("aneis:filho_casal", { x: pos.x, y: pos.y, z: pos.z });
  } catch {
    return null;
  }

  entity.addTag(`aneis_cid:${child.id}`);
  entity.addTag(`aneis_couple:${child.coupleId}`);

  try {
    entity.triggerEvent(`aneis:set_variant_${child.variant || 0}`);
    if (child.stage === "child") entity.triggerEvent("aneis:grow_child");
    if (child.stage === "youth") entity.triggerEvent("aneis:grow_youth");
    if (child.stage === "youth" && child.personality !== "rebellious" && child.mode === "guardian") {
      entity.triggerEvent("aneis:enable_guardian");
    }
  } catch {}

  // Restaura mochila e equipamentos
  try {
    const inv = entity.getComponent("minecraft:inventory");
    if (inv && inv.container && Array.isArray(child.savedInv)) {
      for (let i = 0; i < Math.min(inv.container.size, child.savedInv.length); i++) {
        const item = deserializeItem(child.savedInv[i]);
        if (item) inv.container.setItem(i, item);
      }
    }
  } catch {}

  try {
    const equip = entity.getComponent("minecraft:equippable");
    if (equip && child.savedEquip) {
      for (const [slot, data] of Object.entries(child.savedEquip)) {
        const item = deserializeItem(data);
        if (item) equip.setEquipment(slot, item);
      }
    }
  } catch {}

  child.entityId = entity.id;
  child.despawnedForOffline = false;
  child.savedInv = undefined;
  child.savedEquip = undefined;
  updateChildNameTag(entity, child);
  updateChildRecord(child);
  return entity;
}

// ===== Loop Principal dos Filhos (a cada 40 ticks = 2s) =====

export function tickChildren(players) {
  const now = system.currentTick;
  const all = getAllChildren();
  if (all.length === 0) return;

  const timeOfDay = world.getTimeOfDay();
  const isNight = timeOfDay >= 12540 && timeOfDay <= 23450;
  if (!isNight && sleptTonight.size > 0) {
    sleptTonight.clear();
  }
  const today = getCurrentDayIndex();

  for (const child of all) {
    const parents = players.filter((p) => {
      const rel = getRelationship(p.id);
      return rel && rel.coupleId === child.coupleId && p.isValid();
    });

    let entity = findChildEntity(child);

    // Regra Multiplayer: filho só fica spawnado quando pelo menos 1 dos pais está online!
    if (parents.length === 0) {
      if (entity && entity.isValid()) {
        despawnChildForOffline(entity, child);
      }
      continue;
    } else if (!entity && child.despawnedForOffline) {
      entity = respawnChildForOnline(child, parents[0]);
    }

    if (!entity || !entity.isValid()) continue;

    if (child.entityId !== entity.id) {
      child.entityId = entity.id;
    }

    const targetParent =
      parents.find((p) => p.id === child.followParentId) || parents[0] || null;
    const isRebellious = child.stage === "youth" && child.personality === "rebellious";

    // 1) Crescimento natural + decaimento de amor por abandono (se passar 1 dia sem cuidado)
    if (child.configured) {
      if (child.stage !== "youth") {
        child.growthTicks += 40;
        checkChildGrowth(entity, child);
      }
      if (child.lastLoveDecayDay !== today) {
        child.lastLoveDecayDay = today;
        const ticksSinceCare = now - (child.lastCareTick || child.bornAtTick);
        if (ticksSinceCare >= CONFIG.TICKS_PER_DAY) {
          adjustChildLove(child, -3, entity);
        }
      }
      updateChildRecord(child);
    }

    // 2) Bebê: manter no Berço quando inCradle + checar fome (3 dias sem comer = morte!)
    if (child.stage === "baby") {
      if (child.inCradle && child.cradlePos) {
        try {
          const dx = entity.location.x - child.cradlePos.x;
          const dz = entity.location.z - child.cradlePos.z;
          if (dx * dx + dz * dz > 0.6) {
            const dim = world.getDimension(child.cradlePos.dimensionId);
            entity.teleport(
              { x: child.cradlePos.x, y: child.cradlePos.y + 0.35, z: child.cradlePos.z },
              { dimension: dim, checkForBlocks: false }
            );
          }
        } catch {}
      }

      if (child.configured) {
        const ticksWithoutFood = now - (child.lastFedTick || child.bornAtTick);
        if (ticksWithoutFood >= CONFIG.BABY_STARVE_TICKS) {
          for (const p of parents) {
            p.sendMessage(`§c💔 ${child.name} ficou 3 dias sem ser alimentado(a) e não resistiu...`);
          }
          try {
            entity.kill();
          } catch {
            handleChildDeath(entity);
            try {
              entity.remove();
            } catch {}
          }
          continue;
        } else if (
          ticksWithoutFood >= CONFIG.BABY_STARVE_TICKS - CONFIG.TICKS_PER_DAY &&
          !starveWarned.has(child.id)
        ) {
          starveWarned.add(child.id);
          adjustChildLove(child, -8, entity);
          updateChildRecord(child);
          for (const p of parents) {
            p.sendMessage(
              `§e⚠ [Família] Seu bebê §d${child.name} §eestá com muita fome! (-8 Amor) Alimente-o(a) antes de completar 3 dias!`
            );
          }
        }
      }
    }

    // 3) Criança e Jovem: pegar comida em baús + otimizar equipamentos + dormir na Cama do Filho à noite
    if (child.stage === "child" || child.stage === "youth") {
      tryAutoEatFromNearbyChests(entity, child);
      autoOptimizeChildBackpack(entity, child);

      if (isNight && child.mode === "stay" && !isRebellious && !sleptTonight.has(child.id)) {
        const cBeds = getCoupleChildBeds(child.coupleId);
        if (cBeds.length > 0) {
          const cb = cBeds[0];
          try {
            const dim = world.getDimension(cb.dimensionId);
            entity.teleport(
              { x: cb.x, y: cb.y + 0.5, z: cb.z },
              { dimension: dim, checkForBlocks: false }
            );
            const h = entity.getComponent("minecraft:health");
            if (h) h.setCurrentValue(h.effectiveMax);
            sleptTonight.add(child.id);
            for (const p of parents) {
              p.sendMessage(`§d[${child.name}]: §7Boa noite! Indo dormir no meu quarto... 💤`);
            }
          } catch {}
        }
      }
    }

    // 4) Seguir Pai/Mãe (nunca segue se Bebê estiver no Berço ou se Jovem Revoltado!)
    const affinity = getChildAffinity(child);
    const isHating = child.stage === "youth" && affinity === "hate";
    const isLoving = child.stage === "youth" && affinity === "love";

    // Buffs próprios no Filho que AMA os pais quando está perto deles!
    if (isLoving && targetParent && entity.dimension.id === targetParent.dimension.id) {
      const dx = targetParent.location.x - entity.location.x;
      const dz = targetParent.location.z - entity.location.z;
      if (dx * dx + dz * dz <= CONFIG.PARENTING_BUFF_RANGE * CONFIG.PARENTING_BUFF_RANGE) {
        try {
          entity.addEffect("strength", 80, { amplifier: 0, showParticles: false });
          entity.addEffect("resistance", 80, { amplifier: 0, showParticles: false });
          entity.addEffect("regeneration", 80, { amplifier: 0, showParticles: false });
        } catch {}
      }
    }

    // Filho que ODEIA os pais: foge deles quando se aproximam + destrói blocos da casa!
    if (isHating) {
      fleeFromParentsIfHating(entity, parents);
      runVandalismBehavior(entity, child, parents, now);
    }

    // Presentes para AMBOS os pais baseados no nível de Amor (Ama = flores/comida/minério | Odeia = terra/graveto)
    if (child.stage === "youth" && parents.length > 0 && (isLoving || isHating)) {
      tryGiveGiftToParents(entity, child, parents, isLoving, now);
    }

    const canFollow =
      !isHating &&
      !(child.stage === "baby" && child.inCradle) &&
      (child.mode === "follow" ||
        child.mode === "helper" ||
        child.mode === "mine" ||
        child.mode === "hunt" ||
        child.mode === "guardian");

    if (targetParent && canFollow) {
      if (entity.dimension.id !== targetParent.dimension.id) {
        try {
          entity.teleport(targetParent.location, {
            dimension: targetParent.dimension,
            checkForBlocks: false,
          });
        } catch {}
      } else {
        const dx = targetParent.location.x - entity.location.x;
        const dy = targetParent.location.y - entity.location.y;
        const dz = targetParent.location.z - entity.location.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist > 14 && dist < 80) {
          try {
            entity.teleport(
              {
                x: targetParent.location.x + (Math.random() - 0.5) * 2,
                y: targetParent.location.y,
                z: targetParent.location.z + (Math.random() - 0.5) * 2,
              },
              { dimension: targetParent.dimension, checkForBlocks: false }
            );
          } catch {}
        }

        // Fazer tarefas junto com os pais dá +1 Amor a cada ~3 minutos!
        if (
          dist <= CONFIG.PARENTING_BUFF_RANGE &&
          (child.mode === "hunt" || child.mode === "mine" || child.mode === "helper" || child.mode === "guardian")
        ) {
          const nextBond = activityBondCooldowns.get(child.id) || 0;
          if (now >= nextBond) {
            activityBondCooldowns.set(child.id, now + 180 * 20);
            adjustChildLove(child, 1, entity);
            updateChildRecord(child);
          }
        }
      }
    }

    // 5) Tarefas do Dia a Dia + Vocação + Depósito Automático no Baú do Filho!
    if (!isHating && (child.stage === "child" || child.stage === "youth")) {
      if (child.mode === "helper" || child.mode === "hunt") {
        runHelperBehavior(entity);
      }
      if (child.mode === "mine") {
        runMiningBehavior(entity);
      }
      tryDepositInChildChest(entity, child, parents, now);
      if (child.stage === "youth" && child.vocation && parents.length > 0) {
        runVocationBehavior(entity, child, parents, now);
      }
    }

    // 6) Diálogos Contextuais (interage com AMBOS os pais!)
    const nextTalk = dialogueCooldowns.get(child.id) || 0;
    if (child.configured && parents.length > 0 && now >= nextTalk) {
      const nearbyParents = parents.filter((p) => {
        if (p.dimension.id !== entity.dimension.id) return false;
        const dx = p.location.x - entity.location.x;
        const dz = p.location.z - entity.location.z;
        return dx * dx + dz * dz <= 144;
      });
      if (nearbyParents.length > 0) {
        const chosenParent = nearbyParents[Math.floor(Math.random() * nearbyParents.length)];
        dialogueCooldowns.set(child.id, now + 45 * 20);
        try {
          if (isHating) {
            chosenParent.sendMessage(`§c[${child.name}]: §7${randomRebelliousLine()}`);
          } else {
            const pHealth = chosenParent.getComponent("minecraft:health");
            if (pHealth && pHealth.currentValue < pHealth.effectiveMax / 2 && child.stage !== "baby") {
              chosenParent.addEffect("regeneration", 80, { amplifier: 0, showParticles: false });
              chosenParent.sendMessage(
                `§d[${child.name}]: §fCuidado, ${chosenParent.name}! Toma um pouco de energia! ❤`
              );
            } else if (isLoving) {
              chosenParent.sendMessage(
                `§d[${child.name}]: §fAdoro passar o tempo com você, ${chosenParent.name}! ❤`
              );
            } else if (isNight) {
              chosenParent.sendMessage(`§d[${child.name}]: §7Está ficando escuro... fique perto de mim!`);
            } else if (child.stage === "baby") {
              chosenParent.sendMessage(`§d[${child.name}]: §f*risadinha* Me dê comida e carinho para eu crescer forte!`);
            }
          }
        } catch {}
      }
    }
  }
}

// ===== Depósito Automático no Baú do Filho e Vocações do Jovem =====

function tryDepositInChildChest(entity, child, parents, now) {
  const nextDep = depositCooldowns.get(child.id) || 0;
  if (now < nextDep) return;

  const chestPos = getCoupleChildChest(child.coupleId);
  if (!chestPos || chestPos.dimensionId !== entity.dimension.id) return;

  const dx = entity.location.x - chestPos.x;
  const dy = entity.location.y - chestPos.y;
  const dz = entity.location.z - chestPos.z;
  if (dx * dx + dy * dy + dz * dz > 64) return; // até 8 blocos

  try {
    const block = entity.dimension.getBlock({ x: chestPos.x, y: chestPos.y, z: chestPos.z });
    if (!block || (block.typeId !== "minecraft:chest" && block.typeId !== "minecraft:barrel")) return;
    const chestInv = block.getComponent("minecraft:inventory");
    const childInv = entity.getComponent("minecraft:inventory");
    if (!chestInv?.container || !childInv?.container) return;

    let moved = 0;
    for (let i = 0; i < childInv.container.size; i++) {
      const it = childInv.container.getItem(i);
      if (!it) continue;
      const leftover = chestInv.container.addItem(it);
      if (!leftover) {
        childInv.container.setItem(i, undefined);
        moved += it.amount;
      } else if (leftover.amount < it.amount) {
        childInv.container.setItem(i, leftover);
        moved += it.amount - leftover.amount;
      }
    }

    if (moved > 0) {
      depositCooldowns.set(child.id, now + 30 * 20);
      for (const p of parents) {
        p.sendMessage(`§d[Baú do Filho] §a${child.name} guardou §e${moved} item(ns) §acoletados no Baú do Filho!`);
      }
    }
  } catch {}
}

const RARE_ORES = {
  "minecraft:diamond_ore": "Diamante",
  "minecraft:deepslate_diamond_ore": "Diamante",
  "minecraft:emerald_ore": "Esmeralda",
  "minecraft:deepslate_emerald_ore": "Esmeralda",
  "minecraft:gold_ore": "Ouro",
  "minecraft:deepslate_gold_ore": "Ouro",
  "minecraft:ancient_debris": "Detritos Ancestrais",
};

function runVocationBehavior(entity, child, parents, now) {
  const nextVoc = vocationCooldowns.get(child.id) || 0;
  if (now < nextVoc) return;

  const nearby = parents.filter((p) => {
    if (p.dimension.id !== entity.dimension.id) return false;
    const dx = p.location.x - entity.location.x;
    const dz = p.location.z - entity.location.z;
    return dx * dx + dz * dz <= 256; // até 16 blocos
  });
  if (nearby.length === 0) return;

  const target = nearby[Math.floor(Math.random() * nearby.length)];

  if (child.vocation === "blacksmith") {
    vocationCooldowns.set(child.id, now + 120 * 20); // a cada 2 min
    try {
      const eq = target.getComponent("minecraft:equippable");
      const mh = eq?.getEquipment(EquipmentSlot.Mainhand);
      const dur = mh?.getComponent("minecraft:durability");
      if (mh && dur && dur.damage > 0) {
        dur.damage = Math.max(0, dur.damage - 25);
        eq.setEquipment(EquipmentSlot.Mainhand, mh);
        target.playSound("random.anvil_use");
        target.sendMessage(
          `§6⚒ [${child.name}]: §aDei uma afiada e consertei +25 de durabilidade do seu item, ${target.name}!`
        );
      }
    } catch {}
  } else if (child.vocation === "alchemist") {
    vocationCooldowns.set(child.id, now + 150 * 20); // a cada 2.5 min
    const roll = Math.floor(Math.random() * 3);
    try {
      target.playSound("random.drink");
      if (roll === 0) {
        target.addEffect("fire_resistance", 2400, { amplifier: 0, showParticles: false });
        target.sendMessage(`§5⚗ [${child.name}]: §dPreparei um elixir de Resistência ao Fogo (2 min) pra você!`);
      } else if (roll === 1) {
        target.addEffect("regeneration", 300, { amplifier: 1, showParticles: false });
        target.sendMessage(`§5⚗ [${child.name}]: §dPreparei um elixir de Regeneração II (15s) pra você!`);
      } else {
        target.addEffect("speed", 900, { amplifier: 1, showParticles: false });
        target.sendMessage(`§5⚗ [${child.name}]: §dPreparei um elixir de Velocidade II (45s) pra você!`);
      }
    } catch {}
  } else if (child.vocation === "explorer") {
    vocationCooldowns.set(child.id, now + 120 * 20); // a cada 2 min
    const cx = Math.floor(entity.location.x);
    const cy = Math.floor(entity.location.y);
    const cz = Math.floor(entity.location.z);
    for (let dx = -10; dx <= 10; dx += 2) {
      for (let dy = -6; dy <= 6; dy += 2) {
        for (let dz = -10; dz <= 10; dz += 2) {
          try {
            const b = entity.dimension.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
            if (b && RARE_ORES[b.typeId]) {
              target.playSound("note.pling");
              target.sendMessage(
                `§b🧭 [${child.name}]: §eEncontrei §b${RARE_ORES[b.typeId]} §eperto daqui em §fX:${cx + dx} Y:${cy + dy} Z:${cz + dz}§e!`
              );
              return;
            }
          } catch {}
        }
      }
    }
  }
}

// ===== Mineração, Vandalismo, Fuga dos Pais, Presentes e Buffs de Paternidade =====

const MINEABLE_ORES = {
  "minecraft:coal_ore": "minecraft:coal",
  "minecraft:deepslate_coal_ore": "minecraft:coal",
  "minecraft:iron_ore": "minecraft:raw_iron",
  "minecraft:deepslate_iron_ore": "minecraft:raw_iron",
  "minecraft:copper_ore": "minecraft:raw_copper",
  "minecraft:deepslate_copper_ore": "minecraft:raw_copper",
  "minecraft:gold_ore": "minecraft:raw_gold",
  "minecraft:deepslate_gold_ore": "minecraft:raw_gold",
  "minecraft:redstone_ore": "minecraft:redstone",
  "minecraft:deepslate_redstone_ore": "minecraft:redstone",
  "minecraft:lapis_ore": "minecraft:lapis_lazuli",
  "minecraft:deepslate_lapis_ore": "minecraft:lapis_lazuli",
};

function runMiningBehavior(entity) {
  try {
    const inv = entity.getComponent("minecraft:inventory");
    if (!inv || !inv.container) return;
    const cx = Math.floor(entity.location.x);
    const cy = Math.floor(entity.location.y);
    const cz = Math.floor(entity.location.z);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = 0; dy <= 2; dy++) {
        for (let dz = -2; dz <= 2; dz++) {
          const b = entity.dimension.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
          if (!b) continue;
          const dropId = MINEABLE_ORES[b.typeId];
          if (dropId) {
            b.setType("minecraft:air");
            inv.container.addItem(new ItemStack(dropId, 1));
            return;
          }
        }
      }
    }
  } catch {}
}

function fleeFromParentsIfHating(entity, parents) {
  for (const p of parents) {
    if (p.dimension.id !== entity.dimension.id) continue;
    const dx = entity.location.x - p.location.x;
    const dz = entity.location.z - p.location.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 6 && dist > 0.1) {
      try {
        entity.applyKnockback(dx / dist, dz / dist, 1.1, 0.25);
      } catch {}
      break;
    }
  }
}

function runVandalismBehavior(entity, child, parents, now) {
  const nextV = vandalismCooldowns.get(child.id) || 0;
  if (now < nextV) return;
  vandalismCooldowns.set(child.id, now + 50 * 20); // a cada ~50s

  const cx = Math.floor(entity.location.x);
  const cy = Math.floor(entity.location.y);
  const cz = Math.floor(entity.location.z);
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = 0; dy <= 2; dy++) {
      for (let dz = -2; dz <= 2; dz++) {
        try {
          const b = entity.dimension.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
          if (!b || !VANDALISM_BLOCKS.has(b.typeId)) continue;
          b.setType("minecraft:air");
          for (const p of parents) {
            try {
              p.playSound("random.glass");
              p.sendMessage(`§c⚠ [${child.name}] quebrou um bloco da casa de raiva!`);
            } catch {}
          }
          return;
        } catch {}
      }
    }
  }
}

function tryGiveGiftToParents(entity, child, parents, isLoving, now) {
  const nextG = giftToParentCooldowns.get(child.id) || 0;
  if (now < nextG) return;

  const nearby = parents.filter((p) => {
    if (p.dimension.id !== entity.dimension.id) return false;
    const dx = p.location.x - entity.location.x;
    const dz = p.location.z - entity.location.z;
    return dx * dx + dz * dz <= 100;
  });
  if (nearby.length === 0) return;

  giftToParentCooldowns.set(child.id, now + 90 * 20); // a cada 90s
  const target = nearby[Math.floor(Math.random() * nearby.length)];
  const pool = isLoving ? LOVE_GIFT_ITEMS : HATE_GIFT_ITEMS;
  const pick = pool[Math.floor(Math.random() * pool.length)];

  try {
    entity.dimension.spawnItem(new ItemStack(pick.id, 1), target.location);
    if (isLoving) {
      target.playSound("random.orb");
      target.sendMessage(
        `§d🎁 [${child.name}]: §aTrouxe ${pick.name} pra você, ${target.name}! Te amo! ❤`
      );
    } else {
      target.sendMessage(
        `§c💩 [${child.name}]: §7Toma ${pick.name} aí, ${target.name}. Combina com você.`
      );
    }
  } catch {}
}

// ===== Buffs de Paternidade/Maternidade (SOMAM aos buffs do anel!) =====

export function getParentingBonusesForPlayer(player, rel) {
  const bonus = {
    strengthAdd: 0,
    healthBoostAdd: 0,
    speedAdd: 0,
    resistanceAdd: 0,
    hasteAmp: -1,
    nightVision: false,
    regenAmp: -1,
    activeLabels: [],
  };
  if (!rel) return bonus;

  const children = getCoupleChildren(rel.coupleId);
  if (children.length === 0) return bonus;

  const rangeSq = CONFIG.PARENTING_BUFF_RANGE * CONFIG.PARENTING_BUFF_RANGE;

  for (const child of children) {
    if (child.stage === "baby") continue;
    const aff = getChildAffinity(child);
    if (aff === "hate") continue; // Filhos que odeiam não dão buff aos pais!

    const entity = findChildEntity(child);
    if (!entity || !entity.isValid() || entity.dimension.id !== player.dimension.id) continue;

    const dx = entity.location.x - player.location.x;
    const dz = entity.location.z - player.location.z;
    if (dx * dx + dz * dz > rangeSq) continue;

    if (child.mode === "hunt") {
      bonus.strengthAdd += 1;
      bonus.activeLabels.push(`Caça (${child.name})`);
    } else if (child.mode === "mine") {
      bonus.hasteAmp = Math.max(bonus.hasteAmp, 1);
      bonus.nightVision = true;
      bonus.activeLabels.push(`Mineração (${child.name})`);
    } else if (child.mode === "helper") {
      bonus.speedAdd += 1;
      bonus.regenAmp = Math.max(bonus.regenAmp, 0);
      bonus.activeLabels.push(`Colheita (${child.name})`);
    } else if (child.mode === "guardian") {
      bonus.resistanceAdd += 1;
      bonus.healthBoostAdd += 1;
      bonus.activeLabels.push(`Guardião (${child.name})`);
    } else if (child.mode === "follow" && aff === "love") {
      bonus.speedAdd += 1;
      bonus.regenAmp = Math.max(bonus.regenAmp, 0);
      bonus.activeLabels.push(`Amor (${child.name})`);
    }
  }

  return bonus;
}

// ===== Entrega de Brinquedos (Bebê/Criança) e Itens Jovens =====

export function giveGiftToChild(entity, child, itemId, player, consumeFn) {
  const gift = CHILD_GIFTS[itemId];
  if (!gift) return false;

  if (!gift.stages.includes(child.stage)) {
    player.sendMessage(
      `§e[${child.name}]: §7Esse presente (§f${gift.name}§7) combina mais com a fase §e${gift.stageHint}§7!`
    );
    return false;
  }

  if (!consumeFn()) return false;

  adjustChildLove(child, gift.love, entity);
  updateChildRecord(child);

  try {
    entity.dimension.spawnParticle("minecraft:heart_particle", {
      x: entity.location.x,
      y: entity.location.y + 1.1,
      z: entity.location.z,
    });
    player.playSound("random.levelup");
  } catch {}

  if (child.stage === "youth" && child.personality === "rebellious") {
    player.sendMessage(
      `§e[${child.name}]: §7Uau... valeu pelo(a) §f${gift.name}§7. §d(+${gift.love} Amor → ${child.loveScore}/100)`
    );
  } else {
    player.sendMessage(
      `§d[${child.name}]: §aEu amei o(a) §e${gift.name}§a! Muito obrigado, ${player.name}! ❤ §7(+${gift.love} Amor → ${child.loveScore}/100)`
    );
  }
  return true;
}

// ===== Helpers para Painel Admin / Teste Rápido =====

export function adminAdvanceChildGrowth(coupleId, days) {
  const list = getCoupleChildren(coupleId);
  let count = 0;
  for (const child of list) {
    if (child.stage === "youth") continue;
    child.growthTicks += days * CONFIG.TICKS_PER_DAY;
    const entity = findChildEntity(child);
    if (entity && entity.isValid()) {
      checkChildGrowth(entity, child);
    }
    count++;
  }
  saveCoupleChildren(coupleId, list);
  return count;
}

export function adminAdjustChildLove(coupleId, delta) {
  const list = getCoupleChildren(coupleId);
  for (const child of list) {
    const entity = findChildEntity(child);
    adjustChildLove(child, delta, entity);
  }
  saveCoupleChildren(coupleId, list);
  return list.length;
}

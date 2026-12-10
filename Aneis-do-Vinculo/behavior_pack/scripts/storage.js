import { world, ItemStack, EnchantmentTypes } from "@minecraft/server";

const REL_PREFIX = "aneis:rel:";
const SEP_PREFIX = "aneis:sep:";
const PENDING_SEP_PREFIX = "aneis:psep:";
const RED_PREFIX = "aneis:red:";
const INV_PREFIX = "aneis:inv:";
const TOTEMS_KEY = "aneis:totems_all";
const BED_PREFIX = "aneis:bed:";
const CHILD_BED_PREFIX = "aneis:cbed:";
const BUFF_PREFIX = "aneis:cbuff:";
const CHILDREN_PREFIX = "aneis:children:";
const STATS_PREFIX = "aneis:stats:";

function getJsonProperty(key) {
  const raw = world.getDynamicProperty(key);
  if (typeof raw !== "string" || raw.length === 0) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setJsonProperty(key, value) {
  if (value === null || value === undefined) {
    world.setDynamicProperty(key, undefined);
  } else {
    world.setDynamicProperty(key, JSON.stringify(value));
  }
}

// ===== Relacionamentos =====

export function makeCoupleId(idA, idB) {
  return idA < idB ? `${idA}_${idB}` : `${idB}_${idA}`;
}

export function getRelationship(playerId) {
  return getJsonProperty(`${REL_PREFIX}${playerId}`);
}

export function setRelationship(playerId, data) {
  setJsonProperty(`${REL_PREFIX}${playerId}`, data);
}

export function clearRelationship(playerId) {
  setJsonProperty(`${REL_PREFIX}${playerId}`, undefined);
}

// ===== Penalidade da Carta de Separação =====

export function getSeparationPenalty(playerId) {
  return getJsonProperty(`${SEP_PREFIX}${playerId}`);
}

export function setSeparationPenalty(playerId, data) {
  setJsonProperty(`${SEP_PREFIX}${playerId}`, data);
}

export function clearSeparationPenalty(playerId) {
  setJsonProperty(`${SEP_PREFIX}${playerId}`, undefined);
}

// ===== Separação Pendente (Offline) =====

export function getPendingSeparation(playerId) {
  return getJsonProperty(`${PENDING_SEP_PREFIX}${playerId}`);
}

export function setPendingSeparation(playerId, data) {
  setJsonProperty(`${PENDING_SEP_PREFIX}${playerId}`, data);
}

export function clearPendingSeparation(playerId) {
  setJsonProperty(`${PENDING_SEP_PREFIX}${playerId}`, undefined);
}

// ===== Buff Eterno de Superação =====

export function hasRedemptionBuff(playerId) {
  return world.getDynamicProperty(`${RED_PREFIX}${playerId}`) === true;
}

export function setRedemptionBuff(playerId, value) {
  world.setDynamicProperty(`${RED_PREFIX}${playerId}`, value ? true : undefined);
}

// ===== Buffs Temporários de Buquê / Comidas do Casal =====
// [{ itemId, expiresAtTick }]

export function getCoupleBuffs(playerId) {
  return getJsonProperty(`${BUFF_PREFIX}${playerId}`) || [];
}

export function setCoupleBuffs(playerId, list) {
  setJsonProperty(`${BUFF_PREFIX}${playerId}`, list && list.length > 0 ? list : undefined);
}

// ===== Totens de Terreno do Casal =====
// [{ id, coupleId, coupleLabel, dimensionId, x, y, z, entityId }]

export function getAllTotems() {
  return getJsonProperty(TOTEMS_KEY) || [];
}

export function saveAllTotems(list) {
  setJsonProperty(TOTEMS_KEY, list || []);
}

export function getCoupleTotems(coupleId) {
  return getAllTotems().filter((t) => t.coupleId === coupleId);
}

// ===== Cama de Casal =====
// { coupleId, dimensionId, blocks: [{x,y,z}, ...], center: {x,y,z} }

export function getCoupleBed(coupleId) {
  return getJsonProperty(`${BED_PREFIX}${coupleId}`);
}

export function setCoupleBed(coupleId, bedData) {
  setJsonProperty(`${BED_PREFIX}${coupleId}`, bedData);
}

export function getAllCoupleBeds() {
  const keys = world.getDynamicPropertyIds().filter((k) => k.startsWith(BED_PREFIX));
  const beds = [];
  for (const k of keys) {
    const b = getJsonProperty(k);
    if (b) beds.push(b);
  }
  return beds;
}

// ===== Camas dos Filhos (dentro da área do Totem) =====
// [{ id, coupleId, dimensionId, x, y, z }]

export function getCoupleChildBeds(coupleId) {
  return getJsonProperty(`${CHILD_BED_PREFIX}${coupleId}`) || [];
}

export function saveCoupleChildBeds(coupleId, list) {
  setJsonProperty(`${CHILD_BED_PREFIX}${coupleId}`, list && list.length > 0 ? list : undefined);
}

// ===== Filhos do Casal =====
// [{ id, entityId, coupleId, name, variant, stage, bornAtTick, growthTicks, mode, followParentId }]

export function getCoupleChildren(coupleId) {
  return getJsonProperty(`${CHILDREN_PREFIX}${coupleId}`) || [];
}

export function saveCoupleChildren(coupleId, list) {
  setJsonProperty(`${CHILDREN_PREFIX}${coupleId}`, list && list.length > 0 ? list : undefined);
}

export function getAllChildren() {
  const keys = world.getDynamicPropertyIds().filter((k) => k.startsWith(CHILDREN_PREFIX));
  const all = [];
  for (const k of keys) {
    const arr = getJsonProperty(k);
    if (Array.isArray(arr)) {
      for (const c of arr) all.push(c);
    }
  }
  return all;
}

// ===== Álbum de Memórias / Estatísticas do Casal =====

export function getCoupleStats(coupleId) {
  return (
    getJsonProperty(`${STATS_PREFIX}${coupleId}`) || {
      affections: 0,
      mobsTogether: 0,
      summons: 0,
      lastAnniversaryDay: 0,
    }
  );
}

export function saveCoupleStats(coupleId, stats) {
  setJsonProperty(`${STATS_PREFIX}${coupleId}`, stats);
}

export function incrementCoupleStat(coupleId, field, delta = 1) {
  const stats = getCoupleStats(coupleId);
  stats[field] = (stats[field] || 0) + delta;
  saveCoupleStats(coupleId, stats);
}

// ===== Baú do Filho (Depósito Automático) e Lua de Mel =====

export function getCoupleChildChest(coupleId) {
  return getJsonProperty(`aneis:cchest:${coupleId}`);
}

export function setCoupleChildChest(coupleId, posData) {
  setJsonProperty(`aneis:cchest:${coupleId}`, posData);
}

export function getHoneymoonUntil(playerId) {
  const v = world.getDynamicProperty(`aneis:hmoon:${playerId}`);
  return typeof v === "number" ? v : 0;
}

export function setHoneymoonUntil(playerId, tick) {
  world.setDynamicProperty(`aneis:hmoon:${playerId}`, tick > 0 ? tick : undefined);
}

// ===== Inventário Compartilhado do Casal =====

export function serializeItem(item) {
  if (!item) return null;
  const data = { t: item.typeId, a: item.amount };
  if (item.nameTag) data.n = item.nameTag;
  try {
    const lore = item.getLore();
    if (lore && lore.length > 0) data.l = lore;
  } catch {}
  try {
    const durability = item.getComponent("minecraft:durability");
    if (durability && durability.damage > 0) data.d = durability.damage;
  } catch {}
  try {
    const enchComp = item.getComponent("minecraft:enchantable");
    if (enchComp) {
      const list = enchComp.getEnchantments();
      if (list && list.length > 0) {
        data.e = list.map((e) => ({ id: e.type.id, lv: e.level }));
      }
    }
  } catch {}
  return data;
}

export function deserializeItem(data) {
  if (!data || !data.t) return null;
  try {
    const item = new ItemStack(data.t, Math.max(1, data.a || 1));
    if (data.n) item.nameTag = data.n;
    if (Array.isArray(data.l) && data.l.length > 0) item.setLore(data.l);
    if (typeof data.d === "number" && data.d > 0) {
      try {
        const durability = item.getComponent("minecraft:durability");
        if (durability) durability.damage = Math.min(data.d, durability.maxDurability);
      } catch {}
    }
    if (Array.isArray(data.e) && data.e.length > 0) {
      try {
        const enchComp = item.getComponent("minecraft:enchantable");
        if (enchComp) {
          for (const e of data.e) {
            const type = EnchantmentTypes.get(e.id);
            if (type) enchComp.addEnchantment({ type, level: e.lv });
          }
        }
      } catch {}
    }
    return item;
  } catch {
    return null;
  }
}

export function getVaultSlot(coupleId, slot) {
  return getJsonProperty(`${INV_PREFIX}${coupleId}:${slot}`);
}

export function setVaultSlot(coupleId, slot, serializedItem) {
  setJsonProperty(`${INV_PREFIX}${coupleId}:${slot}`, serializedItem);
}

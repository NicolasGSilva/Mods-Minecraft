// Saint Craft v0.1.0 - Persistent World & Player Storage (DynamicProperties)
import { world } from "@minecraft/server";
import { ALL_BASE_CLOTHS, GOLD_IDS } from "./config.js";

const KEY_ARMORS = "sc_armors_v1";
const KEY_SANCTUARY = "sc_sanctuary_v1";
const KEY_PLAYER_PREFIX = "sc_pl_";

// --- Global Unique Armor Registry ---
// Format: { [clothId]: { ownerId: string|null, ownerName: string|null, state: "pool"|"npc"|"player", durability: {helmet,chestplate,leggings,boots} } }
export function getArmorRegistry() {
  const raw = world.getDynamicProperty(KEY_ARMORS);
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {}
  }
  const init = {};
  for (const cid of ALL_BASE_CLOTHS) {
    init[cid] = {
      ownerId: null,
      ownerName: null,
      state: GOLD_IDS.includes(cid) ? "npc" : "pool",
      storedDamage: { helmet: 0, chestplate: 0, leggings: 0, boots: 0 },
    };
  }
  saveArmorRegistry(init);
  return init;
}

export function saveArmorRegistry(reg) {
  world.setDynamicProperty(KEY_ARMORS, JSON.stringify(reg));
}

export function setArmorOwner(clothId, playerId, playerName) {
  const reg = getArmorRegistry();
  if (!reg[clothId]) return;
  reg[clothId].ownerId = playerId;
  reg[clothId].ownerName = playerName;
  reg[clothId].state = "player";
  saveArmorRegistry(reg);
}

export function releaseArmorToPool(clothId) {
  const reg = getArmorRegistry();
  if (!reg[clothId]) return;
  reg[clothId].ownerId = null;
  reg[clothId].ownerName = null;
  reg[clothId].state = GOLD_IDS.includes(clothId) ? "npc" : "pool";
  reg[clothId].storedDamage = { helmet: 0, chestplate: 0, leggings: 0, boots: 0 };
  saveArmorRegistry(reg);
}

export function getAvailableBronzeCloths(bronzeIds) {
  const reg = getArmorRegistry();
  return bronzeIds.filter((id) => !reg[id] || reg[id].state === "pool" || !reg[id].ownerId);
}

// --- Player Data ---
export function getPlayerData(player) {
  const key = KEY_PLAYER_PREFIX + player.id;
  const raw = world.getDynamicProperty(key);
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      if (p && typeof p === "object") return p;
    } catch {}
  }
  const fresh = {
    name: player.name,
    kills: 0,
    cosmoUnlocked: false,
    cosmoMax: 0,
    cosmo: 0,
    sense: 0, // 0, 6, 7, 8
    selectedTech: 0,
    divineActive: false,
    divineCloth: null,
    highestHouseCleared: 0, // 0..12
    pendingRevoke: [], // clothIds lost while offline
    popeRewardClaimed: false,
    phoenixCdUntil: 0,
  };
  savePlayerData(player, fresh);
  return fresh;
}

export function getPlayerDataById(playerId) {
  const raw = world.getDynamicProperty(KEY_PLAYER_PREFIX + playerId);
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {}
  }
  return null;
}

export function savePlayerData(player, data) {
  data.name = player.name;
  world.setDynamicProperty(KEY_PLAYER_PREFIX + player.id, JSON.stringify(data));
}

export function savePlayerDataById(playerId, data) {
  world.setDynamicProperty(KEY_PLAYER_PREFIX + playerId, JSON.stringify(data));
}

export function queueOfflineRevoke(playerId, clothId) {
  const data = getPlayerDataById(playerId);
  if (!data) return;
  if (!Array.isArray(data.pendingRevoke)) data.pendingRevoke = [];
  if (!data.pendingRevoke.includes(clothId)) {
    data.pendingRevoke.push(clothId);
    savePlayerDataById(playerId, data);
  }
}

// --- Sanctuary State ---
export function getSanctuaryState() {
  const raw = world.getDynamicProperty(KEY_SANCTUARY);
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {}
  }
  return {
    built: false,
    building: false,
    baseY: 70,
    flamesLit: 12,
  };
}

export function saveSanctuaryState(state) {
  world.setDynamicProperty(KEY_SANCTUARY, JSON.stringify(state));
}

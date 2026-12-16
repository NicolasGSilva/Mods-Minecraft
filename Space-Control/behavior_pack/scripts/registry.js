// Space-Control v1.0.0 - Strict Per-Player Item Registration, Ownership & Destruction Tracking
import { world, system, ItemStack, EquipmentSlot } from "@minecraft/server";
import {
  ADDON_PREFIX,
  ITEM_DP,
  ITEM_IDS,
  UNIQUE_ITEM_CONFIG,
  DIMENSION_IDS,
  DIMENSION_Y_BOUNDS,
  getUniqueKeyFromTypeId,
} from "./config.js";
import { getRegistry, saveRegistry } from "./storage.js";

function isValidEnt(ent) {
  if (!ent) return false;
  try {
    return typeof ent.isValid === "function" ? ent.isValid() : Boolean(ent.isValid);
  } catch {
    return false;
  }
}

// Tracked dropped item entities: entityId -> { ownerId, ownerName, itemKey, serial, dimId, lastLoc }
const trackedDrops = new Map();

// Pending destruction verifications after entityRemove: Array<{ ...info, checkAtTick }>
const pendingDestructions = [];

let serialCounter = 1;

function makeSerial(playerId, itemKey) {
  serialCounter += 1;
  return `${playerId.slice(-6)}_${itemKey.slice(0, 3)}_${Date.now().toString(36)}_${serialCounter.toString(36)}`;
}

export function ensurePlayerRegistry(playerId, ownerName) {
  const reg = getRegistry();
  if (!reg[playerId]) {
    reg[playerId] = {
      ownerName: ownerName || "Jogador",
      items: {},
      pendingNotices: [],
    };
  } else if (ownerName) {
    reg[playerId].ownerName = ownerName;
  }
  return reg[playerId];
}

export function readItemBinding(item) {
  if (!item) return null;
  const itemKey = getUniqueKeyFromTypeId(item.typeId);
  if (!itemKey) return null;

  let ownerId = null;
  let ownerName = null;
  let serial = null;
  try {
    ownerId = item.getDynamicProperty(ITEM_DP.OWNER_ID) || null;
    ownerName = item.getDynamicProperty(ITEM_DP.OWNER_NAME) || null;
    serial = item.getDynamicProperty(ITEM_DP.SERIAL) || null;
  } catch {}

  if (!ownerId || !serial) {
    return { itemKey, bound: false, ownerId: null, ownerName: null, serial: null };
  }
  return { itemKey, bound: true, ownerId, ownerName: ownerName || "Desconhecido", serial };
}

export function createBoundItemStack(typeId, ownerId, ownerName, itemKey, serial) {
  const cfg = UNIQUE_ITEM_CONFIG[itemKey];
  const stack = new ItemStack(typeId, 1);
  const shortId = serial.slice(-6).toUpperCase();
  const isActiveWatch = typeId === ITEM_IDS.THE_WORLD_ACTIVE;
  const titlePrefix = isActiveWatch ? "§e✦ §6The World §b(Ativo)" : cfg.displayName;

  stack.nameTag = `${titlePrefix} §7[${ownerName}]`;
  stack.setLore([
    `§8Dono: §f${ownerName}`,
    `§8Registro: §7#${shortId}`,
    cfg.loreHint,
  ]);
  try {
    stack.setDynamicProperty(ITEM_DP.OWNER_ID, ownerId);
    stack.setDynamicProperty(ITEM_DP.OWNER_NAME, ownerName);
    stack.setDynamicProperty(ITEM_DP.ITEM_KEY, itemKey);
    stack.setDynamicProperty(ITEM_DP.SERIAL, serial);
  } catch {}
  return stack;
}

export function isRegisteredValid(ownerId, itemKey, serial) {
  const reg = getRegistry();
  const pReg = reg[ownerId];
  if (!pReg || !pReg.items || !pReg.items[itemKey]) return false;
  return pReg.items[itemKey].serial === serial;
}

/**
 * Validate whether `player` is allowed to use `item`.
 * If the item is unbound and player does not have one registered yet, binds it on the spot.
 * Returns { ok: boolean, binding?: object, reason?: string }.
 */
export function validateItemOwnership(player, item, slotIndex = null) {
  const info = readItemBinding(item);
  if (!info) return { ok: false, reason: "Item inválido." };

  const cfg = UNIQUE_ITEM_CONFIG[info.itemKey];

  // If unbound (e.g. just crafted and immediately right-clicked before tick scan)
  if (!info.bound) {
    const pReg = ensurePlayerRegistry(player.id, player.name);
    if (pReg.items[info.itemKey]) {
      return {
        ok: false,
        reason: `${ADDON_PREFIX} §cVocê já possui §f${cfg.displayName} §cregistrado! Destrua o original para criar outro.`,
      };
    }
    const serial = makeSerial(player.id, info.itemKey);
    pReg.items[info.itemKey] = { serial, createdAt: Date.now() };
    saveRegistry();

    const boundStack = createBoundItemStack(item.typeId, player.id, player.name, info.itemKey, serial);
    setPlayerSelectedOrSlotItem(player, boundStack, slotIndex);
    player.sendMessage(`${ADDON_PREFIX} §f${cfg.displayName} §avinculado exclusivamente a §e${player.name}§a!`);
    return {
      ok: true,
      binding: { itemKey: info.itemKey, bound: true, ownerId: player.id, ownerName: player.name, serial },
    };
  }

  // Bound to someone else
  if (info.ownerId !== player.id) {
    return {
      ok: false,
      reason: `${ADDON_PREFIX} §cEste item pertence a §e${info.ownerName} §ce só pode ser usado pelo dono!`,
    };
  }

  // Serial invalidated (e.g. duplicated or superseded after destruction)
  if (!isRegisteredValid(info.ownerId, info.itemKey, info.serial)) {
    return {
      ok: false,
      reason: `${ADDON_PREFIX} §cEste exemplar de §f${cfg.displayName} §cnão corresponde ao seu registro atual.`,
    };
  }

  return { ok: true, binding: info };
}

function setPlayerSelectedOrSlotItem(player, newItem, slotIndex) {
  try {
    const inv = player.getComponent("minecraft:inventory")?.container;
    if (!inv) return;
    const idx = slotIndex !== null ? slotIndex : player.selectedSlotIndex;
    if (idx >= 0 && idx < inv.size) {
      inv.setItem(idx, newItem);
    }
  } catch {}
}

function giveOrDropRefund(player, recipeRefund) {
  try {
    if (String(player.getGameMode()).toLowerCase() === "creative") return;
  } catch {}

  const inv = player.getComponent("minecraft:inventory")?.container;
  for (const ing of recipeRefund) {
    const stack = new ItemStack(ing.id, ing.count);
    let leftover = stack;
    if (inv) {
      leftover = inv.addItem(stack);
    }
    if (leftover) {
      try {
        player.dimension.spawnItem(leftover, player.location);
      } catch {}
    }
  }
}

/**
 * Scan every online player's inventory + offhand to:
 * 1) Automatically bind newly crafted unique items if player has no registered one yet.
 * 2) Block & refund duplicate unbound copies if player already owns that item.
 * 3) Deliver pending destruction notices if player was offline when their item burned.
 */
export function tickInventoryRegistry() {
  const reg = getRegistry();

  for (const player of world.getAllPlayers()) {
    // Deliver pending offline notices
    const pReg = reg[player.id];
    if (pReg && Array.isArray(pReg.pendingNotices) && pReg.pendingNotices.length > 0) {
      for (const msg of pReg.pendingNotices) {
        player.sendMessage(msg);
      }
      pReg.pendingNotices = [];
      saveRegistry();
    }

    const inv = player.getComponent("minecraft:inventory")?.container;
    if (inv) {
      for (let i = 0; i < inv.size; i++) {
        const item = inv.getItem(i);
        if (!item) continue;
        processInventorySlot(player, item, (replacement) => inv.setItem(i, replacement));
      }
    }

    const eq = player.getComponent("minecraft:equippable");
    if (eq) {
      const offhand = eq.getEquipment(EquipmentSlot.Offhand);
      if (offhand) {
        processInventorySlot(player, offhand, (replacement) => eq.setEquipment(EquipmentSlot.Offhand, replacement));
      }
    }
  }
}

function processInventorySlot(player, item, setSlotFn) {
  const info = readItemBinding(item);
  if (!info) return;

  const cfg = UNIQUE_ITEM_CONFIG[info.itemKey];

  // Unbound item -> either register it for this player or reject+refund duplicate!
  if (!info.bound) {
    const pReg = ensurePlayerRegistry(player.id, player.name);
    if (pReg.items[info.itemKey]) {
      // Duplicate craft! Remove extra copy and refund ingredients
      setSlotFn(undefined);
      giveOrDropRefund(player, cfg.recipeRefund);
      player.sendMessage(
        `${ADDON_PREFIX} §cVocê já possui §f${cfg.displayName} §cregistrado! Os materiais foram devolvidos. Só é possível criar outro se o original for destruído.`
      );
      try {
        player.playSound("note.bass", { pitch: 0.6, volume: 0.8 });
      } catch {}
      return;
    }

    // First craft: bind exclusively to this player!
    const serial = makeSerial(player.id, info.itemKey);
    pReg.items[info.itemKey] = { serial, createdAt: Date.now() };
    saveRegistry();

    const baseTypeId = info.itemKey === "the_world" ? ITEM_IDS.THE_WORLD : cfg.itemId;
    const bound = createBoundItemStack(baseTypeId, player.id, player.name, info.itemKey, serial);
    setSlotFn(bound);
    player.sendMessage(
      `${ADDON_PREFIX} §f${cfg.displayName} §avinculado a §e${player.name}§a! Apenas você pode usá-lo.`
    );
    try {
      player.playSound("random.levelup", { pitch: 1.35, volume: 0.7 });
    } catch {}
    return;
  }

  // Bound item: keep owner display name up-to-date if owner changed name
  if (info.ownerId === player.id && info.ownerName !== player.name && isRegisteredValid(info.ownerId, info.itemKey, info.serial)) {
    const pReg = ensurePlayerRegistry(player.id, player.name);
    saveRegistry();
    const updated = createBoundItemStack(item.typeId, player.id, player.name, info.itemKey, info.serial);
    setSlotFn(updated);
  }
}

// ==============================================================================
// DROPPED ITEM TRACKING & STRICT DESTRUCTION DETECTION
// ==============================================================================

export function trackDroppedEntity(entity) {
  if (!entity || entity.typeId !== "minecraft:item") return;
  try {
    const itemComp = entity.getComponent("minecraft:item");
    const stack = itemComp?.itemStack;
    const info = readItemBinding(stack);
    if (!info || !info.bound) return;

    trackedDrops.set(entity.id, {
      entityId: entity.id,
      ownerId: info.ownerId,
      ownerName: info.ownerName,
      itemKey: info.itemKey,
      serial: info.serial,
      dimId: entity.dimension.id,
      lastLoc: { x: entity.location.x, y: entity.location.y, z: entity.location.z },
    });
  } catch {}
}

export function handleTrackedEntityBeforeRemove(entity) {
  if (!entity) return;
  const record = trackedDrops.get(entity.id);
  if (!record) return;

  // Capture final position right before entity disappears
  try {
    record.dimId = entity.dimension.id;
    record.lastLoc = { x: entity.location.x, y: entity.location.y, z: entity.location.z };
  } catch {}

  trackedDrops.delete(entity.id);

  // Schedule verification 3 ticks later to distinguish pickup/hopper from true destruction!
  pendingDestructions.push({
    ...record,
    checkAtTick: system.currentTick + 3,
  });
}

function serialExistsInContainer(container, serial) {
  if (!container) return false;
  for (let i = 0; i < container.size; i++) {
    const it = container.getItem(i);
    if (!it) continue;
    const info = readItemBinding(it);
    if (info && info.bound && info.serial === serial) {
      return true;
    }
  }
  return false;
}

function serialExistsAnywhereLoaded(serial, dimId, lastLoc) {
  // 1. Check all online players' inventories & offhand
  for (const p of world.getAllPlayers()) {
    const inv = p.getComponent("minecraft:inventory")?.container;
    if (serialExistsInContainer(inv, serial)) return true;
    const eq = p.getComponent("minecraft:equippable");
    if (eq) {
      const off = eq.getEquipment(EquipmentSlot.Offhand);
      const offInfo = readItemBinding(off);
      if (offInfo && offInfo.bound && offInfo.serial === serial) return true;
    }
  }

  // 2. Check all loaded minecraft:item entities across ALL 3 dimensions (catches cross-dimensional teleports!)
  for (const dId of DIMENSION_IDS) {
    try {
      const d = world.getDimension(dId);
      for (const itemEnt of d.getEntities({ type: "minecraft:item" })) {
        const st = itemEnt.getComponent("minecraft:item")?.itemStack;
        const info = readItemBinding(st);
        if (info && info.bound && info.serial === serial) return true;
      }
    } catch {}
  }

  // 3. Check nearby blocks (hoppers/chests/vanilla portals) and entities (minecarts/mobs) near lastLoc
  try {
    const dim = world.getDimension(dimId);
    const nearby = dim.getEntities({ location: lastLoc, maxDistance: 6 });
    for (const ent of nearby) {
      if (ent.typeId === "minecraft:item") {
        const st = ent.getComponent("minecraft:item")?.itemStack;
        const info = readItemBinding(st);
        if (info && info.bound && info.serial === serial) return true;
      } else {
        const inv = ent.getComponent("minecraft:inventory")?.container;
        if (serialExistsInContainer(inv, serial)) return true;
        const eq = ent.getComponent("minecraft:equippable");
        if (eq) {
          for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
            const st = eq.getEquipment(slot);
            const info = readItemBinding(st);
            if (info && info.bound && info.serial === serial) return true;
          }
        }
      }
    }

    const bx = Math.floor(lastLoc.x);
    const by = Math.floor(lastLoc.y);
    const bz = Math.floor(lastLoc.z);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const blk = dim.getBlock({ x: bx + dx, y: by + dy, z: bz + dz });
          if (!blk) continue;
          // If item disappeared inside/adjacent to a vanilla Nether/End portal, it traveled dimensions!
          if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && Math.abs(dz) <= 1) {
            const bId = blk.typeId;
            if (bId === "minecraft:portal" || bId === "minecraft:end_portal" || bId === "minecraft:end_gateway") {
              return true;
            }
          }
          const bInv = blk.getComponent("minecraft:inventory")?.container;
          if (serialExistsInContainer(bInv, serial)) return true;
        }
      }
    }
  } catch {
    // If chunk unloaded right as entity was removed, it was UNLOADED, not destroyed!
    return true;
  }

  return false;
}

function isChunkStillLoaded(dimId, loc) {
  try {
    const dim = world.getDimension(dimId);
    const bounds = DIMENSION_Y_BOUNDS[dimId] || { min: -60, max: 255 };
    const safeY = Math.max(bounds.min, Math.min(bounds.max, Math.floor(loc.y)));
    const blk = dim.getBlock({ x: Math.floor(loc.x), y: safeY, z: Math.floor(loc.z) });
    return blk !== undefined;
  } catch {
    return false;
  }
}

export function tickDroppedItemTracker() {
  // 1. Refresh positions of currently tracked drops & detect any loaded drops we missed on reload
  if (system.currentTick % 10 === 0) {
    for (const dimId of DIMENSION_IDS) {
      try {
        const dim = world.getDimension(dimId);
        for (const ent of dim.getEntities({ type: "minecraft:item" })) {
          trackDroppedEntity(ent);
        }
      } catch {}
    }
  } else {
    // Keep lastLoc fresh for tracked drops and catch any disappearance missed by entityRemove
    for (const [entId, rec] of Array.from(trackedDrops.entries())) {
      try {
        const ent = world.getEntity(entId);
        if (isValidEnt(ent)) {
          rec.dimId = ent.dimension.id;
          rec.lastLoc = { x: ent.location.x, y: ent.location.y, z: ent.location.z };
        } else {
          trackedDrops.delete(entId);
          pendingDestructions.push({
            ...rec,
            checkAtTick: system.currentTick + 3,
          });
        }
      } catch {
        trackedDrops.delete(entId);
        pendingDestructions.push({
          ...rec,
          checkAtTick: system.currentTick + 3,
        });
      }
    }
  }

  // 2. Process pending destruction checks
  const now = system.currentTick;
  for (let i = pendingDestructions.length - 1; i >= 0; i--) {
    const item = pendingDestructions[i];
    if (now < item.checkAtTick) continue;
    pendingDestructions.splice(i, 1);

    // If the chunk was simply unloaded (player walked away), do NOT mark destroyed!
    const bounds = DIMENSION_Y_BOUNDS[item.dimId] || { min: -64, max: 320 };
    const fellIntoVoid = item.lastLoc.y < bounds.min - 4;
    if (!fellIntoVoid && !isChunkStillLoaded(item.dimId, item.lastLoc)) {
      continue;
    }

    // If serial still exists in any player, hopper, mob, or drop, it was picked up — NOT destroyed!
    if (serialExistsAnywhereLoaded(item.serial, item.dimId, item.lastLoc)) {
      continue;
    }

    // Confirmed DESTROYED! Free the owner's strict registration slot!
    const reg = getRegistry();
    const pReg = reg[item.ownerId];
    if (!pReg || !pReg.items || !pReg.items[item.itemKey]) continue;
    if (pReg.items[item.itemKey].serial !== item.serial) continue;

    delete pReg.items[item.itemKey];
    const cfg = UNIQUE_ITEM_CONFIG[item.itemKey];
    const notice = `${ADDON_PREFIX} §cSeu item §f${cfg.displayName} §cfoi destruído! §aSeu registro foi liberado — você já pode craftar outro.`;

    const ownerPlayer = world.getAllPlayers().find((p) => p.id === item.ownerId);
    if (ownerPlayer) {
      ownerPlayer.sendMessage(notice);
      try {
        ownerPlayer.playSound("random.break", { pitch: 0.8, volume: 0.9 });
      } catch {}
    } else {
      if (!Array.isArray(pReg.pendingNotices)) pReg.pendingNotices = [];
      pReg.pendingNotices.push(notice);
    }
    saveRegistry();
  }
}

/**
 * Helper: find if `player` currently holds their OWN valid bound The World in inventory or offhand.
 * Returns { found: boolean, slotType: "inv"|"offhand", slotIndex: number, item: ItemStack, binding: object } | null
 */
export function findOwnedTheWorldInPlayer(player) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) {
    for (let i = 0; i < inv.size; i++) {
      const it = inv.getItem(i);
      if (!it) continue;
      if (it.typeId !== ITEM_IDS.THE_WORLD && it.typeId !== ITEM_IDS.THE_WORLD_ACTIVE) continue;
      const info = readItemBinding(it);
      if (info && info.bound && info.ownerId === player.id && isRegisteredValid(info.ownerId, "the_world", info.serial)) {
        return { found: true, slotType: "inv", slotIndex: i, item: it, binding: info };
      }
    }
  }
  const eq = player.getComponent("minecraft:equippable");
  if (eq) {
    const off = eq.getEquipment(EquipmentSlot.Offhand);
    if (off && (off.typeId === ITEM_IDS.THE_WORLD || off.typeId === ITEM_IDS.THE_WORLD_ACTIVE)) {
      const info = readItemBinding(off);
      if (info && info.bound && info.ownerId === player.id && isRegisteredValid(info.ownerId, "the_world", info.serial)) {
        return { found: true, slotType: "offhand", slotIndex: -1, item: off, binding: info };
      }
    }
  }
  return null;
}

/**
 * Visually transform a player's owned The World between normal (`the_world`) and glowing active (`the_world_active`).
 */
export function setPlayerTheWorldVisualState(player, active) {
  const targetTypeId = active ? ITEM_IDS.THE_WORLD_ACTIVE : ITEM_IDS.THE_WORLD;
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) {
    for (let i = 0; i < inv.size; i++) {
      const it = inv.getItem(i);
      if (!it) continue;
      if (it.typeId !== ITEM_IDS.THE_WORLD && it.typeId !== ITEM_IDS.THE_WORLD_ACTIVE) continue;
      if (it.typeId === targetTypeId) continue;
      const info = readItemBinding(it);
      if (info && info.bound && info.ownerId === player.id) {
        const swapped = createBoundItemStack(targetTypeId, info.ownerId, player.name, "the_world", info.serial);
        inv.setItem(i, swapped);
      }
    }
  }
  const eq = player.getComponent("minecraft:equippable");
  if (eq) {
    const off = eq.getEquipment(EquipmentSlot.Offhand);
    if (off && (off.typeId === ITEM_IDS.THE_WORLD || off.typeId === ITEM_IDS.THE_WORLD_ACTIVE) && off.typeId !== targetTypeId) {
      const info = readItemBinding(off);
      if (info && info.bound && info.ownerId === player.id) {
        const swapped = createBoundItemStack(targetTypeId, info.ownerId, player.name, "the_world", info.serial);
        eq.setEquipment(EquipmentSlot.Offhand, swapped);
      }
    }
  }
}

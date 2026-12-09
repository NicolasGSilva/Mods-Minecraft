import { world, system } from "@minecraft/server";
import { CONFIG } from "./config.js";
import {
  getVaultSlot,
  setVaultSlot,
  serializeItem,
  deserializeItem,
} from "./storage.js";

// coupleId -> { entity, ownerId, partnerId, slots, expiresAtTick }
const activeVaults = new Map();

function saveEntityToStorage(coupleId, entity, slots) {
  try {
    if (!entity || !entity.isValid()) return;
    const inv = entity.getComponent("minecraft:inventory");
    if (!inv || !inv.container) return;
    const container = inv.container;
    const size = Math.min(slots, container.size);
    for (let i = 0; i < size; i++) {
      const item = container.getItem(i);
      const serialized = serializeItem(item);
      setVaultSlot(coupleId, i, serialized);
    }
  } catch {}
}

function loadStorageToEntity(coupleId, entity, slots) {
  try {
    const inv = entity.getComponent("minecraft:inventory");
    if (!inv || !inv.container) return;
    const container = inv.container;
    const size = Math.min(slots, container.size);
    for (let i = 0; i < size; i++) {
      const saved = getVaultSlot(coupleId, i);
      if (saved) {
        const item = deserializeItem(saved);
        container.setItem(i, item || undefined);
      } else {
        container.setItem(i, undefined);
      }
    }
  } catch {}
}

function clearAndRemoveEntity(entity) {
  try {
    if (!entity || !entity.isValid()) return;
    const inv = entity.getComponent("minecraft:inventory");
    if (inv && inv.container) {
      for (let i = 0; i < inv.container.size; i++) {
        inv.container.setItem(i, undefined);
      }
    }
    entity.remove();
  } catch {}
}

export function closeCoupleVault(coupleId, notifyPlayer = null) {
  const entry = activeVaults.get(coupleId);
  if (!entry) return false;
  saveEntityToStorage(coupleId, entry.entity, entry.slots);
  clearAndRemoveEntity(entry.entity);
  activeVaults.delete(coupleId);
  if (notifyPlayer) {
    try {
      notifyPlayer.sendMessage("§d[Anéis] §fInventário do Casal salvo e fechado com segurança.");
    } catch {}
  }
  return true;
}

export function isVaultOpenForCouple(coupleId) {
  const entry = activeVaults.get(coupleId);
  if (!entry) return false;
  if (!entry.entity || !entry.entity.isValid()) {
    activeVaults.delete(coupleId);
    return false;
  }
  return true;
}

export function getVaultOwnerInfo(entityId) {
  for (const [coupleId, entry] of activeVaults.entries()) {
    if (entry.entity && entry.entity.isValid() && entry.entity.id === entityId) {
      return { coupleId, ...entry };
    }
  }
  return null;
}

export function openCoupleVault(player, rel, slots) {
  const coupleId = rel.coupleId;
  const existing = activeVaults.get(coupleId);

  if (existing && existing.entity && existing.entity.isValid()) {
    if (existing.ownerId !== player.id) {
      player.sendMessage("§e[Anéis] §cSeu parceiro está usando o Inventário do Casal agora. Aguarde um instante!");
      return false;
    }
    // Fecha o anterior antes de abrir um novo na posição atual
    closeCoupleVault(coupleId);
  }

  const viewDir = player.getViewDirection();
  const loc = player.location;
  const spawnLoc = {
    x: loc.x + viewDir.x * 1.6,
    y: loc.y + 0.7,
    z: loc.z + viewDir.z * 1.6,
  };

  const entityType = slots >= 27 ? "aneis:bau_casal_27" : "aneis:bau_casal_18";
  let entity;
  try {
    entity = player.dimension.spawnEntity(entityType, spawnLoc);
  } catch {
    player.sendMessage("§c[Anéis] Não foi possível invocar o Inventário do Casal aqui. Tente em um local mais aberto.");
    return false;
  }

  entity.nameTag = `§d❤ Inventário do Casal §7(${slots} slots)`;
  loadStorageToEntity(coupleId, entity, slots);

  activeVaults.set(coupleId, {
    entity,
    ownerId: player.id,
    partnerId: rel.partnerId,
    slots,
    expiresAtTick: system.currentTick + CONFIG.VAULT_TIMEOUT_TICKS,
  });

  try {
    player.playSound("block.enderchest.open");
  } catch {}

  player.sendMessage(
    `§d[Anéis] §aInventário do Casal (${slots} slots) invocado à sua frente! Clique/toque no cofre mágico para abrir.`
  );
  return true;
}

export function tickVaults() {
  const now = system.currentTick;
  for (const [coupleId, entry] of activeVaults.entries()) {
    const { entity, ownerId, slots, expiresAtTick } = entry;
    if (!entity || !entity.isValid()) {
      activeVaults.delete(coupleId);
      continue;
    }

    // Sempre sincroniza os itens para o armazenamento persistente
    saveEntityToStorage(coupleId, entity, slots);

    const owner = world.getAllPlayers().find((p) => p.id === ownerId);
    let shouldClose = false;

    if (!owner || !owner.isValid()) {
      shouldClose = true;
    } else if (owner.dimension.id !== entity.dimension.id) {
      shouldClose = true;
    } else if (now >= expiresAtTick) {
      shouldClose = true;
    } else {
      const dx = owner.location.x - entity.location.x;
      const dy = owner.location.y - entity.location.y;
      const dz = owner.location.z - entity.location.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > CONFIG.VAULT_MAX_DISTANCE) {
        shouldClose = true;
      }
    }

    if (shouldClose) {
      closeCoupleVault(coupleId, owner || null);
    }
  }
}

export function cleanupOrphanVaults() {
  const dims = ["overworld", "nether", "the_end"];
  for (const dimName of dims) {
    try {
      const dim = world.getDimension(dimName);
      for (const type of ["aneis:bau_casal_18", "aneis:bau_casal_27"]) {
        const entities = dim.getEntities({ type });
        for (const e of entities) {
          clearAndRemoveEntity(e);
        }
      }
    } catch {}
  }
}

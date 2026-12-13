// Space-Control v1.0.0 - Persistent DynamicProperties Storage
import { world } from "@minecraft/server";
import { WORLD_DP } from "./config.js";

const CHUNK_SIZE = 28000;

function saveChunkedJson(baseKey, obj) {
  try {
    const raw = JSON.stringify(obj);
    const oldCount = Number(world.getDynamicProperty(`${baseKey}_n`) ?? 0);
    const chunks = [];
    for (let i = 0; i < raw.length; i += CHUNK_SIZE) {
      chunks.push(raw.slice(i, i + CHUNK_SIZE));
    }
    for (let i = 0; i < chunks.length; i++) {
      world.setDynamicProperty(`${baseKey}_${i}`, chunks[i]);
    }
    for (let i = chunks.length; i < oldCount; i++) {
      world.setDynamicProperty(`${baseKey}_${i}`, undefined);
    }
    world.setDynamicProperty(`${baseKey}_n`, chunks.length);
  } catch {
    // Ignore transient storage errors during shutdown
  }
}

function loadChunkedJson(baseKey, fallback) {
  try {
    const count = Number(world.getDynamicProperty(`${baseKey}_n`) ?? 0);
    if (count <= 0) return fallback;
    let raw = "";
    for (let i = 0; i < count; i++) {
      const part = world.getDynamicProperty(`${baseKey}_${i}`);
      if (typeof part !== "string") return fallback;
      raw += part;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

// --- Cached In-Memory State (synced to DynamicProperties on mutation) ---
let registryCache = null;
let portalsCache = null;

/**
 * Registry schema:
 * {
 *   [playerId]: {
 *     ownerName: string,
 *     items: {
 *       [itemKey]: { serial: string, createdAt: number }
 *     },
 *     pendingNotices: string[]
 *   }
 * }
 */
export function getRegistry() {
  if (!registryCache) {
    registryCache = loadChunkedJson(WORLD_DP.REGISTRY, {});
  }
  return registryCache;
}

export function saveRegistry() {
  if (registryCache) {
    saveChunkedJson(WORLD_DP.REGISTRY, registryCache);
  }
}

/**
 * Portals schema:
 * {
 *   ["${playerId}:${gunKey}"]: {
 *     ownerId: string,
 *     ownerName: string,
 *     gunKey: string,
 *     entry: PortalRecord | null,
 *     exit: PortalRecord | null
 *   }
 * }
 *
 * PortalRecord:
 * {
 *   uid: string,
 *   slot: "entry" | "exit",
 *   color: string,
 *   colorEvent: string,
 *   dimensionId: string,
 *   orientation: "vertical" | "horizontal",
 *   pos: { x, y, z },         // visual entity location
 *   center: { x, y, z },      // trigger center location
 *   exitPos: { x, y, z },     // safe teleport destination
 *   normal: { x, y, z },      // outward facing unit vector
 *   yaw: number,              // visual entity yaw
 *   exitYaw: number,          // player exit yaw
 *   isMidAir: boolean,
 *   entityId: string | null
 * }
 */
export function getPortalsStore() {
  if (!portalsCache) {
    portalsCache = loadChunkedJson(WORLD_DP.PORTALS, {});
  }
  return portalsCache;
}

export function savePortalsStore() {
  if (portalsCache) {
    saveChunkedJson(WORLD_DP.PORTALS, portalsCache);
  }
}

// Backup of game rules while The World is active (for crash/reload recovery)
export function saveRulesBackup(backup) {
  try {
    world.setDynamicProperty(WORLD_DP.RULES_BACKUP, backup ? JSON.stringify(backup) : undefined);
  } catch {}
}

export function loadRulesBackup() {
  try {
    const raw = world.getDynamicProperty(WORLD_DP.RULES_BACKUP);
    if (typeof raw === "string" && raw.length > 0) {
      return JSON.parse(raw);
    }
  } catch {}
  return null;
}

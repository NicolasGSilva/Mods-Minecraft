import { world, system, ItemStack, BlockPermutation } from "@minecraft/server";
import { getConfig, VEIN_MINER_PICKAXES, ORE_CONFIG } from "./config.js";
import {
  randInt,
  isCreative,
  getEnchantLevel,
  applyDurabilityDamage,
  setMainhandItem,
  isAxe,
  isNaturalLog,
  isNaturalLeaf,
} from "./utils.js";

const MAX_TREE_LOGS = 128;
const MAX_VEIN_ORES = 64;

// Fila de queda rápida de folhas: [{ dimensionId, x, y, z, readyAtTick }]
const leafDecayQueue = [];
const leafDecaySeen = new Set();

let airPerm = null;
function getAirPerm() {
  if (!airPerm) airPerm = BlockPermutation.resolve("minecraft:air");
  return airPerm;
}

function coordKey(x, y, z) {
  return `${x},${y},${z}`;
}

/**
 * Calcula quantidade de drop aplicando a fórmula oficial do Minecraft para Fortuna.
 */
function calculateOreDropCount(oreInfo, fortuneLevel) {
  const base = randInt(oreInfo.min, oreInfo.max);
  if (fortuneLevel <= 0 || oreInfo.fortune === "none") return base;

  if (oreInfo.fortune === "uniform") {
    // Redstone: adiciona 0..fortuneLevel
    return base + randInt(0, fortuneLevel);
  }

  // Padrão (carvão, ferro, cobre, ouro, lápis, diamante, esmeralda, quartzo):
  // Chance 2/(L+2) de multiplicar por 1; cada multiplicador de 2 até L+1 tem chance 1/(L+2)
  const roll = Math.floor(Math.random() * (fortuneLevel + 2)) - 1;
  const multiplier = roll < 0 ? 1 : roll + 1;
  return base * multiplier;
}

/**
 * Enfileira folhas naturais ao redor da árvore derrubada para decair rapidamente.
 */
function enqueueFastLeafDecay(dimension, logPositions) {
  const dimId = dimension.id;
  const now = system.currentTick;

  // Encontra bounding box da copa (com margem de 4 blocos nas laterais e topo)
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (const p of logPositions) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  minX -= 4; maxX += 4;
  minY -= 1; maxY += 4;
  minZ -= 4; maxZ += 4;

  // Limite de segurança de volume para evitar lag em árvores gigantes
  const maxLeaves = 220;
  let queued = 0;

  for (let y = maxY; y >= minY && queued < maxLeaves; y--) {
    for (let x = minX; x <= maxX && queued < maxLeaves; x++) {
      for (let z = minZ; z <= maxZ && queued < maxLeaves; z++) {
        const key = `${dimId}:${x},${y},${z}`;
        if (leafDecaySeen.has(key)) continue;

        let block;
        try {
          block = dimension.getBlock({ x, y, z });
        } catch {
          continue;
        }
        if (!block || !isNaturalLeaf(block)) continue;

        // Confirma que não há outro tronco vivo encostado (para não destruir folhas de uma árvore vizinha)
        let nearOtherLog = false;
        for (let dx = -2; dx <= 2 && !nearOtherLog; dx++) {
          for (let dy = -2; dy <= 2 && !nearOtherLog; dy++) {
            for (let dz = -2; dz <= 2 && !nearOtherLog; dz++) {
              if (dx === 0 && dy === 0 && dz === 0) continue;
              try {
                const nb = dimension.getBlock({ x: x + dx, y: y + dy, z: z + dz });
                if (nb && isNaturalLog(nb.typeId)) nearOtherLog = true;
              } catch {
                // ignora
              }
            }
          }
        }
        if (nearOtherLog) continue;

        leafDecaySeen.add(key);
        leafDecayQueue.push({
          dimensionId: dimId,
          x,
          y,
          z,
          key,
          readyAtTick: now + randInt(6, 45),
        });
        queued++;
      }
    }
  }
}

/**
 * Processa a fila de queda rápida de folhas (chamado a cada poucos ticks).
 */
export function tickFastLeafDecay() {
  if (leafDecayQueue.length === 0) return;

  const now = system.currentTick;
  let processed = 0;
  const maxPerTick = 5;

  for (let i = leafDecayQueue.length - 1; i >= 0 && processed < maxPerTick; i--) {
    const entry = leafDecayQueue[i];
    if (entry.readyAtTick > now) continue;

    leafDecayQueue.splice(i, 1);
    leafDecaySeen.delete(entry.key);
    processed++;

    try {
      const dim = world.getDimension(entry.dimensionId);
      const block = dim.getBlock({ x: entry.x, y: entry.y, z: entry.z });
      if (block && isNaturalLeaf(block)) {
        dim.runCommand(`setblock ${entry.x} ${entry.y} ${entry.z} air destroy`);
      }
    } catch {
      // ignora chunk descarregado
    }
  }
}

/**
 * Executa o Tree Capitator quando o jogador quebra um tronco natural com um machado.
 * Retorna `{ toolBroken: boolean, toolTypeId: string | null }` para integração com Auto-Refill/Durabilidade.
 */
export function handleTreeCapitator(player, originLoc, brokenTypeId, toolAfterBreak) {
  const cfg = getConfig();
  if (!cfg.treeCapitator) return { handled: false };
  if (player.isSneaking) return { handled: false };
  if (!isNaturalLog(brokenTypeId)) return { handled: false };
  if (!isAxe(toolAfterBreak)) return { handled: false };

  const dim = player.dimension;
  const visited = new Set([coordKey(originLoc.x, originLoc.y, originLoc.z)]);
  const queue = [{ x: originLoc.x, y: originLoc.y, z: originLoc.z }];
  const logsToBreak = [];
  let naturalLeafCount = 0;

  while (queue.length > 0 && logsToBreak.length < MAX_TREE_LOGS) {
    const cur = queue.shift();

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const nz = cur.z + dz;
          const k = coordKey(nx, ny, nz);
          if (visited.has(k)) continue;

          let nb;
          try {
            nb = dim.getBlock({ x: nx, y: ny, z: nz });
          } catch {
            continue;
          }
          if (!nb) continue;

          if (nb.typeId === brokenTypeId) {
            visited.add(k);
            const pos = { x: nx, y: ny, z: nz };
            logsToBreak.push(pos);
            queue.push(pos);
            if (logsToBreak.length >= MAX_TREE_LOGS) break;
          } else if (naturalLeafCount < 3 && isNaturalLeaf(nb)) {
            naturalLeafCount++;
          }
        }
      }
    }
  }

  // Exige pelo menos 2 folhas naturais conectadas (protege construções de madeira!)
  if (logsToBreak.length === 0 || naturalLeafCount < 2) {
    return { handled: false };
  }

  let currentTool = toolAfterBreak;
  const creative = isCreative(player);
  const brokenPositions = [{ x: originLoc.x, y: originLoc.y, z: originLoc.z }];
  let toolBroken = false;

  for (const pos of logsToBreak) {
    if (!creative && !currentTool) break;

    try {
      dim.runCommand(`setblock ${pos.x} ${pos.y} ${pos.z} air destroy`);
      brokenPositions.push(pos);
    } catch {
      continue;
    }

    if (!creative && currentTool) {
      const res = applyDurabilityDamage(currentTool, 1, false, player);
      currentTool = res.item;
      if (res.broken) {
        toolBroken = true;
        break;
      }
    }
  }

  if (!creative) {
    setMainhandItem(player, currentTool);
    if (toolBroken) {
      try {
        player.playSound("random.break", { volume: 1.0, pitch: 1.0 });
      } catch {
        // ignora
      }
    }
  }

  if (cfg.fastLeafDecay && brokenPositions.length > 1) {
    enqueueFastLeafDecay(dim, brokenPositions);
  }

  return {
    handled: true,
    toolBroken,
    toolTypeId: toolAfterBreak.typeId,
    updatedTool: currentTool,
  };
}

/**
 * Executa o Vein Miner quando o jogador agacha e quebra um minério com picareta de Diamante ou Netherite.
 */
export function handleVeinMiner(player, originLoc, brokenTypeId, toolAfterBreak) {
  const cfg = getConfig();
  if (!cfg.veinMiner) return { handled: false };
  if (!player.isSneaking) return { handled: false };
  if (!toolAfterBreak || !VEIN_MINER_PICKAXES.has(toolAfterBreak.typeId)) return { handled: false };

  const originOre = ORE_CONFIG[brokenTypeId];
  if (!originOre) return { handled: false };

  const dim = player.dimension;
  const targetGroup = originOre.group;
  const visited = new Set([coordKey(originLoc.x, originLoc.y, originLoc.z)]);
  const queue = [{ x: originLoc.x, y: originLoc.y, z: originLoc.z }];
  const oresToBreak = [];

  while (queue.length > 0 && oresToBreak.length < MAX_VEIN_ORES) {
    const cur = queue.shift();

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const nz = cur.z + dz;
          const k = coordKey(nx, ny, nz);
          if (visited.has(k)) continue;

          let nb;
          try {
            nb = dim.getBlock({ x: nx, y: ny, z: nz });
          } catch {
            continue;
          }
          if (!nb) continue;

          const nbOre = ORE_CONFIG[nb.typeId];
          if (nbOre && nbOre.group === targetGroup) {
            visited.add(k);
            const entry = { x: nx, y: ny, z: nz, typeId: nb.typeId, oreInfo: nbOre };
            oresToBreak.push(entry);
            queue.push(entry);
            if (oresToBreak.length >= MAX_VEIN_ORES) break;
          }
        }
      }
    }
  }

  if (oresToBreak.length === 0) return { handled: false };

  const creative = isCreative(player);
  const silkTouch = getEnchantLevel(toolAfterBreak, "silk_touch") > 0;
  const fortuneLevel = getEnchantLevel(toolAfterBreak, "fortune");
  let currentTool = toolAfterBreak;
  let toolBroken = false;
  let totalXp = 0;

  for (const entry of oresToBreak) {
    if (!creative && !currentTool) break;

    try {
      const block = dim.getBlock({ x: entry.x, y: entry.y, z: entry.z });
      if (!block) continue;
      block.setPermutation(getAirPerm());

      if (!creative) {
        const dropLoc = { x: entry.x + 0.5, y: entry.y + 0.5, z: entry.z + 0.5 };
        if (silkTouch) {
          const silkId = entry.oreInfo.silkDrop || entry.typeId;
          dim.spawnItem(new ItemStack(silkId, 1), dropLoc);
        } else {
          const count = calculateOreDropCount(entry.oreInfo, fortuneLevel);
          if (count > 0) {
            // Divide em stacks de até 64 caso Fortuna dê muito drop
            let rem = count;
            while (rem > 0) {
              const stackAmt = Math.min(64, rem);
              dim.spawnItem(new ItemStack(entry.oreInfo.drop, stackAmt), dropLoc);
              rem -= stackAmt;
            }
          }
          if (entry.oreInfo.xpMax > 0) {
            totalXp += randInt(entry.oreInfo.xpMin, entry.oreInfo.xpMax);
          }
        }
      }
    } catch {
      continue;
    }

    if (!creative && currentTool) {
      const res = applyDurabilityDamage(currentTool, 1, false, player);
      currentTool = res.item;
      if (res.broken) {
        toolBroken = true;
        break;
      }
    }
  }

  // Spawna XP acumulado no local do bloco original (evita excesso de entidades xp_orb)
  if (!creative && totalXp > 0) {
    const orbs = Math.min(12, Math.max(1, Math.ceil(totalXp / 3)));
    const xpLoc = { x: originLoc.x + 0.5, y: originLoc.y + 0.5, z: originLoc.z + 0.5 };
    for (let i = 0; i < orbs; i++) {
      try {
        dim.spawnEntity("minecraft:xp_orb", xpLoc);
      } catch {
        break;
      }
    }
  }

  if (!creative) {
    setMainhandItem(player, currentTool);
    if (toolBroken) {
      try {
        player.playSound("random.break", { volume: 1.0, pitch: 1.0 });
      } catch {
        // ignora
      }
    }
  }

  return {
    handled: true,
    toolBroken,
    toolTypeId: toolAfterBreak.typeId,
    updatedTool: currentTool,
  };
}

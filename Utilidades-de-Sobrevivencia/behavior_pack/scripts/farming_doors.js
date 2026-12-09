import { system, ItemStack, BlockPermutation } from "@minecraft/server";
import { getConfig, CROP_CONFIG } from "./config.js";
import {
  randInt,
  isCreative,
  getEnchantLevel,
  applyDurabilityDamage,
  setMainhandItem,
  isHoe,
} from "./utils.js";

/**
 * Tenta realizar colheita + replantio com 1 clique (apenas quando segurando foice/enxada).
 * Chamado dentro de `world.beforeEvents.playerInteractWithBlock` (quando `isFirstEvent === true`).
 * Retorna true se o bloco for uma plantação madura válida e o evento deve ser cancelado.
 */
export function tryHoeHarvest(player, block, itemStack, onToolUpdated) {
  const cfg = getConfig();
  if (!cfg.hoeHarvest) return false;
  if (!isHoe(itemStack)) return false;

  const crop = CROP_CONFIG[block.typeId];
  if (!crop) return false;

  let currentAge;
  try {
    currentAge = block.permutation.getState(crop.state);
  } catch {
    return false;
  }

  if (currentAge !== crop.maxAge) return false;

  const blockLoc = { x: block.location.x, y: block.location.y, z: block.location.z };
  const blockTypeId = block.typeId;
  const dim = block.dimension;
  const savedStates = {};
  if (crop.preserveStates) {
    for (const st of crop.preserveStates) {
      try {
        savedStates[st] = block.permutation.getState(st);
      } catch {
        // ignora
      }
    }
  }

  system.run(() => {
    try {
      const targetBlock = dim.getBlock(blockLoc);
      if (!targetBlock || targetBlock.typeId !== blockTypeId) return;

      // Reseta plantação para estágio 0 (replantada)
      const resetStates = { ...savedStates, [crop.state]: 0 };
      targetBlock.setPermutation(BlockPermutation.resolve(blockTypeId, resetStates));

      const dropLoc = { x: blockLoc.x + 0.5, y: blockLoc.y + 0.4, z: blockLoc.z + 0.5 };
      const fortune = getEnchantLevel(itemStack, "fortune");

      // Drop principal (com bônus de Fortuna em cenoura/batata/fungo do Nether)
      let cropCount = randInt(crop.cropMin, crop.cropMax);
      if (fortune > 0 && crop.cropMax > 1) {
        cropCount += randInt(0, fortune);
      }
      if (cropCount > 0) {
        dim.spawnItem(new ItemStack(crop.cropDrop, cropCount), dropLoc);
      }

      // Drop de sementes extras (trigo / beterraba)
      if (crop.seedDrop) {
        let seedCount = randInt(crop.seedMin, crop.seedMax + fortune);
        if (seedCount > 0) {
          dim.spawnItem(new ItemStack(crop.seedDrop, seedCount), dropLoc);
        }
      }

      // Drop bônus (batata venenosa)
      if (crop.bonusDrop && Math.random() < (crop.bonusChance || 0)) {
        dim.spawnItem(new ItemStack(crop.bonusDrop, 1), dropLoc);
      }

      // Som de colheita
      try {
        dim.playSound("dig.grass", dropLoc, { volume: 0.7, pitch: 1.15 });
      } catch {
        // ignora
      }

      // Aplica 1 de desgaste na foice/enxada (respeitando Inquebrável)
      if (!isCreative(player)) {
        const res = applyDurabilityDamage(itemStack, 1, false, player);
        setMainhandItem(player, res.item);
        if (res.broken) {
          try {
            player.playSound("random.break", { volume: 1.0, pitch: 1.0 });
          } catch {
            // ignora
          }
        }
        if (typeof onToolUpdated === "function") {
          onToolUpdated(player, res.item, res.broken ? itemStack.typeId : null);
        }
      }
    } catch {
      // ignora
    }
  });

  return true;
}

/**
 * Sincroniza portas duplas adjacentes ao abrir ou fechar uma delas manualmente.
 * Chamado em `world.afterEvents.playerInteractWithBlock`.
 */
export function handleDoubleDoors(block) {
  const cfg = getConfig();
  if (!cfg.doubleDoors) return;
  if (!block) return;

  const id = block.typeId;
  if (!id.endsWith("_door") || id === "minecraft:iron_door") return;

  let perm;
  try {
    perm = block.permutation;
  } catch {
    return;
  }

  let openBit, direction, hingeBit, upperBit;
  try {
    openBit = perm.getState("open_bit");
    direction = perm.getState("direction");
    hingeBit = perm.getState("door_hinge_bit");
    upperBit = perm.getState("upper_block_bit");
  } catch {
    return;
  }

  if (openBit === undefined || direction === undefined || hingeBit === undefined) return;

  const dim = block.dimension;
  const loc = block.location;
  // Normaliza para a metade inferior da porta para ler o hingeBit de forma confiável
  const baseY = upperBit ? loc.y - 1 : loc.y;
  const baseBlock = upperBit ? dim.getBlock({ x: loc.x, y: baseY, z: loc.z }) : block;
  if (!baseBlock || baseBlock.typeId !== id) return;

  let baseHinge;
  let baseDir;
  let baseOpen;
  try {
    baseHinge = baseBlock.permutation.getState("door_hinge_bit");
    baseDir = baseBlock.permutation.getState("direction");
    baseOpen = baseBlock.permutation.getState("open_bit");
  } catch {
    return;
  }

  // Checa os 4 vizinhos horizontais procurando a porta gêmea com mesma direção e dobradiça oposta
  const offsets = [
    { dx: 1, dz: 0 },
    { dx: -1, dz: 0 },
    { dx: 0, dz: 1 },
    { dx: 0, dz: -1 },
  ];

  for (const { dx, dz } of offsets) {
    let nbLower;
    try {
      nbLower = dim.getBlock({ x: loc.x + dx, y: baseY, z: loc.z + dz });
    } catch {
      continue;
    }
    if (!nbLower || nbLower.typeId !== id) continue;

    let nbDir, nbHinge, nbOpen, nbUpper;
    try {
      nbDir = nbLower.permutation.getState("direction");
      nbHinge = nbLower.permutation.getState("door_hinge_bit");
      nbOpen = nbLower.permutation.getState("open_bit");
      nbUpper = nbLower.permutation.getState("upper_block_bit");
    } catch {
      continue;
    }

    if (nbUpper) continue;
    if (nbDir !== baseDir) continue;
    if (nbHinge === baseHinge) continue;
    if (nbOpen === baseOpen) continue;

    // Sincroniza a metade inferior e superior da porta gêmea
    try {
      nbLower.setPermutation(nbLower.permutation.withState("open_bit", baseOpen));
      const nbTop = dim.getBlock({ x: loc.x + dx, y: baseY + 1, z: loc.z + dz });
      if (nbTop && nbTop.typeId === id) {
        nbTop.setPermutation(nbTop.permutation.withState("open_bit", baseOpen));
      }
    } catch {
      // ignora
    }
    break;
  }
}

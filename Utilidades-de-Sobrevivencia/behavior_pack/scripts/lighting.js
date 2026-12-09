import { world, system, EquipmentSlot, BlockPermutation } from "@minecraft/server";
import { getConfig, getLightItemInfo } from "./config.js";

// Cache de BlockPermutations de luz (suporta 1.21.20+ flattened e 1.21.0-1.21.10 legacy)
const lightPermCache = new Map();
let airPerm = null;
let waterPerm = null;

function getAirPerm() {
  if (!airPerm) airPerm = BlockPermutation.resolve("minecraft:air");
  return airPerm;
}

function getWaterPerm() {
  if (!waterPerm) waterPerm = BlockPermutation.resolve("minecraft:water");
  return waterPerm;
}

function resolveLightPerm(level) {
  const clamped = Math.max(1, Math.min(15, Math.floor(level)));
  if (lightPermCache.has(clamped)) return lightPermCache.get(clamped);

  let perm = null;
  try {
    perm = BlockPermutation.resolve(`minecraft:light_block_${clamped}`);
  } catch {
    try {
      perm = BlockPermutation.resolve("minecraft:light_block", { block_light_level: clamped });
    } catch {
      perm = null;
    }
  }
  lightPermCache.set(clamped, perm);
  return perm;
}

function isLightBlockId(typeId) {
  return typeof typeId === "string" && typeId.startsWith("minecraft:light_block");
}

function isWaterBlockId(typeId) {
  return typeId === "minecraft:water" || typeId === "minecraft:flowing_water";
}

// Mapa de luz ativa por fonte: sourceId -> { dimensionId, x, y, z, level, wasWater }
const activeLights = new Map();

// Controle de estado molhado por fonte (para disparar o som/partícula de apagar apenas uma vez ao entrar na água)
const submergedFireState = new Map();

// Cooldown de troca rápida de offhand por jogador (evita disparo duplo itemUse + interactWithBlock)
const offhandCooldown = new Map();

/**
 * Remove um bloco de luz gerenciado pelo addon e restaura ar ou água.
 */
function clearLightForSource(sourceId) {
  const prev = activeLights.get(sourceId);
  if (!prev) return;
  activeLights.delete(sourceId);

  try {
    const dim = world.getDimension(prev.dimensionId);
    const block = dim.getBlock({ x: prev.x, y: prev.y, z: prev.z });
    if (block && isLightBlockId(block.typeId)) {
      if (prev.wasWater) {
        block.setPermutation(getWaterPerm());
      } else {
        block.setPermutation(getAirPerm());
      }
    }
  } catch {
    // chunk descarregado
  }
}

/**
 * Coloca ou move o bloco de luz de uma fonte (jogador ou item dropado).
 */
function placeLightForSource(sourceId, dimension, candidatePositions, level, allowWater) {
  const prev = activeLights.get(sourceId);

  // Tenta as posições candidatas (cabeça primeiro, depois pés)
  for (const pos of candidatePositions) {
    const bx = Math.floor(pos.x);
    const by = Math.floor(pos.y);
    const bz = Math.floor(pos.z);

    // Se já está exatamente no mesmo bloco e mesmo nível, não precisa tocar no bloco
    if (
      prev &&
      prev.dimensionId === dimension.id &&
      prev.x === bx &&
      prev.y === by &&
      prev.z === bz &&
      prev.level === level
    ) {
      return;
    }

    let block;
    try {
      block = dimension.getBlock({ x: bx, y: by, z: bz });
    } catch {
      continue;
    }
    if (!block) continue;

    const id = block.typeId;
    const isAir = id === "minecraft:air";
    const isWater = id === "minecraft:water";
    const isOurLight = isLightBlockId(id);

    if (!isAir && !(allowWater && isWater) && !isOurLight) {
      continue;
    }

    const lightPerm = resolveLightPerm(level);
    if (!lightPerm) continue;

    // Remove o bloco antigo antes de colocar o novo (se mudou de posição)
    if (
      prev &&
      (prev.dimensionId !== dimension.id || prev.x !== bx || prev.y !== by || prev.z !== bz)
    ) {
      clearLightForSource(sourceId);
    }

    const wasWater = isOurLight
      ? (prev && prev.x === bx && prev.y === by && prev.z === bz ? prev.wasWater : false)
      : isWater;

    try {
      block.setPermutation(lightPerm);
      if (wasWater) {
        try {
          block.setWaterlogged(true);
        } catch {
          // alguns blocos/versões podem não aceitar waterlogged
        }
      }
      activeLights.set(sourceId, {
        dimensionId: dimension.id,
        x: bx,
        y: by,
        z: bz,
        level,
        wasWater,
      });
      return;
    } catch {
      continue;
    }
  }

  // Nenhuma posição válida encontrada: limpa luz anterior
  clearLightForSource(sourceId);
}

/**
 * Verifica se uma posição (cabeça ou pés) está na água.
 */
function isEntitySubmergedInWater(entity) {
  try {
    if (entity.isInWater) return true;
  } catch {
    // fallback por bloco
  }
  try {
    const dim = entity.dimension;
    const loc = entity.location;
    const feetBlock = dim.getBlock({ x: Math.floor(loc.x), y: Math.floor(loc.y), z: Math.floor(loc.z) });
    if (feetBlock && isWaterBlockId(feetBlock.typeId)) return true;

    if (typeof entity.getHeadLocation === "function") {
      const head = entity.getHeadLocation();
      const headBlock = dim.getBlock({ x: Math.floor(head.x), y: Math.floor(head.y), z: Math.floor(head.z) });
      if (headBlock && isWaterBlockId(headBlock.typeId)) return true;
    }
  } catch {
    // ignora
  }
  return false;
}

/**
 * Dispara efeito sutil de apagar fogo na água (som + partículas, sem sobrescrever animações do Actions & Stuff).
 */
function playExtinguishEffect(dimension, pos) {
  try {
    dimension.playSound("random.fizz", pos, { volume: 0.45, pitch: 1.6 });
  } catch {
    // ignora
  }
  try {
    dimension.spawnParticle("minecraft:basic_smoke_particle", {
      x: pos.x,
      y: pos.y + 0.15,
      z: pos.z,
    });
    dimension.spawnParticle("minecraft:basic_bubble_particle", {
      x: pos.x,
      y: pos.y + 0.05,
      z: pos.z,
    });
  } catch {
    // ignora
  }
}

/**
 * Avalia o melhor item de luz segurado pelo jogador (Mainhand + Offhand).
 */
function getPlayerLightState(player, cfg) {
  const eq = player.getComponent("minecraft:equippable");
  if (!eq) return { level: 0, waterproof: false, hasFireItem: false };

  const main = eq.getEquipment(EquipmentSlot.Mainhand);
  const off = eq.getEquipment(EquipmentSlot.Offhand);

  const candidates = [];
  if (main) {
    const info = getLightItemInfo(main.typeId);
    if (info) candidates.push(info);
  }
  if (off) {
    const info = getLightItemInfo(off.typeId);
    if (info) candidates.push(info);
  }

  if (candidates.length === 0) {
    return { level: 0, waterproof: false, hasFireItem: false };
  }

  const inWater = cfg.waterExtinguish && isEntitySubmergedInWater(player);
  let bestLevel = 0;
  let bestWaterproof = false;
  let hasFireItem = false;

  for (const c of candidates) {
    if (!c.waterproof) hasFireItem = true;
    if (inWater && !c.waterproof) continue; // apaga item de fogo na água
    if (c.level > bestLevel) {
      bestLevel = c.level;
      bestWaterproof = c.waterproof;
    }
  }

  return { level: bestLevel, waterproof: bestWaterproof, hasFireItem, inWater };
}

/**
 * Loop periódico da iluminação dinâmica (jogadores + itens dropados).
 */
export function tickDynamicLighting() {
  const cfg = getConfig();
  const players = world.getAllPlayers();
  const seenSources = new Set();

  // 1. Iluminação nas mãos dos jogadores
  if (cfg.dynamicLight) {
    for (const player of players) {
      const sourceId = `p:${player.id}`;
      seenSources.add(sourceId);

      const state = getPlayerLightState(player, cfg);

      // Efeito realista ao entrar na água com item de fogo (dispara apenas na transição seco -> molhado)
      const wasSubmerged = submergedFireState.get(sourceId) === true;
      const nowSubmergedWithFire = Boolean(state.inWater && state.hasFireItem);
      if (nowSubmergedWithFire && !wasSubmerged) {
        const head = player.getHeadLocation();
        playExtinguishEffect(player.dimension, {
          x: head.x,
          y: head.y - 0.35,
          z: head.z,
        });
      }
      submergedFireState.set(sourceId, nowSubmergedWithFire);

      if (state.level > 0) {
        const head = player.getHeadLocation();
        const feet = player.location;
        placeLightForSource(
          sourceId,
          player.dimension,
          [head, feet, { x: head.x, y: head.y + 1, z: head.z }],
          state.level,
          state.waterproof
        );
      } else {
        clearLightForSource(sourceId);
      }
    }
  }

  // 2. Iluminação em itens dropados no chão
  if (cfg.dynamicLight && cfg.droppedLight && players.length > 0) {
    const checkedItems = new Set();
    for (const player of players) {
      let nearbyItems = [];
      try {
        nearbyItems = player.dimension.getEntities({
          type: "minecraft:item",
          location: player.location,
          maxDistance: 32,
        });
      } catch {
        continue;
      }

      for (const itemEntity of nearbyItems) {
        if (checkedItems.has(itemEntity.id)) continue;
        checkedItems.add(itemEntity.id);

        const itemComp = itemEntity.getComponent("minecraft:item");
        if (!itemComp || !itemComp.itemStack) continue;

        const info = getLightItemInfo(itemComp.itemStack.typeId);
        if (!info) continue;

        const sourceId = `i:${itemEntity.id}`;
        seenSources.add(sourceId);

        const inWater = cfg.waterExtinguish && isEntitySubmergedInWater(itemEntity);
        const wasSubmerged = submergedFireState.get(sourceId) === true;
        const nowSubmergedFire = inWater && !info.waterproof;

        if (nowSubmergedFire && !wasSubmerged) {
          playExtinguishEffect(itemEntity.dimension, itemEntity.location);
        }
        submergedFireState.set(sourceId, nowSubmergedFire);

        if (nowSubmergedFire) {
          clearLightForSource(sourceId);
        } else {
          const loc = itemEntity.location;
          placeLightForSource(
            sourceId,
            itemEntity.dimension,
            [loc, { x: loc.x, y: loc.y + 1, z: loc.z }],
            info.level,
            info.waterproof
          );
        }
      }
    }
  }

  // 3. Limpa luzes de fontes que não existem mais (jogadores desconectados, itens coletados, função desligada)
  for (const sourceId of Array.from(activeLights.keys())) {
    if (!seenSources.has(sourceId)) {
      clearLightForSource(sourceId);
      submergedFireState.delete(sourceId);
    }
  }
}

/**
 * Limpa a luz de um jogador específico ao sair do mundo.
 */
export function cleanupPlayerLight(playerId) {
  const sourceId = `p:${playerId}`;
  clearLightForSource(sourceId);
  submergedFireState.delete(sourceId);
  offhandCooldown.delete(playerId);
}

/**
 * Troca o item de iluminação entre mão principal e mão secundária.
 * Retorna true se realizou a troca.
 */
export function tryQuickOffhandSwap(player) {
  const cfg = getConfig();
  if (!cfg.quickOffhand) return false;

  const now = system.currentTick;
  const last = offhandCooldown.get(player.id) || 0;
  if (now - last < 6) return false;

  const eq = player.getComponent("minecraft:equippable");
  if (!eq) return false;

  const main = eq.getEquipment(EquipmentSlot.Mainhand);
  const off = eq.getEquipment(EquipmentSlot.Offhand);

  const mainIsLight = main && Boolean(getLightItemInfo(main.typeId));
  const offIsLight = off && Boolean(getLightItemInfo(off.typeId));

  // Só ativa se o jogador estiver segurando um item de luz na mão principal,
  // OU estiver com a mão principal vazia e um item de luz na mão secundária (para puxar de volta)
  if (!mainIsLight && !(offIsLight && !main)) {
    return false;
  }

  offhandCooldown.set(player.id, now);

  system.run(() => {
    try {
      const eqNow = player.getComponent("minecraft:equippable");
      if (!eqNow) return;
      const curMain = eqNow.getEquipment(EquipmentSlot.Mainhand);
      const curOff = eqNow.getEquipment(EquipmentSlot.Offhand);

      eqNow.setEquipment(EquipmentSlot.Offhand, curMain);
      eqNow.setEquipment(EquipmentSlot.Mainhand, curOff);

      try {
        player.playSound("armor.equip_generic", { volume: 0.6, pitch: 1.2 });
      } catch {
        // ignora
      }
    } catch {
      // ignora
    }
  });

  return true;
}

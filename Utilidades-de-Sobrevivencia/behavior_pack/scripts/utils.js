import { EquipmentSlot } from "@minecraft/server";
import { MOB_NAMES_PT } from "./config.js";

/**
 * Gera inteiro aleatório inclusivo entre min e max.
 */
export function randInt(min, max) {
  if (max <= min) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Verifica se o jogador está no modo Criativo.
 */
export function isCreative(player) {
  try {
    return String(player.getGameMode()).toLowerCase() === "creative";
  } catch {
    return false;
  }
}

/**
 * Lê o nível de um encantamento específico em um ItemStack (ex: "unbreaking", "fortune", "silk_touch").
 */
export function getEnchantLevel(itemStack, enchantId) {
  if (!itemStack) return 0;
  try {
    const enchComp = itemStack.getComponent("minecraft:enchantable");
    if (!enchComp) return 0;
    const ench = enchComp.getEnchantment(enchantId);
    return ench ? ench.level : 0;
  } catch {
    return 0;
  }
}

/**
 * Aplica `uses` pontos de desgaste na durabilidade de um ItemStack, respeitando o encantamento Unbreaking.
 * Retorna `{ item: ItemStack | undefined, broken: boolean, appliedDamage: number }`.
 */
export function applyDurabilityDamage(itemStack, uses, ignoreCreative = false, player = null) {
  if (!itemStack || uses <= 0) {
    return { item: itemStack, broken: false, appliedDamage: 0 };
  }
  if (!ignoreCreative && player && isCreative(player)) {
    return { item: itemStack, broken: false, appliedDamage: 0 };
  }

  const dur = itemStack.getComponent("minecraft:durability");
  if (!dur) {
    return { item: itemStack, broken: false, appliedDamage: 0 };
  }

  const unbreaking = getEnchantLevel(itemStack, "unbreaking");
  let appliedDamage = 0;

  for (let i = 0; i < uses; i++) {
    if (unbreaking > 0) {
      // Fórmula oficial do Minecraft para ferramentas: chance de gastar = 1 / (unbreaking + 1)
      if (Math.random() >= 1 / (unbreaking + 1)) continue;
    }
    appliedDamage++;
    if (dur.damage + appliedDamage >= dur.maxDurability) {
      break;
    }
  }

  if (appliedDamage === 0) {
    return { item: itemStack, broken: false, appliedDamage: 0 };
  }

  const nextDamage = dur.damage + appliedDamage;
  if (nextDamage >= dur.maxDurability) {
    return { item: undefined, broken: true, appliedDamage };
  }

  dur.damage = nextDamage;
  return { item: itemStack, broken: false, appliedDamage };
}

/**
 * Retorna a ferramenta equipada na mão principal do jogador.
 */
export function getMainhandItem(player) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    return eq ? eq.getEquipment(EquipmentSlot.Mainhand) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Define o item na mão principal do jogador.
 */
export function setMainhandItem(player, itemStack) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    if (eq) eq.setEquipment(EquipmentSlot.Mainhand, itemStack);
  } catch {
    // ignora
  }
}

/**
 * Verifica se um ItemStack é um machado (vanilla ou de addon).
 */
export function isAxe(itemStack) {
  if (!itemStack) return false;
  if (itemStack.typeId.endsWith("_axe")) return true;
  try {
    return itemStack.hasTag("minecraft:is_axe");
  } catch {
    return false;
  }
}

/**
 * Verifica se um ItemStack é uma foice/enxada (vanilla ou de addon).
 */
export function isHoe(itemStack) {
  if (!itemStack) return false;
  if (itemStack.typeId.endsWith("_hoe")) return true;
  try {
    return itemStack.hasTag("minecraft:is_hoe");
  } catch {
    return false;
  }
}

/**
 * Verifica se um bloco é um tronco natural de árvore (exclui troncos descascados `stripped_`).
 */
export function isNaturalLog(typeId) {
  if (!typeId) return false;
  if (typeId.includes("stripped_")) return false;
  return (
    typeId.endsWith("_log") ||
    typeId.endsWith("_stem") ||
    typeId === "minecraft:log" ||
    typeId === "minecraft:log2"
  );
}

/**
 * Verifica se um bloco é folha natural (não colocada por jogador) ou bloco de fungo do Nether.
 */
export function isNaturalLeaf(block) {
  if (!block) return false;
  const id = block.typeId;
  if (id === "minecraft:nether_wart_block" || id === "minecraft:warped_wart_block") {
    return true;
  }
  if (id.endsWith("_leaves") || id === "minecraft:leaves" || id === "minecraft:leaves2" || id === "minecraft:azalea_leaves" || id === "minecraft:azalea_leaves_flowered") {
    try {
      const persistent = block.permutation.getState("persistent_bit");
      // Se persistent_bit for true, foi colocada manualmente por um jogador
      if (persistent === true) return false;
    } catch {
      // Se o bloco não tiver o estado, considera folha válida
    }
    return true;
  }
  return false;
}

/**
 * Formata um nome amigável para qualquer mob (vanilla em PT-BR ou mobs de outros addons).
 */
export function formatMobName(entity) {
  if (!entity) return "Criatura";
  if (entity.typeId === "minecraft:player") {
    return entity.name || "Jogador";
  }
  const translated = MOB_NAMES_PT[entity.typeId];
  if (translated) return translated;

  // Para mobs de outros mods/addons (ex: "meu_mod:dragao_gelo" -> "Dragao Gelo")
  const raw = entity.typeId.includes(":") ? entity.typeId.split(":")[1] : entity.typeId;
  return raw
    .replace(/_v\d+$/i, "")
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Gera chave de coordenada inteira "dim:x,y,z".
 */
export function posKey(dimensionId, x, y, z) {
  return `${dimensionId}:${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
}

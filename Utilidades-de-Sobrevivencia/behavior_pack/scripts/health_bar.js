import { world } from "@minecraft/server";
import { getConfig, HEALTH_BAR_IGNORED } from "./config.js";
import { formatMobName } from "./utils.js";

// Marcador invisível para identificar nameTags gerenciadas por este addon
const TAG_MARKER = "\u200B\u200C";
const ORIG_NAME_PROP = "us:origName";

function getHealthColor(ratio) {
  if (ratio > 0.6) return "§a";
  if (ratio > 0.3) return "§e";
  return "§c";
}

/**
 * Monta o texto da barra de vida (sempre incluindo vida restante / vida total).
 */
export function buildHealthBarText(entity, cfg, isHud = false) {
  const health = entity.getComponent("minecraft:health");
  if (!health) return null;

  const maxHp = Math.max(1, Math.ceil(health.effectiveMax));
  const curHp = Math.max(0, Math.min(maxHp, Math.ceil(health.currentValue)));
  const ratio = curHp / maxHp;
  const color = getHealthColor(ratio);

  let bar = "";
  if (cfg.healthBarStyle === "hearts") {
    const totalSlots = 10;
    const filled = Math.round(ratio * totalSlots);
    const empty = totalSlots - filled;
    bar = `§c${"♥".repeat(filled)}§8${"♡".repeat(empty)} §f${curHp}§7/§f${maxHp}`;
  } else if (cfg.healthBarStyle === "compact") {
    bar = `${color}♥ §f${curHp}§7/§f${maxHp} §7HP`;
  } else {
    // Estilo padrão: "bar"
    const totalSlots = 10;
    const filled = Math.round(ratio * totalSlots);
    const empty = totalSlots - filled;
    bar = `${color}${"█".repeat(filled)}§8${"░".repeat(empty)} §f${curHp}§7/§f${maxHp}`;
  }

  const displayName = getDisplayName(entity);

  if (isHud) {
    return `§f${displayName} §7| ${bar}`;
  }

  if (entity.typeId === "minecraft:player") {
    return `${displayName}\n${bar}${TAG_MARKER}`;
  }

  if (cfg.healthBarShowName) {
    return `§f${displayName}\n${bar}${TAG_MARKER}`;
  }

  return `${bar}${TAG_MARKER}`;
}

/**
 * Obtém o nome original de uma entidade (preservando Etiquetas / Name Tags).
 */
function getDisplayName(entity) {
  if (entity.typeId === "minecraft:player") {
    return entity.name || "Jogador";
  }

  // Se o nameTag atual NÃO contém nosso marcador, pode ser um nome colocado por Etiqueta ou por outro addon
  const currentTag = entity.nameTag || "";
  if (currentTag.length > 0 && !currentTag.includes(TAG_MARKER)) {
    try {
      entity.setDynamicProperty(ORIG_NAME_PROP, currentTag);
    } catch {
      // ignora
    }
    return currentTag;
  }

  try {
    const saved = entity.getDynamicProperty(ORIG_NAME_PROP);
    if (typeof saved === "string" && saved.length > 0) {
      return saved;
    }
  } catch {
    // ignora
  }

  return formatMobName(entity);
}

/**
 * Restaura o nameTag original de uma entidade (quando desativado ou em modo apenas HUD).
 */
function restoreOriginalNameTag(entity) {
  try {
    const cur = entity.nameTag || "";
    if (!cur.includes(TAG_MARKER)) return;

    if (entity.typeId === "minecraft:player") {
      entity.nameTag = entity.name;
      return;
    }

    const saved = entity.getDynamicProperty(ORIG_NAME_PROP);
    entity.nameTag = typeof saved === "string" ? saved : "";
  } catch {
    // ignora
  }
}

function isValidHealthEntity(entity, cfg) {
  if (!entity) return false;
  try {
    const valid = typeof entity.isValid === "function" ? entity.isValid() : Boolean(entity.isValid);
    if (!valid) return false;
  } catch {
    return false;
  }
  if (HEALTH_BAR_IGNORED.has(entity.typeId)) return false;
  if (entity.typeId === "minecraft:player" && !cfg.healthBarShowPlayers) return false;
  try {
    const health = entity.getComponent("minecraft:health");
    return Boolean(health && health.effectiveMax > 0);
  } catch {
    return false;
  }
}

/**
 * Atualiza a barra de vida sobre a cabeça de uma única entidade (usado ao receber dano instantaneamente).
 */
export function updateEntityOverheadHealth(entity) {
  const cfg = getConfig();
  if (cfg.healthBarMode !== "overhead" && cfg.healthBarMode !== "both") return;
  if (!isValidHealthEntity(entity, cfg)) return;

  try {
    const nextTag = buildHealthBarText(entity, cfg, false);
    if (nextTag && entity.nameTag !== nextTag) {
      entity.nameTag = nextTag;
    }
  } catch {
    // ignora
  }
}

/**
 * Loop periódico das barras de vida (sobre a cabeça + HUD ao olhar).
 * Retorna um Map<playerId, string> com mensagens de HUD (actionbar) para quem está olhando para um mob.
 */
export function tickHealthBars() {
  const cfg = getConfig();
  const players = world.getAllPlayers();
  const hudMessages = new Map();

  if (players.length === 0) return hudMessages;

  const showOverhead = cfg.healthBarMode === "overhead" || cfg.healthBarMode === "both";
  const showHud = cfg.healthBarMode === "hud" || cfg.healthBarMode === "both";

  // 1. Atualiza barras sobre a cabeça (ou limpa se o modo foi alterado para hud/off)
  const processedEntities = new Set();

  for (const player of players) {
    // Atualiza o próprio jogador (para outros jogadores verem sua vida sobre a cabeça)
    if (!processedEntities.has(player.id)) {
      processedEntities.add(player.id);
      if (showOverhead && cfg.healthBarShowPlayers) {
        const tag = buildHealthBarText(player, cfg, false);
        if (tag && player.nameTag !== tag) {
          player.nameTag = tag;
        }
      } else {
        restoreOriginalNameTag(player);
      }
    }

    // Busca entidades próximas no raio de 20 blocos
    let nearby = [];
    try {
      nearby = player.dimension.getEntities({
        location: player.location,
        maxDistance: 20,
      });
    } catch {
      continue;
    }

    for (const entity of nearby) {
      if (processedEntities.has(entity.id)) continue;
      processedEntities.add(entity.id);

      if (HEALTH_BAR_IGNORED.has(entity.typeId)) continue;

      if (showOverhead && isValidHealthEntity(entity, cfg)) {
        const tag = buildHealthBarText(entity, cfg, false);
        if (tag && entity.nameTag !== tag) {
          entity.nameTag = tag;
        }
      } else {
        restoreOriginalNameTag(entity);
      }
    }

    // 2. Modo HUD ao olhar (raycast da visão do jogador)
    if (showHud) {
      try {
        const hits = player.getEntitiesFromViewDirection({ maxDistance: 16 });
        if (hits && hits.length > 0) {
          for (const hit of hits) {
            const target = hit.entity;
            if (!target || target.id === player.id) continue;
            if (!isValidHealthEntity(target, cfg)) continue;

            const hudText = buildHealthBarText(target, cfg, true);
            if (hudText) {
              hudMessages.set(player.id, hudText);
              break;
            }
          }
        }
      } catch {
        // ignora
      }
    }
  }

  return hudMessages;
}

/**
 * Restaura o nameTag de um jogador ao sair (boa prática).
 */
export function restorePlayerNameTag(player) {
  restoreOriginalNameTag(player);
}

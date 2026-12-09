import { world, system, EquipmentSlot } from "@minecraft/server";
import { getConfig, DIMENSION_NAMES } from "./config.js";

const LORE_PREFIX = "§r§7Durabilidade: ";
const LAST_DEATH_PROP = "us:lastDeath";
const DEATH_EXPIRE_MS = 15 * 60 * 1000; // 15 minutos

// Cooldown de alerta de durabilidade crítica: `${playerId}:${slotKey}` -> lastTick
const lowAlertCooldown = new Map();

// Mensagem temporária prioritária na actionbar (ex: alerta de durabilidade crítica)
// playerId -> { text, expiresAtTick }
const priorityActionbar = new Map();

function getDurabilityColor(ratio) {
  if (ratio > 0.5) return "§a";
  if (ratio > 0.2) return "§e";
  return "§c";
}

/**
 * Monta a linha de Lore de durabilidade para um ItemStack, ou retorna null se não tiver durabilidade.
 */
function buildDurabilityLine(itemStack) {
  if (!itemStack) return null;
  const dur = itemStack.getComponent("minecraft:durability");
  if (!dur || dur.maxDurability <= 0) return null;

  const max = dur.maxDurability;
  const remaining = Math.max(0, max - dur.damage);
  const ratio = remaining / max;
  const color = getDurabilityColor(ratio);

  return {
    line: `${LORE_PREFIX}${color}${remaining} §7/ §f${max}`,
    remaining,
    max,
    ratio,
  };
}

/**
 * Atualiza o Lore de durabilidade de um ItemStack se necessário.
 * Retorna `{ changed: boolean, remaining, max, ratio }`.
 */
export function syncItemDurabilityLore(itemStack, enabled) {
  if (!itemStack) return { changed: false };

  const currentLore = itemStack.getLore() || [];
  const existingIdx = currentLore.findIndex((l) => l.startsWith(LORE_PREFIX));

  if (!enabled) {
    if (existingIdx !== -1) {
      const cleaned = currentLore.filter((l) => !l.startsWith(LORE_PREFIX));
      itemStack.setLore(cleaned);
      return { changed: true };
    }
    return { changed: false };
  }

  const info = buildDurabilityLine(itemStack);
  if (!info) return { changed: false };

  if (existingIdx !== -1 && currentLore[existingIdx] === info.line) {
    return { changed: false, ...info };
  }

  const nextLore = [...currentLore];
  if (existingIdx !== -1) {
    nextLore[existingIdx] = info.line;
  } else {
    nextLore.push(info.line);
  }
  itemStack.setLore(nextLore);
  return { changed: true, ...info };
}

/**
 * Verifica e dispara alerta de durabilidade crítica para um item recém-usado.
 */
export function checkLowDurabilityAlert(player, itemStack, slotKey = "main") {
  const cfg = getConfig();
  if (!cfg.lowDurabilityAlert || !itemStack) return;

  const info = buildDurabilityLine(itemStack);
  if (!info) return;

  const isCritical = info.remaining > 0 && (info.remaining <= 10 || info.ratio <= 0.1);
  if (!isCritical) return;

  const cdKey = `${player.id}:${slotKey}`;
  const now = system.currentTick;
  const last = lowAlertCooldown.get(cdKey) || 0;
  if (now - last < 100) return; // 5 segundos de cooldown

  lowAlertCooldown.set(cdKey, now);

  const label = itemStack.nameTag || formatItemShortName(itemStack.typeId);
  priorityActionbar.set(player.id, {
    text: `§c⚠ ${label} quase quebrando! §7(§c${info.remaining}§7/§f${info.max}§7)`,
    expiresAtTick: now + 50,
  });

  try {
    player.playSound("note.pling", { volume: 0.65, pitch: 0.7 });
  } catch {
    // ignora
  }
}

function formatItemShortName(typeId) {
  const raw = typeId.includes(":") ? typeId.split(":")[1] : typeId;
  return raw
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Atualiza o Lore de durabilidade do item na mão principal imediatamente (após uso) e checa alerta crítico.
 */
export function refreshMainhandDurability(player, checkAlert = true) {
  const cfg = getConfig();
  try {
    const eq = player.getComponent("minecraft:equippable");
    if (!eq) return;
    const item = eq.getEquipment(EquipmentSlot.Mainhand);
    if (!item) return;

    const res = syncItemDurabilityLore(item, cfg.durabilityLore);
    if (res.changed) {
      eq.setEquipment(EquipmentSlot.Mainhand, item);
    }
    if (checkAlert) {
      checkLowDurabilityAlert(player, item, "main");
    }
  } catch {
    // ignora
  }
}

/**
 * Atualiza o Lore de durabilidade das armaduras do jogador (após receber dano).
 */
export function refreshArmorDurability(player, checkAlert = true) {
  const cfg = getConfig();
  const slots = [
    EquipmentSlot.Head,
    EquipmentSlot.Chest,
    EquipmentSlot.Legs,
    EquipmentSlot.Feet,
    EquipmentSlot.Offhand,
  ];
  try {
    const eq = player.getComponent("minecraft:equippable");
    if (!eq) return;
    for (const slot of slots) {
      const item = eq.getEquipment(slot);
      if (!item) continue;
      const res = syncItemDurabilityLore(item, cfg.durabilityLore);
      if (res.changed) {
        eq.setEquipment(slot, item);
      }
      if (checkAlert) {
        checkLowDurabilityAlert(player, item, slot);
      }
    }
  } catch {
    // ignora
  }
}

/**
 * Varredura leve periódica (a cada ~1s) no inventário e armaduras de todos os jogadores
 * para garantir que itens recém-fabricados, pegos em baús ou consertados (Mending/Bigorna)
 * tenham sempre o Lore de durabilidade atualizado.
 */
export function tickInventoryDurabilityLore() {
  const cfg = getConfig();
  const players = world.getAllPlayers();

  for (const player of players) {
    try {
      const inv = player.getComponent("minecraft:inventory");
      if (inv && inv.container) {
        const container = inv.container;
        const size = container.size;
        for (let i = 0; i < size; i++) {
          const item = container.getItem(i);
          if (!item) continue;
          const res = syncItemDurabilityLore(item, cfg.durabilityLore);
          if (res.changed) {
            container.setItem(i, item);
          }
        }
      }
      refreshArmorDurability(player, false);
    } catch {
      // ignora
    }
  }
}

/**
 * Auto-Refill: quando um stack acaba ou uma ferramenta quebra no slot selecionado,
 * procura outro item do mesmo `expectedTypeId` no inventário e move para a mão.
 */
export function tryAutoRefill(player, expectedTypeId) {
  const cfg = getConfig();
  if (!cfg.autoRefill || !expectedTypeId) return false;

  try {
    const inv = player.getComponent("minecraft:inventory");
    if (!inv || !inv.container) return false;
    const container = inv.container;
    const selectedSlot = player.selectedSlotIndex;

    // Só repõe se o slot da mão realmente ficou vazio
    if (container.getItem(selectedSlot) !== undefined) return false;

    // Procura primeiro na mochila (slots 9..35) e depois na hotbar (slots 0..8)
    let foundSlot = -1;
    for (let i = 9; i < container.size; i++) {
      const it = container.getItem(i);
      if (it && it.typeId === expectedTypeId) {
        foundSlot = i;
        break;
      }
    }
    if (foundSlot === -1) {
      for (let i = 0; i < 9; i++) {
        if (i === selectedSlot) continue;
        const it = container.getItem(i);
        if (it && it.typeId === expectedTypeId) {
          foundSlot = i;
          break;
        }
      }
    }

    if (foundSlot === -1) return false;

    const replacement = container.getItem(foundSlot);
    if (!replacement) return false;

    // Sincroniza durabilidade caso seja ferramenta
    syncItemDurabilityLore(replacement, cfg.durabilityLore);

    container.setItem(selectedSlot, replacement);
    container.setItem(foundSlot, undefined);

    try {
      player.playSound("random.pop", { volume: 0.45, pitch: 1.3 });
    } catch {
      // ignora
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Registra as coordenadas da morte do jogador e envia mensagem privada no chat.
 */
export function recordPlayerDeath(player) {
  const cfg = getConfig();
  if (!cfg.deathCoords) return;

  const loc = player.location;
  const data = {
    x: Math.floor(loc.x),
    y: Math.floor(loc.y),
    z: Math.floor(loc.z),
    dimensionId: player.dimension.id,
    timestamp: Date.now(),
  };

  try {
    player.setDynamicProperty(LAST_DEATH_PROP, JSON.stringify(data));
  } catch {
    // ignora
  }

  const dimName = DIMENSION_NAMES[data.dimensionId] || data.dimensionId;
  try {
    player.sendMessage(
      `§c☠ Você morreu em §e${dimName} §7| §fX: §e${data.x}  §fY: §e${data.y}  §fZ: §e${data.z}`
    );
  } catch {
    // ignora
  }
}

/**
 * Limpa o marcador de morte de um jogador.
 */
export function clearPlayerDeathMarker(player) {
  try {
    player.setDynamicProperty(LAST_DEATH_PROP, "");
  } catch {
    // ignora
  }
}

/**
 * Retorna texto da distância até o local da morte (se aplicável) e limpa automaticamente ao chegar perto.
 */
export function getDeathDistanceText(player) {
  const cfg = getConfig();
  if (!cfg.deathCoords || !cfg.deathDistanceHud) return null;

  let raw;
  try {
    raw = player.getDynamicProperty(LAST_DEATH_PROP);
  } catch {
    return null;
  }
  if (typeof raw !== "string" || raw.length === 0) return null;

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    clearPlayerDeathMarker(player);
    return null;
  }

  // Expira após 15 minutos
  if (Date.now() - data.timestamp > DEATH_EXPIRE_MS) {
    clearPlayerDeathMarker(player);
    return null;
  }

  // Só mostra enquanto estiver vivo (health > 0)
  const health = player.getComponent("minecraft:health");
  if (health && health.currentValue <= 0) return null;

  if (player.dimension.id !== data.dimensionId) {
    const dimName = DIMENSION_NAMES[data.dimensionId] || data.dimensionId;
    return `§7☠ Morte em §e${dimName} §7(${data.x}, ${data.y}, ${data.z})`;
  }

  const loc = player.location;
  const dx = data.x + 0.5 - loc.x;
  const dy = data.y + 0.5 - loc.y;
  const dz = data.z + 0.5 - loc.z;
  const dist = Math.floor(Math.sqrt(dx * dx + dy * dy + dz * dz));

  // Chegou perto do local da morte: limpa o marcador automaticamente
  if (dist <= 5) {
    clearPlayerDeathMarker(player);
    try {
      player.sendMessage("§a✔ Você chegou ao local da sua última morte.");
    } catch {
      // ignora
    }
    return null;
  }

  return `§c☠ Morte: §f${data.x}, ${data.y}, ${data.z} §7(§e${dist}m§7)`;
}

/**
 * Retorna mensagem prioritária temporária na actionbar (ex: alerta de durabilidade), se houver.
 */
export function getPriorityActionbar(playerId) {
  const entry = priorityActionbar.get(playerId);
  if (!entry) return null;
  if (system.currentTick > entry.expiresAtTick) {
    priorityActionbar.delete(playerId);
    return null;
  }
  return entry.text;
}

export function cleanupPlayerDurabilityState(playerId) {
  priorityActionbar.delete(playerId);
  for (const k of Array.from(lowAlertCooldown.keys())) {
    if (k.startsWith(`${playerId}:`)) lowAlertCooldown.delete(k);
  }
}

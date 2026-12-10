// Saint Craft v0.1.0 - 3D Pandora Boxes (Equip, Store & Slow Durability Repair)
import { world, system, EquipmentSlot, ItemStack, GameMode } from "@minecraft/server";
import { ARMOR_SLOTS, CONSTELLATIONS, PANDORA_REPAIR_PER_TICK, SENSE_THRESHOLDS } from "./config.js";
import { getArmorRegistry, saveArmorRegistry, getPlayerData } from "./storage.js";
import { getEquippedClothInfo, giveItemSafe, deactivateDivineCloth } from "./cosmo.js";

const SLOT_MAP = {
  helmet: EquipmentSlot.Head,
  chestplate: EquipmentSlot.Chest,
  leggings: EquipmentSlot.Legs,
  boots: EquipmentSlot.Feet,
};

export function parsePandoraItem(typeId) {
  if (!typeId || !typeId.startsWith("saintcraft:pandora_")) return null;
  const cid = typeId.slice("saintcraft:pandora_".length);
  return CONSTELLATIONS[cid] ? cid : null;
}

export function parsePandoraEntity(typeId) {
  if (!typeId || !typeId.startsWith("saintcraft:pandora_") || !typeId.endsWith("_ent")) return null;
  const cid = typeId.slice("saintcraft:pandora_".length, -"_ent".length);
  return CONSTELLATIONS[cid] ? cid : null;
}

// Place 3D Pandora Box on the ground (must use system.run inside beforeEvents!)
export function handlePandoraUseOn(ev) {
  const player = ev.source;
  const item = ev.itemStack;
  const cid = parsePandoraItem(item?.typeId);
  if (!cid || !player || !ev.block) return;

  ev.cancel = true;
  const dim = player.dimension;
  const loc = ev.block.location;
  const spawnLoc = { x: loc.x + 0.5, y: loc.y + 1.0, z: loc.z + 0.5 };
  const slotIdx = player.selectedSlotIndex;

  system.run(() => {
    try {
      const ent = dim.spawnEntity(`saintcraft:pandora_${cid}_ent`, spawnLoc);
      ent.nameTag = `${CONSTELLATIONS[cid].color}Urna de ${CONSTELLATIONS[cid].name}`;
      ent.setDynamicProperty("sc_owner_id", player.id);
      ent.setDynamicProperty("sc_cloth_id", cid);
      ent.setDynamicProperty("sc_inside", true);

      if (player.getGameMode() !== GameMode.creative) {
        const inv = player.getComponent("minecraft:inventory")?.container;
        const cur = inv?.getItem(slotIdx);
        if (cur && cur.typeId === `saintcraft:pandora_${cid}`) {
          inv.setItem(slotIdx, undefined);
        }
      }
      dim.playSound("block.anvil.place", spawnLoc, { volume: 0.7, pitch: 1.4 });
      player.sendMessage(`${CONSTELLATIONS[cid].color}[Caixa de Pandora] §7Interaja para vestir/guardar a Armadura de ${CONSTELLATIONS[cid].name} (agache + interaja para recolher).`);
    } catch {
      player.sendMessage("§cNão foi possível posicionar a Caixa de Pandora aqui.");
    }
  });
}

// Interact with 3D Pandora Box entity
export function handlePandoraInteract(ev) {
  const player = ev.player;
  const ent = ev.target;
  const cid = parsePandoraEntity(ent?.typeId);
  if (!cid || !player) return;

  const reg = getArmorRegistry();
  const isCreative = player.getGameMode() === GameMode.creative;
  const ownerId = ent.getDynamicProperty("sc_owner_id") || reg[cid]?.ownerId;

  if (!isCreative && ownerId && ownerId !== player.id) {
    player.sendMessage("§c[Caixa de Pandora] Esta urna pertence a outro Cavaleiro!");
    return;
  }

  const inside = ent.getDynamicProperty("sc_inside") !== false;

  // Sneak + interact = pick up Pandora Box (only when cloth is inside or creative)
  if (player.isSneaking) {
    if (!inside && !isCreative) {
      player.sendMessage("§e[Caixa de Pandora] Guarde a armadura de volta na urna antes de recolhê-la!");
      return;
    }
    giveItemSafe(player, new ItemStack(`saintcraft:pandora_${cid}`, 1));
    ent.remove();
    player.dimension.playSound("random.pop", player.location, { volume: 0.8, pitch: 1.1 });
    return;
  }

  const eq = player.getComponent("minecraft:equippable");
  if (!eq) return;

  if (inside) {
    // Equip full cloth from Pandora Box!
    const eqInfo = getEquippedClothInfo(player);
    if (eqInfo.count > 0) {
      player.sendMessage("§c[Caixa de Pandora] Retire sua armadura atual antes de vestir outra (sem misturar peças)!");
      return;
    }

    const data = getPlayerData(player);
    const tier = CONSTELLATIONS[cid].tier;
    const reqSense = tier === "gold" ? 7 : 6;
    if (!isCreative && (data.sense < reqSense || data.cosmoMax < SENSE_THRESHOLDS[reqSense])) {
      player.sendMessage(`§e[Aviso] Seu Cosmo está abaixo do ${reqSense}º Sentido — a armadura aplicará §cPeso X§e!`);
    }

    const storedDmg = reg[cid]?.storedDamage || { helmet: 0, chestplate: 0, leggings: 0, boots: 0 };
    for (const slot of ARMOR_SLOTS) {
      const piece = new ItemStack(`saintcraft:${cid}_${slot}`, 1);
      const dur = piece.getComponent("minecraft:durability");
      if (dur && storedDmg[slot] > 0) {
        dur.damage = Math.min(dur.maxDurability - 1, storedDmg[slot]);
      }
      eq.setEquipment(SLOT_MAP[slot], piece);
    }

    ent.setDynamicProperty("sc_inside", false);
    ent.nameTag = `§7Urna de ${CONSTELLATIONS[cid].name} (Aberta)`;
    player.dimension.playSound("random.levelup", ent.location, { volume: 1.1, pitch: 1.3 });
    for (let i = 0; i < 12; i++) {
      try {
        player.dimension.spawnParticle(CONSTELLATIONS[cid].particle, {
          x: ent.location.x + (Math.random() - 0.5) * 1.4,
          y: ent.location.y + 0.5 + Math.random() * 1.4,
          z: ent.location.z + (Math.random() - 0.5) * 1.4,
        });
      } catch {}
    }
    player.sendMessage(`${CONSTELLATIONS[cid].color}✦ Você vestiu a Armadura de ${CONSTELLATIONS[cid].name}!`);
  } else {
    // Store full cloth back into Pandora Box for slow durability regeneration!
    const data = getPlayerData(player);
    if (data.divineActive && data.divineCloth === cid) {
      deactivateDivineCloth(player, "§eArmadura Divina desativada para guardar na Urna.");
    }
    const eqInfo = getEquippedClothInfo(player);
    if (!eqInfo.complete || eqInfo.baseId !== cid) {
      player.sendMessage(`§c[Caixa de Pandora] Vista todas as 4 peças de ${CONSTELLATIONS[cid].name} para guardá-la na urna.`);
      return;
    }

    const storedDmg = { helmet: 0, chestplate: 0, leggings: 0, boots: 0 };
    for (const slot of ARMOR_SLOTS) {
      const it = eq.getEquipment(SLOT_MAP[slot]);
      const dur = it?.getComponent("minecraft:durability");
      storedDmg[slot] = dur ? dur.damage : 0;
      eq.setEquipment(SLOT_MAP[slot], undefined);
    }

    if (reg[cid]) {
      reg[cid].storedDamage = storedDmg;
      saveArmorRegistry(reg);
    }
    ent.setDynamicProperty("sc_inside", true);
    ent.nameTag = `${CONSTELLATIONS[cid].color}Urna de ${CONSTELLATIONS[cid].name}`;
    player.dimension.playSound("block.barrel.close", ent.location, { volume: 1.0, pitch: 1.1 });
    player.sendMessage(`${CONSTELLATIONS[cid].color}✦ Armadura de ${CONSTELLATIONS[cid].name} guardada! §7Sua durabilidade regenerará lentamente dentro da Caixa de Pandora.`);
  }
}

// Slow durability repair for cloths stored inside Pandora Boxes (called every 5 seconds)
export function tickPandoraRepair() {
  const reg = getArmorRegistry();
  let changed = false;
  for (const cid of Object.keys(reg)) {
    const entry = reg[cid];
    if (!entry || !entry.storedDamage) continue;
    for (const slot of ARMOR_SLOTS) {
      if (entry.storedDamage[slot] > 0) {
        entry.storedDamage[slot] = Math.max(0, entry.storedDamage[slot] - PANDORA_REPAIR_PER_TICK);
        changed = true;
      }
    }
  }
  if (changed) saveArmorRegistry(reg);
}

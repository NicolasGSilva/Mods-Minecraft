import { world, system, ItemStack } from "@minecraft/server";
import { CONFIG, ITEMS, RINGS } from "./config.js";
import {
  getRelationship,
  getAllTotems,
  saveAllTotems,
  getCoupleTotems,
  getCoupleBed,
  setCoupleBed,
  getAllCoupleBeds,
  getCoupleChildBeds,
  saveCoupleChildBeds,
  setCoupleChildChest,
  setHoneymoonUntil,
} from "./storage.js";

// ===== TOTEM DE TERRENO DO CASAL (50x50, máx 2 por casal, anti-sobreposição) =====

export function isInsideAnyTotem(dimensionId, loc) {
  const totems = getAllTotems();
  const half = CONFIG.TOTEM_HALF_SIZE;
  for (const t of totems) {
    if (t.dimensionId !== dimensionId) continue;
    if (Math.abs(loc.x - t.x) <= half && Math.abs(loc.z - t.z) <= half) {
      return true;
    }
  }
  return false;
}

export function placeLandTotem(player, block, consumeItemFn) {
  const rel = getRelationship(player.id);
  if (!rel) {
    player.sendMessage("§c[Totem] Você precisa estar em um relacionamento para colocar um Totem de Terreno!");
    return;
  }

  const coupleTotems = getCoupleTotems(rel.coupleId);
  if (coupleTotems.length >= CONFIG.MAX_TOTEMS_PER_COUPLE) {
    player.sendMessage(
      `§c[Totem] O casal já possui o limite de §e${CONFIG.MAX_TOTEMS_PER_COUPLE} Totens de Terreno§c! Recolha um existente (agache + interaja nele) antes de colocar outro.`
    );
    return;
  }

  const x = Math.floor(block.location.x) + 0.5;
  const y = Math.floor(block.location.y) + 1;
  const z = Math.floor(block.location.z) + 0.5;
  const dimId = player.dimension.id;

  // Regra anti-sobreposição: dois totens 50x50 não podem se sobrepor (distância X e Z simultânea < 50)
  const minDist = CONFIG.TOTEM_HALF_SIZE * 2;
  for (const t of getAllTotems()) {
    if (t.dimensionId !== dimId) continue;
    if (Math.abs(x - t.x) < minDist && Math.abs(z - t.z) < minDist) {
      player.sendMessage(
        `§c[Totem] Este local sobrepõe a área 50x50 de outro Totem de Terreno! Afaste-se pelo menos §e${minDist} blocos§c.`
      );
      return;
    }
  }

  let entity;
  try {
    entity = player.dimension.spawnEntity("aneis:totem_terreno_ent", { x, y, z });
  } catch {
    player.sendMessage("§c[Totem] Não foi possível posicionar o Totem aqui.");
    return;
  }

  if (!consumeItemFn()) {
    try {
      entity.remove();
    } catch {}
    return;
  }

  const label = `${player.name} & ${rel.partnerName}`;
  entity.nameTag = `§d✦ Totem do Casal §7(50x50)\n§f${label}`;

  const all = getAllTotems();
  all.push({
    id: `${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    coupleId: rel.coupleId,
    coupleLabel: label,
    dimensionId: dimId,
    x,
    y,
    z,
    entityId: entity.id,
  });
  saveAllTotems(all);

  try {
    player.playSound("beacon.activate");
  } catch {}
  player.sendMessage(
    `§d[Totem] §aTotem de Terreno posicionado! Área §e50x50 §aprotegida contra nascimento de mobs hostis. §7(${coupleTotems.length + 1}/${CONFIG.MAX_TOTEMS_PER_COUPLE})`
  );
}

export function pickupLandTotem(player, entity) {
  const all = getAllTotems();
  const idx = all.findIndex(
    (t) =>
      t.entityId === entity.id ||
      (t.dimensionId === entity.dimension.id &&
        Math.abs(t.x - entity.location.x) < 1.5 &&
        Math.abs(t.z - entity.location.z) < 1.5)
  );

  if (idx === -1) {
    try {
      entity.remove();
    } catch {}
    return;
  }

  const totem = all[idx];
  const rel = getRelationship(player.id);
  if (!rel || rel.coupleId !== totem.coupleId) {
    player.sendMessage("§c[Totem] Apenas o casal dono deste Totem pode recolhê-lo!");
    return;
  }

  all.splice(idx, 1);
  saveAllTotems(all);

  try {
    entity.remove();
  } catch {}

  try {
    const inv = player.getComponent("minecraft:inventory");
    if (inv && inv.container) {
      inv.container.addItem(new ItemStack(ITEMS.TOTEM_TERRENO, 1));
    }
    player.playSound("beacon.deactivate");
  } catch {}

  player.sendMessage("§d[Totem] §eTotem de Terreno recolhido para o seu inventário.");
}

// ===== CAMA DE CASAL (2 camas juntas, exclusiva, Velocidade I o dia inteiro) =====

const sleepingInCoupleBed = new Set();

export function findCoupleBedAt(dimensionId, loc) {
  const bx = Math.floor(loc.x);
  const by = Math.floor(loc.y);
  const bz = Math.floor(loc.z);
  for (const bed of getAllCoupleBeds()) {
    if (bed.dimensionId !== dimensionId) continue;
    for (const b of bed.blocks || []) {
      if (b.x === bx && b.y === by && b.z === bz) {
        return bed;
      }
    }
  }
  return null;
}

export function placeCoupleBed(player, block, consumeItemFn) {
  const rel = getRelationship(player.id);
  if (!rel) {
    player.sendMessage("§c[Cama de Casal] Você precisa estar em um relacionamento para colocar a Cama de Casal!");
    return;
  }

  const dim = player.dimension;
  const x = Math.floor(block.location.x);
  const y = Math.floor(block.location.y) + 1;
  const z = Math.floor(block.location.z);

  // Verifica se há espaço livre 2x2 (duas camas lado a lado apontando para Norte -Z)
  const needed = [
    { x, y, z },
    { x, y, z: z - 1 },
    { x: x + 1, y, z },
    { x: x + 1, y, z: z - 1 },
  ];

  for (const pos of needed) {
    const b = dim.getBlock(pos);
    if (!b || (!b.isAir && b.typeId !== "minecraft:tallgrass" && b.typeId !== "minecraft:short_grass")) {
      player.sendMessage(
        "§c[Cama de Casal] Precisa de um espaço livre de 2x2 blocos acima deste ponto para colocar as duas camas juntas!"
      );
      return;
    }
  }

  if (!consumeItemFn()) return;

  // Posiciona duas camas lado a lado (direction 2 = Norte, foot em z, head em z-1)
  try {
    dim.runCommand(`setblock ${x} ${y} ${z} bed ["direction"=2,"head_piece_bit"=false]`);
    dim.runCommand(`setblock ${x} ${y} ${z - 1} bed ["direction"=2,"head_piece_bit"=true]`);
    dim.runCommand(`setblock ${x + 1} ${y} ${z} bed ["direction"=2,"head_piece_bit"=false]`);
    dim.runCommand(`setblock ${x + 1} ${y} ${z - 1} bed ["direction"=2,"head_piece_bit"=true]`);
  } catch {
    player.sendMessage("§c[Cama de Casal] Erro ao posicionar a cama. Tente em um terreno plano.");
    return;
  }

  setCoupleBed(rel.coupleId, {
    coupleId: rel.coupleId,
    dimensionId: dim.id,
    blocks: needed,
    center: { x: x + 1, y, z },
  });

  try {
    player.playSound("block.wood.place");
  } catch {}
  player.sendMessage(
    "§d[Cama de Casal] §aCama de Casal colocada! Apenas vocês dois podem dormir nela e ao acordar ganharão §bVelocidade I §apelo dia inteiro."
  );
}

export function tickCoupleBeds(players) {
  for (const player of players) {
    if (!player.isValid()) continue;
    const rel = getRelationship(player.id);

    if (player.isSleeping) {
      if (rel) {
        const bed = getCoupleBed(rel.coupleId);
        if (bed && bed.dimensionId === player.dimension.id) {
          const dx = player.location.x - bed.center.x;
          const dy = player.location.y - bed.center.y;
          const dz = player.location.z - bed.center.z;
          if (dx * dx + dy * dy + dz * dz <= 16) {
            sleepingInCoupleBed.add(player.id);
          }
        }
      }
    } else if (sleepingInCoupleBed.has(player.id)) {
      sleepingInCoupleBed.delete(player.id);
      // Concede Velocidade I pelo dia inteiro ao acordar
      try {
        const timeOfDay = world.getTimeOfDay();
        // Manhã (0..3000) após dormir a noite
        if (timeOfDay < 3500) {
          player.addEffect("speed", CONFIG.COUPLE_BED_SPEED_TICKS, {
            amplifier: 0,
            showParticles: false,
          });
          player.sendMessage(
            "§d☀ [Cama de Casal] §aBom dia! Você acordou revigorado(a) com §bVelocidade I §apelo dia inteiro!"
          );
        }
      } catch {}
    }
  }
}

export function isInsideCoupleTotem(coupleId, dimensionId, loc) {
  const totems = getCoupleTotems(coupleId);
  const half = CONFIG.TOTEM_HALF_SIZE;
  for (const t of totems) {
    if (t.dimensionId !== dimensionId) continue;
    if (Math.abs(loc.x - t.x) <= half && Math.abs(loc.z - t.z) <= half) {
      return true;
    }
  }
  return false;
}

export function placeChildBed(player, block, consumeItemFn) {
  const rel = getRelationship(player.id);
  if (!rel) {
    player.sendMessage("§c[Cama do Filho] Você precisa estar em um relacionamento!");
    return;
  }

  const dim = player.dimension;
  const x = Math.floor(block.location.x);
  const y = Math.floor(block.location.y) + 1;
  const z = Math.floor(block.location.z);

  if (!isInsideCoupleTotem(rel.coupleId, dim.id, { x, y, z })) {
    player.sendMessage(
      "§c[Cama do Filho] A Cama do Filho deve ser colocada dentro da área §e50x50 §cde um §dTotem de Terreno §cdo casal!"
    );
    return;
  }

  const needed = [
    { x, y, z },
    { x, y, z: z - 1 },
  ];
  for (const pos of needed) {
    const b = dim.getBlock(pos);
    if (!b || (!b.isAir && b.typeId !== "minecraft:tallgrass" && b.typeId !== "minecraft:short_grass")) {
      player.sendMessage("§c[Cama do Filho] Precisa de 2 blocos livres acima deste local para colocar a cama!");
      return;
    }
  }

  if (!consumeItemFn()) return;

  try {
    dim.runCommand(`setblock ${x} ${y} ${z} bed ["direction"=2,"head_piece_bit"=false]`);
    dim.runCommand(`setblock ${x} ${y} ${z - 1} bed ["direction"=2,"head_piece_bit"=true]`);
  } catch {
    player.sendMessage("§c[Cama do Filho] Não foi possível posicionar a cama aqui.");
    return;
  }

  const list = getCoupleChildBeds(rel.coupleId);
  list.push({
    id: `${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    coupleId: rel.coupleId,
    dimensionId: dim.id,
    x: x + 0.5,
    y,
    z: z - 0.5,
  });
  saveCoupleChildBeds(rel.coupleId, list);

  try {
    player.playSound("block.wood.place");
  } catch {}
  player.sendMessage(
    "§d[Cama do Filho] §aCama do Filho posicionada no quarto! Quando for criança ou jovem, ele(a) dormirá aqui à noite."
  );
}

export function getHomeLocationForCouple(coupleId, preferChildBed = false) {
  if (preferChildBed) {
    const cBeds = getCoupleChildBeds(coupleId);
    if (cBeds.length > 0) {
      const cb = cBeds[0];
      return {
        dimensionId: cb.dimensionId,
        location: { x: cb.x, y: cb.y, z: cb.z },
        label: "Cama do Filho",
      };
    }
  }
  const bed = getCoupleBed(coupleId);
  if (bed && bed.center) {
    return { dimensionId: bed.dimensionId, location: bed.center, label: "Cama de Casal" };
  }
  const totems = getCoupleTotems(coupleId);
  if (totems.length > 0) {
    const t = totems[0];
    return {
      dimensionId: t.dimensionId,
      location: { x: t.x, y: t.y, z: t.z },
      label: "Totem de Terreno",
    };
  }
  return null;
}

// ===== ALTAR DE CASAMENTO & FESTA DE LUA DE MEL =====

const altarCooldowns = new Map();

export function placeWeddingAltar(player, block, consumeItemFn) {
  const rel = getRelationship(player.id);
  if (!rel || !RINGS[rel.ringType] || RINGS[rel.ringType].tier < 3) {
    player.sendMessage("§c[Altar] Apenas casais §bCasados §cou com §eEterno Compromisso §cpodem colocar o Altar de Casamento!");
    return;
  }

  const x = Math.floor(block.location.x) + 0.5;
  const y = Math.floor(block.location.y) + 1;
  const z = Math.floor(block.location.z) + 0.5;

  let entity;
  try {
    entity = player.dimension.spawnEntity("aneis:altar_casamento_ent", { x, y, z });
  } catch {
    player.sendMessage("§c[Altar] Não foi possível posicionar o Altar de Casamento aqui.");
    return;
  }

  if (!consumeItemFn()) {
    try {
      entity.remove();
    } catch {}
    return;
  }

  entity.addTag(`aneis_altar_couple:${rel.coupleId}`);
  entity.nameTag = `§d💍 Altar de Casamento\n§f${player.name} & ${rel.partnerName}`;

  try {
    player.playSound("beacon.activate");
  } catch {}
  player.sendMessage(
    "§d[Altar] §aAltar de Casamento posicionado! Interaja nele para celebrar a §eFesta de Casamento §ae ganhar §dLua de Mel por 3 dias§a! (Agache + interaja para recolher)"
  );
}

export function interactWeddingAltar(player, entity) {
  const rel = getRelationship(player.id);
  const coupleTag = entity.getTags().find((t) => t.startsWith("aneis_altar_couple:"));
  const ownerCoupleId = coupleTag ? coupleTag.slice("aneis_altar_couple:".length) : null;

  if (!rel || (ownerCoupleId && rel.coupleId !== ownerCoupleId)) {
    player.sendMessage("§c[Altar] Apenas o casal dono deste Altar pode usá-lo!");
    return;
  }

  if (player.isSneaking) {
    try {
      entity.remove();
      const inv = player.getComponent("minecraft:inventory");
      if (inv && inv.container) {
        inv.container.addItem(new ItemStack(ITEMS.ALTAR_CASAMENTO, 1));
      }
      player.playSound("beacon.deactivate");
      player.sendMessage("§d[Altar] §eAltar de Casamento recolhido para o seu inventário.");
    } catch {}
    return;
  }

  const now = system.currentTick;
  const nextAllowed = altarCooldowns.get(rel.coupleId) || 0;
  if (now < nextAllowed) {
    const daysLeft = Math.ceil((nextAllowed - now) / CONFIG.TICKS_PER_DAY);
    player.sendMessage(`§e[Altar] A próxima Festa de Casamento poderá ser celebrada em ${daysLeft} dia(s).`);
    return;
  }

  altarCooldowns.set(rel.coupleId, now + CONFIG.ALTAR_COOLDOWN_TICKS);
  const until = now + CONFIG.HONEYMOON_DURATION_TICKS;
  setHoneymoonUntil(player.id, until);

  const partner = rel.partnerIsDummy
    ? null
    : world.getAllPlayers().find((p) => p.id === rel.partnerId);
  if (partner && partner.isValid()) {
    setHoneymoonUntil(partner.id, until);
  }

  // Chuva de corações e música festiva
  try {
    for (let i = 0; i < 30; i++) {
      entity.dimension.spawnParticle("minecraft:heart_particle", {
        x: entity.location.x + (Math.random() - 0.5) * 3.5,
        y: entity.location.y + 1.0 + Math.random() * 2.2,
        z: entity.location.z + (Math.random() - 0.5) * 3.5,
      });
    }
  } catch {}

  for (const p of [player, partner]) {
    if (!p || !p.isValid()) continue;
    try {
      p.playSound("ui.toast.challenge_complete");
      p.playSound("firework.blast");
      p.onScreenDisplay.setTitle("§d💍 Festa de Casamento!", {
        subtitle: "§eLua de Mel ativada por 3 dias! ❤",
        fadeInDuration: 10,
        stayDuration: 80,
        fadeOutDuration: 20,
      });
    } catch {}
  }

  world.sendMessage(
    `§d💍 FESTA DE CASAMENTO! §f§l${player.name} §r§de §f§l${rel.partnerName} §r§dcelebraram no Altar e iniciaram uma §eLua de Mel de 3 dias §d(Regeneração I + Velocidade I + Absorção II)!`
  );
}

// ===== BAÚ DO FILHO (Depósito Automático de Coletas) =====

export function markChildChest(player, block, consumeItemFn) {
  const rel = getRelationship(player.id);
  if (!rel) {
    player.sendMessage("§c[Baú do Filho] Você precisa estar em um relacionamento!");
    return;
  }

  if (block.typeId !== "minecraft:chest" && block.typeId !== "minecraft:barrel") {
    player.sendMessage("§e[Baú do Filho] Use este item clicando em um §fBaú §eou §fBarril §epara marcá-lo como Baú do Filho!");
    return;
  }

  if (!consumeItemFn()) return;

  setCoupleChildChest(rel.coupleId, {
    dimensionId: block.dimension.id,
    x: Math.floor(block.location.x),
    y: Math.floor(block.location.y),
    z: Math.floor(block.location.z),
  });

  try {
    player.playSound("random.levelup");
    block.dimension.spawnParticle("minecraft:heart_particle", {
      x: block.location.x + 0.5,
      y: block.location.y + 1.2,
      z: block.location.z + 0.5,
    });
  } catch {}

  player.sendMessage(
    `§d[Baú do Filho] §aBaú marcado em §fX:${Math.floor(block.location.x)} Y:${Math.floor(block.location.y)} Z:${Math.floor(block.location.z)}§a! Seus filhos depositarão automaticamente itens coletados (caça, mineração e colheita) aqui quando passarem perto!`
  );
}

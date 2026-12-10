// Saint Craft v0.1.0 - Monumental Sanctuary (12 Houses of the Zodiac + Clock of Fire + Pope's Hall)
import { world, system, ItemStack, GameMode } from "@minecraft/server";
import { SANCTUARY_CFG, GOLD_IDS, CONSTELLATIONS, getHouseCenter } from "./config.js";
import { getSanctuaryState, saveSanctuaryState, getArmorRegistry, getPlayerData, savePlayerData } from "./storage.js";
import { giveItemSafe } from "./cosmo.js";

let buildQueue = [];
let isRunningQueue = false;

export function isInsideSanctuary(loc) {
  if (!loc) return false;
  return (
    loc.x >= SANCTUARY_CFG.minX &&
    loc.x <= SANCTUARY_CFG.maxX &&
    loc.z >= SANCTUARY_CFG.minZ &&
    loc.z <= SANCTUARY_CFG.maxZ
  );
}

function safeSetBlock(dim, x, y, z, blockId) {
  try {
    const b = dim.getBlock({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
    if (b) b.setType(blockId);
  } catch {}
}

function queueFill(x1, y1, z1, x2, y2, z2, blockId) {
  const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
  const minZ = Math.min(z1, z2), maxZ = Math.max(z1, z2);
  buildQueue.push({ minX, minY, minZ, maxX, maxY, maxZ, blockId });
}

function enqueueTemple(centerX, baseY, centerZ, isPope = false) {
  const hw = isPope ? 9 : 7;
  const hd = isPope ? 9 : 7;
  const h = isPope ? 11 : 9;

  // Clear interior air
  queueFill(centerX - hw, baseY + 1, centerZ - hd, centerX + hw, baseY + h + 3, centerZ + hd, "minecraft:air");
  // Solid marble foundation down 6 blocks
  queueFill(centerX - hw - 1, baseY - 6, centerZ - hd - 1, centerX + hw + 1, baseY, centerZ + hd + 1, "minecraft:stone_bricks");
  // Floor: polished quartz + golden border + central gold emblem
  queueFill(centerX - hw, baseY, centerZ - hd, centerX + hw, baseY, centerZ + hd, "minecraft:quartz_block");
  queueFill(centerX - hw, baseY, centerZ - hd, centerX + hw, baseY, centerZ - hd, "minecraft:gold_block");
  queueFill(centerX - hw, baseY, centerZ + hd, centerX + hw, baseY, centerZ + hd, "minecraft:gold_block");
  queueFill(centerX - 2, baseY, centerZ - 2, centerX + 2, baseY, centerZ + 2, isPope ? "minecraft:red_wool" : "minecraft:gold_block");

  // Greek marble columns along left & right walls
  for (let dz = -hd + 1; dz <= hd - 1; dz += 3) {
    queueFill(centerX - hw, baseY + 1, centerZ + dz, centerX - hw, baseY + h - 1, centerZ + dz, "minecraft:quartz_pillar");
    queueFill(centerX + hw, baseY + 1, centerZ + dz, centerX + hw, baseY + h - 1, centerZ + dz, "minecraft:quartz_pillar");
  }
  // Side low walls between columns so players can't skip around
  queueFill(centerX - hw, baseY + 1, centerZ - hd, centerX - hw, baseY + 4, centerZ + hd, "minecraft:smooth_quartz");
  queueFill(centerX + hw, baseY + 1, centerZ - hd, centerX + hw, baseY + 4, centerZ + hd, "minecraft:smooth_quartz");

  // Front & back arches (openings of width 5 in center)
  queueFill(centerX - hw, baseY + 1, centerZ + hd, centerX - 3, baseY + h - 1, centerZ + hd, "minecraft:quartz_block");
  queueFill(centerX + 3, baseY + 1, centerZ + hd, centerX + hw, baseY + h - 1, centerZ + hd, "minecraft:quartz_block");
  if (!isPope) {
    queueFill(centerX - hw, baseY + 1, centerZ - hd, centerX - 3, baseY + h - 1, centerZ - hd, "minecraft:quartz_block");
    queueFill(centerX + 3, baseY + 1, centerZ - hd, centerX + hw, baseY + h - 1, centerZ - hd, "minecraft:quartz_block");
  } else {
    // Solid grand back wall for Pope's Hall + Golden Throne & Pedestal
    queueFill(centerX - hw, baseY + 1, centerZ - hd, centerX + hw, baseY + h - 1, centerZ - hd, "minecraft:quartz_block");
    queueFill(centerX - 2, baseY + 1, centerZ - hd + 2, centerX + 2, baseY + 2, centerZ - hd + 4, "minecraft:gold_block");
    queueFill(centerX, baseY + 3, centerZ - hd + 3, centerX, baseY + 3, centerZ - hd + 3, "minecraft:beacon");
  }

  // Roof pediment (triangular Greek temple roof)
  queueFill(centerX - hw - 1, baseY + h, centerZ - hd - 1, centerX + hw + 1, baseY + h, centerZ + hd + 1, "minecraft:smooth_quartz");
  queueFill(centerX - hw + 2, baseY + h + 1, centerZ - hd, centerX + hw - 2, baseY + h + 1, centerZ + hd, "minecraft:gold_block");
  queueFill(centerX - hw + 4, baseY + h + 2, centerZ - hd, centerX + hw - 4, baseY + h + 2, centerZ + hd, "minecraft:smooth_quartz");

  // Golden braziers inside corners
  for (const [bx, bz] of [[-hw + 2, -hd + 2], [hw - 2, -hd + 2], [-hw + 2, hd - 2], [hw - 2, hd - 2]]) {
    queueFill(centerX + bx, baseY + 1, centerZ + bz, centerX + bx, baseY + 1, centerZ + bz, "minecraft:netherrack");
    queueFill(centerX + bx, baseY + 2, centerZ + bz, centerX + bx, baseY + 2, centerZ + bz, "minecraft:fire");
  }
}

function enqueueStaircase(fromZ, fromY, toZ, toY) {
  // Connects z = fromZ down to z = toZ (moving north, negative Z) climbing fromY -> toY
  const steps = Math.abs(fromZ - toZ);
  for (let i = 0; i <= steps; i++) {
    const z = fromZ - i;
    const y = Math.floor(fromY + ((toY - fromY) * i) / Math.max(1, steps));
    queueFill(-4, y - 4, z, 4, y, z, "minecraft:stone_bricks");
    queueFill(-3, y, z, 3, y, z, "minecraft:smooth_quartz");
    queueFill(-4, y + 1, z, -4, y + 2, z, "minecraft:quartz_pillar");
    queueFill(4, y + 1, z, 4, y + 2, z, "minecraft:quartz_pillar");
    queueFill(-3, y + 1, z, 3, y + 7, z, "minecraft:air");
  }
}

function enqueueClockOfFire(baseY) {
  // Towering Clock of Fire at X = -18, Z = -6 (visible from entrance 0,0!)
  const cx = -18, cz = -6;
  queueFill(cx - 4, baseY - 4, cz - 4, cx + 4, baseY + 26, cz + 4, "minecraft:stone_bricks");
  queueFill(cx - 5, baseY + 27, cz - 5, cx + 5, baseY + 37, cz + 5, "minecraft:smooth_quartz");
  queueFill(cx - 4, baseY + 28, cz - 4, cx + 4, baseY + 36, cz + 4, "minecraft:blackstone");
  // Golden clock rim
  queueFill(cx - 5, baseY + 27, cz + 5, cx + 5, baseY + 37, cz + 5, "minecraft:gold_block");
  queueFill(cx - 3, baseY + 29, cz + 5, cx + 3, baseY + 35, cz + 5, "minecraft:obsidian");
  // 12 Fire Flames around the clock face
  const flameOffsets = [
    [0, 35], [2, 34], [3, 32], [2, 30], [0, 29], [-2, 30],
    [-3, 32], [-2, 34], [0, 38], [3, 38], [-3, 38], [0, 39],
  ];
  for (const [ox, oy] of flameOffsets) {
    queueFill(cx + ox, baseY + oy, cz + 6, cx + ox, baseY + oy, cz + 6, "minecraft:netherrack");
    queueFill(cx + ox, baseY + oy + 1, cz + 6, cx + ox, baseY + oy + 1, cz + 6, "minecraft:soul_fire");
  }
  // Crown on top
  queueFill(cx - 2, baseY + 38, cz - 2, cx + 2, baseY + 41, cz + 2, "minecraft:gold_block");
}

export function startSanctuaryBuild(force = false) {
  const state = getSanctuaryState();
  if ((state.built || state.building) && !force) return;

  const overworld = world.getDimension("overworld");
  let baseY = state.baseY || 72;

  // Ensure chunks at (0,0)..(0,-310) are force-loaded while building!
  try {
    overworld.runCommand("tickingarea remove sc_sanc_a");
    overworld.runCommand("tickingarea remove sc_sanc_b");
    overworld.runCommand("tickingarea remove sc_sanc_c");
  } catch {}
  try {
    overworld.runCommand("tickingarea add -32 0 -100 32 0 24 sc_sanc_a true");
    overworld.runCommand("tickingarea add -32 0 -220 32 0 -101 sc_sanc_b true");
    overworld.runCommand("tickingarea add -32 0 -330 32 0 -221 sc_sanc_c true");
  } catch {}

  state.building = true;
  state.built = false;
  saveSanctuaryState(state);

  world.sendMessage("§6§l✦ O Santuário e as 12 Casas do Zodíaco estão sendo erguidos em (0, 0)...");

  // Wait 20 ticks for tickingareas to load chunks before detecting surface Y and filling!
  system.runTimeout(() => {
    try {
      for (let y = 125; y >= 58; y--) {
        const b = overworld.getBlock({ x: 0, y, z: 0 });
        if (b && b.typeId !== "minecraft:air" && b.typeId !== "minecraft:water") {
          baseY = Math.max(64, Math.min(95, y));
          break;
        }
      }
    } catch {}

    const stNow = getSanctuaryState();
    stNow.baseY = baseY;
    saveSanctuaryState(stNow);

    buildQueue = [];

    // 1. Entrance Plaza at (0, baseY, 0)
    queueFill(-12, baseY - 6, -12, 12, baseY, 12, "minecraft:stone_bricks");
    queueFill(-10, baseY, -10, 10, baseY, 10, "minecraft:smooth_quartz");
    queueFill(-3, baseY, -3, 3, baseY, 3, "minecraft:gold_block");
    queueFill(-12, baseY + 1, -12, 12, baseY + 12, 12, "minecraft:air");
    for (const x of [-8, 8]) {
      queueFill(x, baseY + 1, 8, x, baseY + 9, 8, "minecraft:quartz_pillar");
      queueFill(x, baseY + 10, 8, x, baseY + 10, 8, "minecraft:gold_block");
    }
    queueFill(-8, baseY + 10, 8, 8, baseY + 11, 8, "minecraft:smooth_quartz");

    // 2. Clock of Fire
    enqueueClockOfFire(baseY);

    // 3. Staircase from Entrance to House 1
    const h1 = getHouseCenter(1, baseY);
    enqueueStaircase(-10, baseY, h1.z + 7, h1.y);

    // 4. All 12 Houses + Connecting Staircases
    for (let h = 1; h <= 12; h++) {
      const c = getHouseCenter(h, baseY);
      enqueueTemple(c.x, c.y, c.z, false);
      const next = getHouseCenter(h + 1, baseY);
      enqueueStaircase(c.z - 8, c.y, next.z + (h === 12 ? 9 : 7), next.y);
    }

    // 5. Pope's Hall (Salão do Mestre) at Summit (13)
    const pope = getHouseCenter(13, baseY);
    enqueueTemple(pope.x, pope.y, pope.z, true);

    processBuildQueue();
  }, 25);
}

function processBuildQueue() {
  if (isRunningQueue) return;
  isRunningQueue = true;

  const overworld = world.getDimension("overworld");

  const runner = system.runInterval(() => {
    // Execute up to 12 native /fill commands per tick (super fast & clean!)
    let batch = 0;
    while (batch < 12 && buildQueue.length > 0) {
      const job = buildQueue.shift();
      const bid = job.blockId.replace("minecraft:", "");
      try {
        overworld.runCommand(
          `fill ${Math.floor(job.minX)} ${Math.floor(job.minY)} ${Math.floor(job.minZ)} ${Math.floor(job.maxX)} ${Math.floor(job.maxY)} ${Math.floor(job.maxZ)} ${bid}`
        );
      } catch {}
      batch++;
    }

    if (buildQueue.length === 0) {
      system.clearRun(runner);
      isRunningQueue = false;
      const st = getSanctuaryState();
      st.built = true;
      st.building = false;
      saveSanctuaryState(st);
      spawnSanctuaryNPCs();
      // Remove temporary tickingareas after NPCs spawn
      system.runTimeout(() => {
        try {
          overworld.runCommand("tickingarea remove sc_sanc_a");
          overworld.runCommand("tickingarea remove sc_sanc_b");
          overworld.runCommand("tickingarea remove sc_sanc_c");
        } catch {}
      }, 40);
      world.sendMessage(`§6§l✦ AS 12 CASAS DO ZODÍACO FORAM ERGUIDAS EM (0, ${st.baseY}, 0)! O Guarda do Santuário aguarda na entrada.`);
    }
  }, 1);
}

export function spawnSanctuaryNPCs() {
  const st = getSanctuaryState();
  const baseY = st.baseY || 70;
  const overworld = world.getDimension("overworld");
  const reg = getArmorRegistry();

  // Spawn Entrance Guard at (0, baseY + 1, 2) if not already present
  try {
    const existingGuards = overworld.getEntities({
      type: "saintcraft:guarda_santuario",
      location: { x: 0, y: baseY + 1, z: 2 },
      maxDistance: 14,
    });
    if (existingGuards.length === 0) {
      const g = overworld.spawnEntity("saintcraft:guarda_santuario", { x: 0.5, y: baseY + 1, z: 2.5 });
      g.nameTag = "§eGuarda do Santuário §7[Interagir]";
    }
  } catch {}

  // Spawn each Gold Saint Boss in their House if owned by NPC (no player protector)
  for (let i = 0; i < GOLD_IDS.length; i++) {
    const cid = GOLD_IDS[i];
    const houseNum = i + 1;
    const entry = reg[cid];
    if (entry && entry.state === "player" && entry.ownerId) continue;
    ensureGoldSaintSpawned(cid, houseNum);
  }
}

export function ensureGoldSaintSpawned(clothId, houseNum, scaledCosmo = 0) {
  const st = getSanctuaryState();
  const baseY = st.baseY || 70;
  const overworld = world.getDimension("overworld");
  const center = getHouseCenter(houseNum, baseY);
  const bossType = `saintcraft:boss_${clothId}`;

  try {
    const existing = overworld.getEntities({
      type: bossType,
      location: { x: center.x, y: center.y + 1, z: center.z },
      maxDistance: 14,
    });
    if (existing.length > 0) return existing[0];

    const boss = overworld.spawnEntity(bossType, { x: center.x + 0.5, y: center.y + 1, z: center.z + 0.5 });
    const c = CONSTELLATIONS[clothId];
    boss.nameTag = scaledCosmo > 0
      ? `§6★ Guardião de ${c.name} §7(Poder: ${scaledCosmo}) ★`
      : `§6★ ${c.guardian} de ${c.name} ★`;
    boss.setDynamicProperty("sc_house", houseNum);
    boss.setDynamicProperty("sc_cloth", clothId);
    if (scaledCosmo > 0) {
      boss.setDynamicProperty("sc_scaled_cosmo", scaledCosmo);
      const amp = scaledCosmo >= 3000 ? 2 : (scaledCosmo >= 1500 ? 1 : 0);
      boss.addEffect("strength", 200000, { amplifier: amp, showParticles: false });
      boss.addEffect("resistance", 200000, { amplifier: Math.min(2, amp), showParticles: false });
    }
    return boss;
  } catch {
    return null;
  }
}

// Tick: Sanctuary anti-skip barrier, Gold Saint arena confinement, and Pope's Hall Golden Dagger reward
export function tickSanctuaryRules(activeDuelPlayers) {
  const st = getSanctuaryState();
  if (!st.built) return;
  const baseY = st.baseY || 70;
  const overworld = world.getDimension("overworld");

  // 1. Confine all Gold Saint Bosses strictly inside their House
  for (let i = 0; i < GOLD_IDS.length; i++) {
    const cid = GOLD_IDS[i];
    const houseNum = i + 1;
    const center = getHouseCenter(houseNum, baseY);
    try {
      const bosses = overworld.getEntities({
        type: `saintcraft:boss_${cid}`,
        location: center,
        maxDistance: 40,
      });
      for (const boss of bosses) {
        const dx = Math.abs(boss.location.x - center.x);
        const dz = Math.abs(boss.location.z - center.z);
        if (dx > 6.5 || dz > 6.5) {
          boss.teleport({ x: center.x + 0.5, y: center.y + 1, z: center.z + 0.5 });
        }
      }
    } catch {}
  }

  // 2. Anti-skip barrier during 12 Houses ascent + Pope's Hall Golden Dagger check
  for (const player of world.getAllPlayers()) {
    if (player.dimension.id !== "minecraft:overworld") continue;
    if (!isInsideSanctuary(player.location)) continue;
    if (player.getGameMode() === GameMode.creative) continue;

    // Players in a direct duel via Guard are allowed in their duel house
    if (activeDuelPlayers.has(player.id)) continue;

    const data = getPlayerData(player);
    const maxAllowedHouse = Math.min(13, (data.highestHouseCleared || 0) + 1);

    // Determine which house zone player is currently entering based on Z
    // House h center is at Z = -h * 22; entering house h starts around Z < -(h * 22 - 8)
    const maxAllowedCenter = getHouseCenter(maxAllowedHouse, baseY);
    const barrierZ = maxAllowedCenter.z - 8; // Back exit of current uncleared house

    if (player.location.z < barrierZ && maxAllowedHouse <= 12) {
      // Push player back into their current house!
      player.teleport({ x: maxAllowedCenter.x + 0.5, y: maxAllowedCenter.y + 1, z: maxAllowedCenter.z + 2 });
      player.sendMessage(`§c§l[12 Casas] §cVocê não pode avançar para a próxima Casa sem derrotar o Cavaleiro da ${maxAllowedHouse}ª Casa!`);
      try {
        overworld.playSound("mob.endermen.portal", player.location, { volume: 0.8, pitch: 0.7 });
      } catch {}
      continue;
    }

    // Check if player reached Pope's Hall (13) after clearing all 12 Houses
    const pope = getHouseCenter(13, baseY);
    const distPope = Math.hypot(player.location.x - pope.x, player.location.z - pope.z);
    if (distPope < 5 && (data.highestHouseCleared || 0) >= 12 && !data.popeRewardClaimed) {
      data.popeRewardClaimed = true;
      savePlayerData(player, data);
      giveItemSafe(player, new ItemStack("saintcraft:adaga_dourada", 1));
      world.sendMessage(`§6§l✦ ${player.name} CONQUISTOU AS 12 CASAS, ALCANÇOU O SALÃO DO MESTRE E OBTEVE A ADAGA DOURADA [IKHOR]! ✦`);
      player.onScreenDisplay.setTitle("§6§lSALÃO DO MESTRE!", {
        subtitle: "§eVocê obteve a Adaga Dourada [Ikhor]!",
        fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20,
      });
      try {
        overworld.playSound("ui.toast.challenge_complete", player.location, { volume: 1.5, pitch: 1.0 });
      } catch {}
    }
  }
}

// Block protection inside Sanctuary
export function handleSanctuaryBreak(ev) {
  if (ev.player?.getGameMode() === GameMode.creative) return;
  if (ev.block?.dimension?.id === "minecraft:overworld" && isInsideSanctuary(ev.block.location)) {
    ev.cancel = true;
    ev.player?.sendMessage("§e[Santuário] Os templos das 12 Casas são protegidos pelo Cosmo de Atena!");
  }
}

export function handleSanctuaryPlace(ev) {
  if (ev.player?.getGameMode() === GameMode.creative) return;
  if (ev.block?.dimension?.id === "minecraft:overworld" && isInsideSanctuary(ev.block.location)) {
    ev.cancel = true;
  }
}

export function handleSanctuaryExplosion(ev) {
  if (ev.dimension?.id !== "minecraft:overworld") return;
  const impacted = ev.getImpactedBlocks();
  const filtered = impacted.filter((b) => !isInsideSanctuary(b.location));
  if (filtered.length !== impacted.length) {
    ev.setImpactedBlocks(filtered);
  }
}

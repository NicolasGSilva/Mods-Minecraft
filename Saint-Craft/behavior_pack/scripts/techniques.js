// Saint Craft v0.1.0 - All 17 Constellations Techniques, Visual Spectacle & Real Terrain Impact
import { world, system } from "@minecraft/server";
import { CONSTELLATIONS, UNARMED_TECHNIQUES } from "./config.js";
import { getPlayerData, savePlayerData } from "./storage.js";
import { getEquippedClothInfo, getDamageMultiplierForSense } from "./cosmo.js";
import { isInsideSanctuary } from "./sanctuary.js";

// Per-player technique cooldowns: Map<`${playerId}:${techId}`, expireTimeMs>
const cooldowns = new Map();

function spawnParticlesSafe(dim, particleId, loc, count = 1, spread = 0.6) {
  for (let i = 0; i < count; i++) {
    try {
      dim.spawnParticle(particleId, {
        x: loc.x + (Math.random() - 0.5) * spread * 2,
        y: loc.y + (Math.random() - 0.5) * spread * 2,
        z: loc.z + (Math.random() - 0.5) * spread * 2,
      });
    } catch {}
  }
}

function isProtectedTerrain(dim, loc) {
  return dim.id === "minecraft:overworld" && isInsideSanctuary(loc);
}

function applyTerrainSpectacle(dim, origin, dir, terrainType) {
  if (!terrainType || terrainType === "none") return;
  if (isProtectedTerrain(dim, origin)) return;

  try {
    if (terrainType === "crater_small") {
      dim.createExplosion(origin, 3.0, { breaksBlocks: true, causesFire: false });
    } else if (terrainType === "crater_med") {
      dim.createExplosion(origin, 4.8, { breaksBlocks: true, causesFire: false });
    } else if (terrainType === "crater_large") {
      dim.createExplosion(origin, 6.5, { breaksBlocks: true, causesFire: true });
    } else if (terrainType === "crater_massive") {
      // Explosão Galáctica / Titan's Nova: multi-crater cataclysm!
      dim.createExplosion(origin, 8.5, { breaksBlocks: true, causesFire: true });
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const sub = { x: origin.x + Math.cos(ang) * 5, y: origin.y, z: origin.z + Math.sin(ang) * 5 };
        if (!isProtectedTerrain(dim, sub)) {
          system.runTimeout(() => {
            try { dim.createExplosion(sub, 4.5, { breaksBlocks: true, causesFire: false }); } catch {}
          }, 4 + i * 3);
        }
      }
    } else if (terrainType === "ignite_crater") {
      dim.createExplosion(origin, 5.2, { breaksBlocks: true, causesFire: true });
    } else if (terrainType === "ignite_wave") {
      for (let step = 2; step <= 11; step++) {
        const p = { x: Math.floor(origin.x + dir.x * step), y: Math.floor(origin.y), z: Math.floor(origin.z + dir.z * step) };
        if (isProtectedTerrain(dim, p)) continue;
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const b = dim.getBlock({ x: p.x + dx, y: p.y, z: p.z + dz });
            if (b && b.typeId === "minecraft:air") b.setType("minecraft:fire");
          }
        }
      }
    } else if (terrainType === "freeze_small" || terrainType === "freeze_med" || terrainType === "freeze_massive") {
      const maxDist = terrainType === "freeze_massive" ? 16 : (terrainType === "freeze_med" ? 10 : 7);
      const halfWidth = terrainType === "freeze_massive" ? 5 : (terrainType === "freeze_med" ? 3 : 2);
      for (let step = 2; step <= maxDist; step++) {
        const cx = Math.floor(origin.x + dir.x * step);
        const cy = Math.floor(origin.y + dir.y * step);
        const cz = Math.floor(origin.z + dir.z * step);
        if (isProtectedTerrain(dim, { x: cx, y: cy, z: cz })) continue;
        const w = Math.min(halfWidth, Math.ceil((step / maxDist) * halfWidth) + 1);
        for (let dx = -w; dx <= w; dx++) {
          for (let dz = -w; dz <= w; dz++) {
            for (let dy = -1; dy <= 1; dy++) {
              const b = dim.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
              if (!b) continue;
              if (b.typeId === "minecraft:water" || b.typeId === "minecraft:flowing_water") {
                b.setType("minecraft:blue_ice");
              } else if (b.typeId !== "minecraft:air" && b.typeId !== "minecraft:bedrock" && dy <= 0) {
                if (Math.random() < 0.7) b.setType("minecraft:packed_ice");
              } else if (b.typeId === "minecraft:air" && dy === 1 && Math.random() < 0.45) {
                b.setType("minecraft:snow_layer");
              }
            }
          }
        }
      }
    } else if (terrainType === "slice_ground") {
      // Excalibur sharp trench slash!
      for (let step = 2; step <= 14; step++) {
        const px = Math.floor(origin.x + dir.x * step);
        const py = Math.floor(origin.y + dir.y * step);
        const pz = Math.floor(origin.z + dir.z * step);
        if (isProtectedTerrain(dim, { x: px, y: py, z: pz })) continue;
        for (let dy = -1; dy <= 2; dy++) {
          const b = dim.getBlock({ x: px, y: py + dy, z: pz });
          if (b && b.typeId !== "minecraft:bedrock" && b.typeId !== "minecraft:obsidian") {
            b.setType("minecraft:air");
          }
        }
      }
    } else if (terrainType === "lightning_storm") {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const dist = 3 + Math.random() * 7;
        const boltLoc = { x: origin.x + Math.cos(ang) * dist, y: origin.y, z: origin.z + Math.sin(ang) * dist };
        if (!isProtectedTerrain(dim, boltLoc)) {
          system.runTimeout(() => {
            try { dim.spawnEntity("minecraft:lightning_bolt", boltLoc); } catch {}
          }, i * 2);
        }
      }
    } else if (terrainType === "shockwave") {
      dim.createExplosion(origin, 2.2, { breaksBlocks: true, causesFire: false });
    }
  } catch {}
}

function damageTargetsInRadius(caster, center, radius, damage, extraEffect = null, knockback = 1.2) {
  const dim = caster.dimension;
  const targets = dim.getEntities({ location: center, maxDistance: radius });
  for (const t of targets) {
    if (t.id === caster.id) continue;
    if (t.typeId === "minecraft:item" || t.typeId === "minecraft:xp_orb") continue;
    if (t.typeId === "saintcraft:guarda_santuario" || t.typeId.startsWith("saintcraft:pandora_")) continue;
    try {
      t.applyDamage(damage, { damagingEntity: caster });
      if (knockback > 0) {
        const dx = t.location.x - center.x;
        const dz = t.location.z - center.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        t.applyKnockback(dx / len, dz / len, knockback, 0.45);
      }
      if (extraEffect) extraEffect(t);
    } catch {}
  }
}

export function executeTechnique(caster, tech, dmgMult = 1.0, clothName = "Cosmo") {
  const dim = caster.dimension;
  const eye = caster.getHeadLocation ? caster.getHeadLocation() : { x: caster.location.x, y: caster.location.y + 1.5, z: caster.location.z };
  const dir = caster.getViewDirection ? caster.getViewDirection() : { x: 0, y: 0, z: 1 };
  const finalDmg = Math.round(tech.damage * dmgMult);
  const pId = tech.particle || "minecraft:totem_particle";

  // Dramatic shout for players & bosses
  const casterName = caster.name || caster.nameTag || "Cavaleiro";
  const nearbyPlayers = dim.getPlayers({ location: caster.location, maxDistance: 36 });
  for (const pl of nearbyPlayers) {
    pl.sendMessage(`§6✦ §f${casterName}§7: §e§l${tech.name.toUpperCase()}!`);
  }

  switch (tech.kind) {
    case "beam":
    case "impact_beam":
    case "frost_beam": {
      const range = tech.kind === "beam" ? 16 : 22;
      let hitPos = { x: eye.x + dir.x * range, y: eye.y + dir.y * range, z: eye.z + dir.z * range };
      dim.playSound("mob.blaze.shoot", eye, { volume: 1.2, pitch: 0.9 });

      for (let s = 1; s <= range; s += 1.2) {
        const pt = { x: eye.x + dir.x * s, y: eye.y + dir.y * s, z: eye.z + dir.z * s };
        spawnParticlesSafe(dim, pId, pt, 3, 0.45);
        const hits = dim.getEntities({ location: pt, maxDistance: 2.3 });
        for (const h of hits) {
          if (h.id === caster.id || h.typeId === "minecraft:item") continue;
          hitPos = pt;
          damageTargetsInRadius(caster, pt, tech.kind === "beam" ? 2.5 : 4.5, finalDmg, (t) => {
            if (tech.kind === "frost_beam") t.addEffect("slowness", 160, { amplifier: 4 });
            if (tech.id === "agulha_escarlate" || tech.id === "antares") t.addEffect("poison", 120, { amplifier: 2 });
            if (tech.id === "ondas_inferno") t.addEffect("wither", 120, { amplifier: 2 });
          }, 1.5);
          s = range + 1;
          break;
        }
      }
      if (tech.kind === "frost_beam") {
        applyTerrainSpectacle(dim, eye, dir, tech.terrain);
        dim.playSound("random.glass", hitPos, { volume: 1.5, pitch: 0.6 });
      } else {
        applyTerrainSpectacle(dim, hitPos, dir, tech.terrain);
        if (tech.kind === "impact_beam") {
          dim.playSound("random.explode", hitPos, { volume: 1.4, pitch: 0.85 });
          spawnParticlesSafe(dim, "minecraft:huge_explosion_emitter", hitPos, 1, 0.5);
        }
      }
      break;
    }

    case "barrage": {
      dim.playSound("random.fizz", eye, { volume: 1.2, pitch: 1.5 });
      for (let b = 0; b < 5; b++) {
        system.runTimeout(() => {
          const spreadDir = {
            x: dir.x + (Math.random() - 0.5) * 0.25,
            y: dir.y + (Math.random() - 0.5) * 0.15,
            z: dir.z + (Math.random() - 0.5) * 0.25,
          };
          for (let s = 2; s <= 15; s += 2) {
            const pt = { x: eye.x + spreadDir.x * s, y: eye.y + spreadDir.y * s, z: eye.z + spreadDir.z * s };
            spawnParticlesSafe(dim, pId, pt, 2, 0.35);
            damageTargetsInRadius(caster, pt, 2.2, Math.max(4, Math.round(finalDmg * 0.35)), null, 0.7);
          }
          if (b === 4) {
            const endPt = { x: eye.x + dir.x * 12, y: eye.y + dir.y * 12, z: eye.z + dir.z * 12 };
            applyTerrainSpectacle(dim, endPt, dir, tech.terrain);
          }
        }, b * 2);
      }
      break;
    }

    case "wave":
    case "fire_wave":
    case "frost_cone":
    case "cone_devastation": {
      const dist = tech.kind === "cone_devastation" ? 16 : 12;
      dim.playSound("mob.enderdragon.growl", eye, { volume: 1.1, pitch: 1.2 });
      for (let s = 2; s <= dist; s += 1.5) {
        const pt = { x: eye.x + dir.x * s, y: eye.y + dir.y * s, z: eye.z + dir.z * s };
        spawnParticlesSafe(dim, pId, pt, 6, 1.2);
        damageTargetsInRadius(caster, pt, 3.6, finalDmg, (t) => {
          if (tech.kind === "fire_wave") t.setOnFire(6, true);
          if (tech.kind === "frost_cone") t.addEffect("slowness", 120, { amplifier: 3 });
        }, 1.8);
      }
      const impact = { x: eye.x + dir.x * (dist * 0.65), y: caster.location.y, z: eye.z + dir.z * (dist * 0.65) };
      applyTerrainSpectacle(dim, tech.kind === "frost_cone" || tech.kind === "fire_wave" || tech.terrain === "slice_ground" ? caster.location : impact, dir, tech.terrain);
      break;
    }

    case "galactic_explosion":
    case "fire_nova":
    case "plasma_storm":
    case "heaven_treasure":
    case "aoe":
    case "frost_aoe":
    case "poison_aoe":
    case "vortex_aoe":
    case "soul_drain": {
      const rad = tech.radius || 9;
      const center = { x: caster.location.x + dir.x * 4, y: caster.location.y + 0.5, z: caster.location.z + dir.z * 4 };
      dim.playSound("ambient.weather.thunder", center, { volume: 1.6, pitch: 0.7 });
      dim.playSound("random.explode", center, { volume: 1.6, pitch: 0.7 });

      // Grand particle ring spectacle
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2;
        spawnParticlesSafe(dim, pId, {
          x: center.x + Math.cos(ang) * (rad * 0.6),
          y: center.y + 1.2,
          z: center.z + Math.sin(ang) * (rad * 0.6),
        }, 2, 0.8);
      }

      damageTargetsInRadius(caster, center, rad, finalDmg, (t) => {
        if (tech.kind === "frost_aoe") t.addEffect("slowness", 160, { amplifier: 4 });
        if (tech.kind === "poison_aoe") t.addEffect("poison", 140, { amplifier: 2 });
        if (tech.kind === "heaven_treasure") {
          t.addEffect("blindness", 140, { amplifier: 1 });
          t.addEffect("weakness", 140, { amplifier: 3 });
          t.addEffect("slowness", 140, { amplifier: 2 });
        }
        if (tech.kind === "soul_drain") {
          t.addEffect("wither", 120, { amplifier: 2 });
          const hp = caster.getComponent("minecraft:health");
          if (hp) hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + 4));
        }
        if (tech.kind === "fire_nova") t.setOnFire(8, true);
      }, tech.kind === "vortex_aoe" ? -1.4 : 2.2);

      applyTerrainSpectacle(dim, center, dir, tech.terrain);
      break;
    }

    case "dash_slam": {
      try { caster.applyKnockback(dir.x, dir.z, 2.8, 0.55); } catch {}
      dim.playSound("mob.irongolem.throw", caster.location, { volume: 1.3, pitch: 0.8 });
      system.runTimeout(() => {
        spawnParticlesSafe(dim, pId, caster.location, 18, 2.0);
        damageTargetsInRadius(caster, caster.location, 6, finalDmg, null, 2.0);
        applyTerrainSpectacle(dim, caster.location, dir, tech.terrain);
      }, 8);
      break;
    }

    case "shield":
    case "repel_shield": {
      const durTicks = (tech.duration || 8) * 20;
      caster.addEffect("resistance", durTicks, { amplifier: 3, showParticles: true });
      caster.addEffect("absorption", durTicks, { amplifier: 2, showParticles: false });
      dim.playSound("beacon.activate", caster.location, { volume: 1.2, pitch: 1.3 });
      spawnParticlesSafe(dim, pId, caster.location, 20, 1.8);
      if (tech.kind === "repel_shield") {
        damageTargetsInRadius(caster, caster.location, tech.radius || 6, finalDmg, null, 2.5);
      }
      break;
    }

    case "chain_pull": {
      dim.playSound("block.chain.place", eye, { volume: 1.3, pitch: 0.8 });
      for (let s = 2; s <= 14; s += 1.5) {
        const pt = { x: eye.x + dir.x * s, y: eye.y + dir.y * s, z: eye.z + dir.z * s };
        spawnParticlesSafe(dim, pId, pt, 2, 0.3);
        const hits = dim.getEntities({ location: pt, maxDistance: 2.5 });
        for (const h of hits) {
          if (h.id === caster.id || h.typeId === "minecraft:item") continue;
          try {
            h.applyDamage(finalDmg, { damagingEntity: caster });
            h.addEffect("slowness", 100, { amplifier: 4 });
            h.teleport({ x: caster.location.x + dir.x * 2, y: caster.location.y, z: caster.location.z + dir.z * 2 });
          } catch {}
          s = 99;
          break;
        }
      }
      break;
    }

    case "illusion": {
      dim.playSound("mob.endermen.stare", eye, { volume: 1.2, pitch: 0.7 });
      const targetPt = { x: eye.x + dir.x * 8, y: eye.y + dir.y * 8, z: eye.z + dir.z * 8 };
      spawnParticlesSafe(dim, pId, targetPt, 20, 2.5);
      damageTargetsInRadius(caster, targetPt, 7, finalDmg, (t) => {
        t.addEffect("blindness", 120, { amplifier: 1 });
        t.addEffect("nausea", 160, { amplifier: 1 });
        t.addEffect("weakness", 120, { amplifier: 2 });
      }, 0.5);
      break;
    }

    case "flight_boost": {
      try { caster.applyKnockback(dir.x, dir.z, 2.4, 1.35); } catch {}
      caster.addEffect("slow_falling", 140, { amplifier: 0, showParticles: false });
      dim.playSound("mob.enderdragon.flap", caster.location, { volume: 1.2, pitch: 1.3 });
      spawnParticlesSafe(dim, pId, caster.location, 16, 1.4);
      break;
    }
  }
}

export function castSelectedTechnique(player) {
  const data = getPlayerData(player);
  if (!data.cosmoUnlocked) {
    player.sendMessage("§c[Cosmo] Você ainda não despertou o 6º Sentido! Derrote 30 mobs hostis primeiro.");
    return;
  }

  const eqInfo = getEquippedClothInfo(player);
  const techList = eqInfo.complete ? CONSTELLATIONS[eqInfo.baseId].techniques : UNARMED_TECHNIQUES;
  const idx = (data.selectedTech || 0) % techList.length;
  const tech = techList[idx];

  if (data.sense < tech.senseReq) {
    player.sendMessage(`§c[Cosmo] A técnica §e${tech.name}§c exige o §6${tech.senseReq}º Sentido§c!`);
    return;
  }

  const cdKey = `${player.id}:${tech.id}`;
  const now = Date.now();
  const exp = cooldowns.get(cdKey) || 0;
  if (now < exp) {
    const rem = ((exp - now) / 1000).toFixed(1);
    player.sendMessage(`§7[${tech.name}] Em recarga: §f${rem}s`);
    return;
  }

  if (data.cosmo < tech.cost) {
    player.sendMessage(`§c[Cosmo] Cosmo insuficiente! Necessário §f${tech.cost}§c (atual: §f${Math.floor(data.cosmo)}§c).`);
    return;
  }

  data.cosmo -= tech.cost;
  savePlayerData(player, data);
  cooldowns.set(cdKey, now + tech.cooldown * 1000);

  let dmgMult = getDamageMultiplierForSense(data.sense);
  if (eqInfo.isDivine) dmgMult *= 1.6;
  const clothName = eqInfo.complete ? CONSTELLATIONS[eqInfo.baseId].name : "Cosmo";
  executeTechnique(player, tech, dmgMult, clothName);
}

export function cycleTechnique(player) {
  const data = getPlayerData(player);
  const eqInfo = getEquippedClothInfo(player);
  const techList = eqInfo.complete ? CONSTELLATIONS[eqInfo.baseId].techniques : UNARMED_TECHNIQUES;
  data.selectedTech = ((data.selectedTech || 0) + 1) % techList.length;
  savePlayerData(player, data);
  const sel = techList[data.selectedTech];
  player.sendMessage(`§e[Técnica] §f${sel.name} §7(Custo: §b${sel.cost} Cosmo§7 | Requer ${sel.senseReq}º Sentido)`);
  try { player.dimension.playSound("random.click", player.location, { volume: 0.7, pitch: 1.4 }); } catch {}
}

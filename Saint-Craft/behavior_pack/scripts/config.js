// Saint Craft v0.1.0 - Global Configuration & Data Tables

export const ADDON_VERSION = "0.1.0";
export const KILLS_TO_UNLOCK = 30;

export const SENSE_THRESHOLDS = {
  6: 100,   // Mínimo para Armadura de Bronze
  7: 1000,  // Mínimo para Armadura de Ouro
  8: 3000,  // Mínimo para Armadura Divina
};

export const COSMO_REGEN = {
  moving: 1,
  still: 3,
};

export const DIVINE_DRAIN_PER_SEC = 15;
export const PANDORA_REPAIR_PER_TICK = 4; // A cada 5s dentro da Caixa de Pandora

export const IKHOR_ITEMS = [
  "saintcraft:adaga_dourada",
  "saintcraft:pulseira_flores",
];

export const ARMOR_SLOTS = ["helmet", "chestplate", "leggings", "boots"];

export const BRONZE_IDS = ["pegaso", "dragao", "cisne", "andromeda", "fenix"];
export const GOLD_IDS = [
  "aries", "touro", "gemeos", "cancer", "leao", "virgem",
  "libra", "escorpiao", "sagitario", "capricornio", "aquario", "peixes",
];
export const ALL_BASE_CLOTHS = [...BRONZE_IDS, ...GOLD_IDS];

export const UNARMED_TECHNIQUES = [
  {
    id: "disparo_cosmo",
    name: "Disparo de Cosmo",
    cost: 15,
    cooldown: 2,
    senseReq: 6,
    damage: 5,
    kind: "beam",
    particle: "minecraft:endrod",
    terrain: "none",
  },
  {
    id: "onda_cosmo",
    name: "Onda de Cosmo",
    cost: 30,
    cooldown: 5,
    senseReq: 6,
    damage: 7,
    kind: "aoe",
    radius: 5,
    particle: "minecraft:endrod",
    terrain: "none",
  },
];

export const KNIGHT_BUFFS = [
  { id: "velocidade_luz", name: "Velocidade da Luz", cost: 25, duration: 20, senseReq: 6, effect: "speed", ampBase: 1 },
  { id: "punho_cosmico", name: "Punho Cósmico", cost: 30, duration: 20, senseReq: 6, effect: "strength", ampBase: 1 },
  { id: "salto_meteorico", name: "Salto Meteórico", cost: 20, duration: 20, senseReq: 6, effect: "jump_boost", ampBase: 1 },
  { id: "barreira_cosmo", name: "Barreira de Cosmo", cost: 40, duration: 20, senseReq: 7, effect: "resistance", ampBase: 1 },
  { id: "regeneracao_cosmica", name: "Regeneração Cósmica", cost: 45, duration: 15, senseReq: 7, effect: "regeneration", ampBase: 1 },
];

export const CONSTELLATIONS = {
  // === 5 BRONZES ===
  pegaso: {
    id: "pegaso", name: "Pégaso", tier: "bronze", color: "§b",
    particle: "minecraft:endrod",
    passive: "Velocidade extra e poder de milagre com vida baixa",
    techniques: [
      { id: "meteoro_pegaso", name: "Meteoro de Pégaso", cost: 25, cooldown: 3, senseReq: 6, damage: 10, kind: "barrage", particle: "minecraft:endrod", terrain: "none" },
      { id: "cometa_pegaso", name: "Cometa de Pégaso", cost: 55, cooldown: 8, senseReq: 6, damage: 20, kind: "impact_beam", particle: "minecraft:blue_flame_particle", terrain: "crater_small" },
      { id: "turbilhao_pegaso", name: "Turbilhão de Pégaso", cost: 110, cooldown: 14, senseReq: 7, damage: 34, kind: "dash_slam", particle: "minecraft:totem_particle", terrain: "crater_med" },
    ],
  },
  dragao: {
    id: "dragao", name: "Dragão", tier: "bronze", color: "§a",
    particle: "minecraft:villager_happy",
    passive: "Escudo natural com resistência frontal",
    techniques: [
      { id: "colera_dragao", name: "Cólera do Dragão", cost: 30, cooldown: 4, senseReq: 6, damage: 13, kind: "wave", particle: "minecraft:villager_happy", terrain: "shockwave" },
      { id: "escudo_dragao", name: "Escudo do Dragão", cost: 35, cooldown: 10, senseReq: 6, damage: 0, kind: "shield", duration: 8, particle: "minecraft:totem_particle", terrain: "none" },
      { id: "cem_dragoes", name: "Cólera dos Cem Dragões", cost: 120, cooldown: 15, senseReq: 7, damage: 36, kind: "cone_devastation", particle: "minecraft:villager_happy", terrain: "crater_med" },
    ],
  },
  cisne: {
    id: "cisne", name: "Cisne", tier: "bronze", color: "§b",
    particle: "minecraft:snowflake_particle",
    passive: "Imunidade a gelo e agilidade glacial",
    techniques: [
      { id: "po_diamante", name: "Pó de Diamante", cost: 25, cooldown: 4, senseReq: 6, damage: 11, kind: "frost_cone", particle: "minecraft:snowflake_particle", terrain: "freeze_small" },
      { id: "trovao_aurora", name: "Trovão Aurora", cost: 55, cooldown: 9, senseReq: 6, damage: 19, kind: "frost_aoe", radius: 7, particle: "minecraft:snowflake_particle", terrain: "freeze_med" },
      { id: "execucao_aurora_bronze", name: "Execução Aurora", cost: 125, cooldown: 16, senseReq: 7, damage: 38, kind: "frost_beam", particle: "minecraft:snowflake_particle", terrain: "freeze_massive" },
    ],
  },
  andromeda: {
    id: "andromeda", name: "Andrômeda", tier: "bronze", color: "§d",
    particle: "minecraft:heart_particle",
    passive: "Regeneração leve e proteção de correntes",
    techniques: [
      { id: "corrente_nebulosa", name: "Corrente Nebulosa", cost: 25, cooldown: 4, senseReq: 6, damage: 10, kind: "chain_pull", particle: "minecraft:endrod", terrain: "none" },
      { id: "defesa_circular", name: "Defesa Circular", cost: 40, cooldown: 10, senseReq: 6, damage: 8, kind: "repel_shield", radius: 6, particle: "minecraft:dragon_breath_trail", terrain: "none" },
      { id: "tempestade_nebulosa", name: "Tempestade Nebulosa", cost: 120, cooldown: 16, senseReq: 7, damage: 35, kind: "vortex_aoe", radius: 10, particle: "minecraft:dragon_breath_trail", terrain: "shockwave" },
    ],
  },
  fenix: {
    id: "fenix", name: "Fênix", tier: "bronze", color: "§c",
    particle: "minecraft:basic_flame_particle",
    passive: "Imunidade a fogo + Ressurreição da Fênix",
    techniques: [
      { id: "ave_fenix", name: "Ave Fênix", cost: 35, cooldown: 5, senseReq: 6, damage: 14, kind: "fire_wave", particle: "minecraft:basic_flame_particle", terrain: "ignite_wave" },
      { id: "golpe_fantasma", name: "Golpe Fantasma de Fênix", cost: 50, cooldown: 10, senseReq: 6, damage: 16, kind: "illusion", particle: "minecraft:dragon_breath_trail", terrain: "none" },
      { id: "explosao_cinzas", name: "Explosão das Cinzas", cost: 130, cooldown: 16, senseReq: 7, damage: 40, kind: "fire_nova", radius: 10, particle: "minecraft:lava_particle", terrain: "ignite_crater" },
    ],
  },

  // === 12 OUROS ===
  aries: {
    id: "aries", name: "Áries", tier: "gold", house: 1, guardian: "Skamar", color: "§6",
    particle: "minecraft:totem_particle",
    passive: "Teleporte curto e reparo cósmico",
    techniques: [
      { id: "revolucao_estelar", name: "Revolução Estelar", cost: 45, cooldown: 5, senseReq: 7, damage: 22, kind: "barrage", particle: "minecraft:totem_particle", terrain: "crater_small" },
      { id: "muralha_cristal", name: "Muralha de Cristal", cost: 50, cooldown: 10, senseReq: 7, damage: 14, kind: "repel_shield", radius: 7, particle: "minecraft:endrod", terrain: "none" },
      { id: "extincao_estelar", name: "Extinção Estelar", cost: 160, cooldown: 18, senseReq: 7, damage: 52, kind: "impact_beam", particle: "minecraft:totem_particle", terrain: "crater_large" },
    ],
  },
  touro: {
    id: "touro", name: "Touro", tier: "gold", house: 2, guardian: "Takumi", color: "§6",
    particle: "minecraft:explosion_particle",
    passive: "Força colossal e estabilidade absoluta",
    techniques: [
      { id: "grande_chifre", name: "Grande Chifre", cost: 45, cooldown: 5, senseReq: 7, damage: 25, kind: "wave", particle: "minecraft:totem_particle", terrain: "crater_small" },
      { id: "postura_inabalavel", name: "Postura Inabalável", cost: 45, cooldown: 12, senseReq: 7, damage: 0, kind: "shield", duration: 10, particle: "minecraft:totem_particle", terrain: "none" },
      { id: "titans_nova", name: "Titan's Nova", cost: 175, cooldown: 18, senseReq: 7, damage: 58, kind: "fire_nova", radius: 12, particle: "minecraft:huge_explosion_emitter", terrain: "crater_massive" },
    ],
  },
  gemeos: {
    id: "gemeos", name: "Gêmeos", tier: "gold", house: 3, guardian: "Saga", color: "§6",
    particle: "minecraft:dragon_breath_trail",
    passive: "Poder cósmico amplificado",
    techniques: [
      { id: "explosao_estelar", name: "Explosão Estelar", cost: 50, cooldown: 5, senseReq: 7, damage: 24, kind: "barrage", particle: "minecraft:dragon_breath_trail", terrain: "crater_small" },
      { id: "outra_dimensao", name: "Outra Dimensão", cost: 75, cooldown: 12, senseReq: 7, damage: 26, kind: "vortex_aoe", radius: 11, particle: "minecraft:portal_reverse_particle", terrain: "shockwave" },
      { id: "explosao_galactica", name: "Explosão Galáctica", cost: 200, cooldown: 20, senseReq: 7, damage: 68, kind: "galactic_explosion", radius: 14, particle: "minecraft:huge_explosion_emitter", terrain: "crater_massive" },
    ],
  },
  cancer: {
    id: "cancer", name: "Câncer", tier: "gold", house: 4, guardian: "Jinu", color: "§6",
    particle: "minecraft:blue_flame_particle",
    passive: "Dreno espiritual ao abater inimigos",
    techniques: [
      { id: "fogo_fatuo", name: "Fogo Fátuo", cost: 40, cooldown: 4, senseReq: 7, damage: 20, kind: "barrage", particle: "minecraft:blue_flame_particle", terrain: "none" },
      { id: "almas_yomotsu", name: "Almas do Yomotsu", cost: 65, cooldown: 10, senseReq: 7, damage: 24, kind: "soul_drain", radius: 9, particle: "minecraft:blue_flame_particle", terrain: "none" },
      { id: "ondas_inferno", name: "Ondas do Inferno", cost: 165, cooldown: 18, senseReq: 7, damage: 54, kind: "impact_beam", particle: "minecraft:blue_flame_particle", terrain: "crater_med" },
    ],
  },
  leao: {
    id: "leao", name: "Leão", tier: "gold", house: 5, guardian: "Wukong", color: "§6",
    particle: "minecraft:electric_spark_particle",
    passive: "Velocidade da luz em combate",
    techniques: [
      { id: "capsula_poder", name: "Cápsula do Poder", cost: 45, cooldown: 4, senseReq: 7, damage: 23, kind: "impact_beam", particle: "minecraft:electric_spark_particle", terrain: "crater_small" },
      { id: "presas_leao", name: "Presas do Leão", cost: 55, cooldown: 8, senseReq: 7, damage: 26, kind: "dash_slam", particle: "minecraft:electric_spark_particle", terrain: "shockwave" },
      { id: "relampago_plasma", name: "Relâmpago de Plasma", cost: 175, cooldown: 16, senseReq: 7, damage: 58, kind: "plasma_storm", radius: 12, particle: "minecraft:electric_spark_particle", terrain: "lightning_storm" },
    ],
  },
  virgem: {
    id: "virgem", name: "Virgem", tier: "gold", house: 6, guardian: "Greed", color: "§6",
    particle: "minecraft:totem_particle",
    passive: "Regeneração de Cosmo acelerada (+1/s extra)",
    techniques: [
      { id: "rendicao_divina", name: "Rendição Divina", cost: 50, cooldown: 5, senseReq: 7, damage: 24, kind: "aoe", radius: 9, particle: "minecraft:totem_particle", terrain: "shockwave" },
      { id: "seis_existencias", name: "Ciclo das Seis Existências", cost: 70, cooldown: 11, senseReq: 7, damage: 28, kind: "illusion", particle: "minecraft:dragon_breath_trail", terrain: "none" },
      { id: "tesouro_ceu", name: "Tesouro do Céu", cost: 190, cooldown: 20, senseReq: 7, damage: 60, kind: "heaven_treasure", radius: 13, particle: "minecraft:totem_particle", terrain: "crater_med" },
    ],
  },
  libra: {
    id: "libra", name: "Libra", tier: "gold", house: 7, guardian: "Gustavo", color: "§6",
    particle: "minecraft:totem_particle",
    passive: "Equilíbrio supremo de ataque e defesa",
    techniques: [
      { id: "colera_libra", name: "Cólera do Dragão Dourado", cost: 45, cooldown: 5, senseReq: 7, damage: 24, kind: "wave", particle: "minecraft:totem_particle", terrain: "crater_small" },
      { id: "escudos_libra", name: "Escudos de Libra", cost: 50, cooldown: 11, senseReq: 7, damage: 0, kind: "shield", duration: 10, particle: "minecraft:totem_particle", terrain: "none" },
      { id: "cem_dragoes_libra", name: "Cólera dos Cem Dragões", cost: 185, cooldown: 18, senseReq: 7, damage: 62, kind: "cone_devastation", particle: "minecraft:totem_particle", terrain: "crater_large" },
    ],
  },
  escorpiao: {
    id: "escorpiao", name: "Escorpião", tier: "gold", house: 8, guardian: "Milo", color: "§6",
    particle: "minecraft:redstone_ore_dust_particle",
    passive: "Ataques acumulam veneno escarlate",
    techniques: [
      { id: "agulha_escarlate", name: "Agulha Escarlate", cost: 35, cooldown: 3, senseReq: 7, damage: 20, kind: "beam", particle: "minecraft:redstone_ore_dust_particle", terrain: "none" },
      { id: "restricao", name: "Restrição", cost: 50, cooldown: 10, senseReq: 7, damage: 15, kind: "chain_pull", particle: "minecraft:redstone_ore_dust_particle", terrain: "none" },
      { id: "antares", name: "Agulha Escarlate: Antares", cost: 170, cooldown: 18, senseReq: 7, damage: 60, kind: "impact_beam", particle: "minecraft:redstone_ore_dust_particle", terrain: "crater_med" },
    ],
  },
  sagitario: {
    id: "sagitario", name: "Sagitário", tier: "gold", house: 9, guardian: "Aiolos", color: "§6",
    particle: "minecraft:totem_particle",
    passive: "Queda suave e precisão suprema",
    techniques: [
      { id: "flecha_dourada", name: "Flecha Dourada", cost: 45, cooldown: 4, senseReq: 7, damage: 26, kind: "impact_beam", particle: "minecraft:totem_particle", terrain: "crater_small" },
      { id: "voo_sagitario", name: "Voo de Sagitário", cost: 35, cooldown: 7, senseReq: 7, damage: 0, kind: "flight_boost", particle: "minecraft:totem_particle", terrain: "none" },
      { id: "trovao_atomico", name: "Trovão Atômico", cost: 180, cooldown: 18, senseReq: 7, damage: 62, kind: "barrage", particle: "minecraft:totem_particle", terrain: "crater_large" },
    ],
  },
  capricornio: {
    id: "capricornio", name: "Capricórnio", tier: "gold", house: 10, guardian: "Shura", color: "§6",
    particle: "minecraft:totem_particle",
    passive: "Lâmina Excalibur nos golpes corpo a corpo",
    techniques: [
      { id: "corte_excalibur", name: "Corte Excalibur", cost: 45, cooldown: 4, senseReq: 7, damage: 25, kind: "wave", particle: "minecraft:totem_particle", terrain: "slice_ground" },
      { id: "lamina_cruzada", name: "Lâmina Cruzada", cost: 65, cooldown: 9, senseReq: 7, damage: 32, kind: "impact_beam", particle: "minecraft:totem_particle", terrain: "slice_ground" },
      { id: "danca_excalibur", name: "Dança da Excalibur", cost: 180, cooldown: 17, senseReq: 7, damage: 60, kind: "cone_devastation", particle: "minecraft:totem_particle", terrain: "crater_large" },
    ],
  },
  aquario: {
    id: "aquario", name: "Aquário", tier: "gold", house: 11, guardian: "Camus", color: "§6",
    particle: "minecraft:snowflake_particle",
    passive: "Imunidade absoluta a gelo",
    techniques: [
      { id: "po_diamante_ouro", name: "Pó de Diamante Dourado", cost: 45, cooldown: 4, senseReq: 7, damage: 23, kind: "frost_cone", particle: "minecraft:snowflake_particle", terrain: "freeze_med" },
      { id: "esquife_gelo", name: "Esquife de Gelo", cost: 65, cooldown: 11, senseReq: 7, damage: 22, kind: "frost_aoe", radius: 8, particle: "minecraft:snowflake_particle", terrain: "freeze_med" },
      { id: "execucao_aurora", name: "Execução Aurora", cost: 185, cooldown: 18, senseReq: 7, damage: 62, kind: "frost_beam", particle: "minecraft:snowflake_particle", terrain: "freeze_massive" },
    ],
  },
  peixes: {
    id: "peixes", name: "Peixes", tier: "gold", house: 12, guardian: "Afrodite", color: "§6",
    particle: "minecraft:heart_particle",
    passive: "Imunidade a veneno e contra-ataque de rosas",
    techniques: [
      { id: "rosas_diabolicas", name: "Rosas Diabólicas Reais", cost: 45, cooldown: 5, senseReq: 7, damage: 20, kind: "poison_aoe", radius: 8, particle: "minecraft:redstone_ore_dust_particle", terrain: "none" },
      { id: "rosas_piranhas", name: "Rosas Piranhas", cost: 60, cooldown: 8, senseReq: 7, damage: 28, kind: "barrage", particle: "minecraft:redstone_ore_dust_particle", terrain: "crater_small" },
      { id: "rosa_sangrenta", name: "Rosa Sangrenta", cost: 175, cooldown: 18, senseReq: 7, damage: 64, kind: "impact_beam", particle: "minecraft:redstone_ore_dust_particle", terrain: "crater_med" },
    ],
  },
};

// Sanctuary Monumental Layout anchored at (X=0, Z=0)
export const SANCTUARY_CFG = {
  refX: 0,
  refZ: 0,
  houseSpacingZ: 22,
  houseStepY: 3,
  minX: -32,
  maxX: 32,
  minZ: -330,
  maxZ: 24,
};

export function getHouseCenter(houseNum, baseY) {
  // houseNum: 1..12, 13 = Salão do Mestre
  return {
    x: SANCTUARY_CFG.refX,
    y: baseY + houseNum * SANCTUARY_CFG.houseStepY,
    z: SANCTUARY_CFG.refZ - houseNum * SANCTUARY_CFG.houseSpacingZ,
  };
}

import { world } from "@minecraft/server";

export const CONFIG_KEY = "us:worldConfig";

export const DEFAULT_CONFIG = {
  // Iluminação
  dynamicLight: true,
  droppedLight: true,
  waterExtinguish: true,

  // Coleta & Mineração
  treeCapitator: true,
  fastLeafDecay: true,
  veinMiner: true,
  hoeHarvest: true,

  // Barra de Vida
  healthBarMode: "overhead", // "overhead" | "hud" | "both" | "off"
  healthBarStyle: "bar", // "bar" | "hearts" | "compact"
  healthBarShowPlayers: true,
  healthBarShowName: true,

  // Durabilidade & Sobrevivência
  durabilityLore: true,
  lowDurabilityAlert: true,
  autoRefill: true,
  deathCoords: true,
  deathDistanceHud: true,
  doubleDoors: true,
};

let cachedConfig = null;

export function getConfig() {
  if (cachedConfig) return cachedConfig;
  try {
    const raw = world.getDynamicProperty(CONFIG_KEY);
    if (typeof raw === "string" && raw.length > 0) {
      cachedConfig = { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
      return cachedConfig;
    }
  } catch {
    // fallback para padrão
  }
  cachedConfig = { ...DEFAULT_CONFIG };
  return cachedConfig;
}

export function saveConfig(partial) {
  const next = { ...getConfig(), ...partial };
  cachedConfig = next;
  try {
    world.setDynamicProperty(CONFIG_KEY, JSON.stringify(next));
  } catch {
    // ignora falha de escrita
  }
  return next;
}

/**
 * Itens emissores de luz.
 * - level: nível de luz (1 a 15)
 * - waterproof: true se continua iluminando debaixo d'água; false se apaga na água (itens de fogo)
 */
export const LIGHT_ITEMS = {
  // Itens equipáveis na mão secundária (iguais ao escudo no inventário)
  "us:tocha_mao": { level: 14, waterproof: false },
  "us:tocha_almas_mao": { level: 10, waterproof: false },
  "us:tocha_redstone_mao": { level: 7, waterproof: false },
  "us:lanterna_mao": { level: 15, waterproof: false },
  "us:lanterna_almas_mao": { level: 10, waterproof: false },
  "us:lanterna_mar_mao": { level: 15, waterproof: true },
  "us:pedra_luminosa_mao": { level: 15, waterproof: true },
  "us:cogubrilho_mao": { level: 15, waterproof: true },

  // Itens de fogo vanilla (apagam na água)
  "minecraft:torch": { level: 14, waterproof: false },
  "minecraft:soul_torch": { level: 10, waterproof: false },
  "minecraft:redstone_torch": { level: 7, waterproof: false },
  "minecraft:campfire": { level: 15, waterproof: false },
  "minecraft:soul_campfire": { level: 10, waterproof: false },
  "minecraft:blaze_rod": { level: 10, waterproof: false },
  "minecraft:blaze_powder": { level: 8, waterproof: false },
  "minecraft:magma_cream": { level: 8, waterproof: false },
  "minecraft:magma": { level: 6, waterproof: false },
  "minecraft:lava_bucket": { level: 15, waterproof: false },
  "minecraft:lit_pumpkin": { level: 15, waterproof: false },
  "minecraft:lantern": { level: 15, waterproof: false },
  "minecraft:soul_lantern": { level: 10, waterproof: false },
  "minecraft:candle": { level: 9, waterproof: false },

  // Itens à prova d'água / mágicos / bioluminescentes (continuam iluminando na água)
  "minecraft:sea_lantern": { level: 15, waterproof: true },
  "minecraft:sea_pickle": { level: 12, waterproof: true },
  "minecraft:glowstone": { level: 15, waterproof: true },
  "minecraft:glowstone_dust": { level: 9, waterproof: true },
  "minecraft:shroomlight": { level: 15, waterproof: true },
  "minecraft:ochre_froglight": { level: 15, waterproof: true },
  "minecraft:verdant_froglight": { level: 15, waterproof: true },
  "minecraft:pearlescent_froglight": { level: 15, waterproof: true },
  "minecraft:end_rod": { level: 14, waterproof: true },
  "minecraft:beacon": { level: 15, waterproof: true },
  "minecraft:conduit": { level: 15, waterproof: true },
  "minecraft:glow_berries": { level: 10, waterproof: true },
  "minecraft:glow_ink_sac": { level: 8, waterproof: true },
  "minecraft:glow_lichen": { level: 7, waterproof: true },
  "minecraft:spectral_arrow": { level: 9, waterproof: true },
  "minecraft:nether_star": { level: 14, waterproof: true },
  "minecraft:enchanted_golden_apple": { level: 10, waterproof: true },
  "minecraft:amethyst_cluster": { level: 6, waterproof: true },
  "minecraft:crying_obsidian": { level: 10, waterproof: true },
  "minecraft:copper_bulb": { level: 14, waterproof: true },
};

export function getLightItemInfo(typeId) {
  if (!typeId) return null;
  if (LIGHT_ITEMS[typeId]) return LIGHT_ITEMS[typeId];
  // Suporte a velas coloridas (ex: minecraft:red_candle)
  if (typeId.endsWith("_candle")) return { level: 9, waterproof: false };
  // Suporte a lâmpadas de cobre oxidadas
  if (typeId.endsWith("_copper_bulb")) return { level: 12, waterproof: true };
  return null;
}

/**
 * Picaretas permitidas no Vein Miner (apenas Diamante e Netherite).
 */
export const VEIN_MINER_PICKAXES = new Set([
  "minecraft:diamond_pickaxe",
  "minecraft:netherite_pickaxe",
]);

/**
 * Tabela de minérios para Vein Miner com drops exatos, suporte a Fortuna, Toque Suave e XP.
 * group: agrupa variantes normais e de ardósia (deepslate) no mesmo veio.
 */
export const ORE_CONFIG = {
  "minecraft:coal_ore": { group: "coal", drop: "minecraft:coal", min: 1, max: 1, fortune: "standard", xpMin: 0, xpMax: 2 },
  "minecraft:deepslate_coal_ore": { group: "coal", drop: "minecraft:coal", min: 1, max: 1, fortune: "standard", xpMin: 0, xpMax: 2 },

  "minecraft:iron_ore": { group: "iron", drop: "minecraft:raw_iron", min: 1, max: 1, fortune: "standard", xpMin: 0, xpMax: 0 },
  "minecraft:deepslate_iron_ore": { group: "iron", drop: "minecraft:raw_iron", min: 1, max: 1, fortune: "standard", xpMin: 0, xpMax: 0 },

  "minecraft:copper_ore": { group: "copper", drop: "minecraft:raw_copper", min: 2, max: 5, fortune: "standard", xpMin: 0, xpMax: 0 },
  "minecraft:deepslate_copper_ore": { group: "copper", drop: "minecraft:raw_copper", min: 2, max: 5, fortune: "standard", xpMin: 0, xpMax: 0 },

  "minecraft:gold_ore": { group: "gold", drop: "minecraft:raw_gold", min: 1, max: 1, fortune: "standard", xpMin: 0, xpMax: 0 },
  "minecraft:deepslate_gold_ore": { group: "gold", drop: "minecraft:raw_gold", min: 1, max: 1, fortune: "standard", xpMin: 0, xpMax: 0 },

  "minecraft:redstone_ore": { group: "redstone", drop: "minecraft:redstone", min: 4, max: 5, fortune: "uniform", xpMin: 1, xpMax: 5 },
  "minecraft:lit_redstone_ore": { group: "redstone", drop: "minecraft:redstone", min: 4, max: 5, fortune: "uniform", xpMin: 1, xpMax: 5, silkDrop: "minecraft:redstone_ore" },
  "minecraft:deepslate_redstone_ore": { group: "redstone", drop: "minecraft:redstone", min: 4, max: 5, fortune: "uniform", xpMin: 1, xpMax: 5 },
  "minecraft:lit_deepslate_redstone_ore": { group: "redstone", drop: "minecraft:redstone", min: 4, max: 5, fortune: "uniform", xpMin: 1, xpMax: 5, silkDrop: "minecraft:deepslate_redstone_ore" },

  "minecraft:lapis_ore": { group: "lapis", drop: "minecraft:lapis_lazuli", min: 4, max: 9, fortune: "standard", xpMin: 2, xpMax: 5 },
  "minecraft:deepslate_lapis_ore": { group: "lapis", drop: "minecraft:lapis_lazuli", min: 4, max: 9, fortune: "standard", xpMin: 2, xpMax: 5 },

  "minecraft:diamond_ore": { group: "diamond", drop: "minecraft:diamond", min: 1, max: 1, fortune: "standard", xpMin: 3, xpMax: 7 },
  "minecraft:deepslate_diamond_ore": { group: "diamond", drop: "minecraft:diamond", min: 1, max: 1, fortune: "standard", xpMin: 3, xpMax: 7 },

  "minecraft:emerald_ore": { group: "emerald", drop: "minecraft:emerald", min: 1, max: 1, fortune: "standard", xpMin: 3, xpMax: 7 },
  "minecraft:deepslate_emerald_ore": { group: "emerald", drop: "minecraft:emerald", min: 1, max: 1, fortune: "standard", xpMin: 3, xpMax: 7 },

  "minecraft:quartz_ore": { group: "quartz", drop: "minecraft:quartz", min: 1, max: 1, fortune: "standard", xpMin: 2, xpMax: 5 },
  "minecraft:nether_gold_ore": { group: "nether_gold", drop: "minecraft:gold_nugget", min: 2, max: 6, fortune: "standard", xpMin: 0, xpMax: 1 },
  "minecraft:ancient_debris": { group: "ancient_debris", drop: "minecraft:ancient_debris", min: 1, max: 1, fortune: "none", xpMin: 0, xpMax: 0 },
};

/**
 * Plantações suportadas pela colheita com 1 clique (apenas com foice/enxada).
 */
export const CROP_CONFIG = {
  "minecraft:wheat": {
    state: "growth",
    maxAge: 7,
    cropDrop: "minecraft:wheat",
    cropMin: 1,
    cropMax: 1,
    seedDrop: "minecraft:wheat_seeds",
    seedMin: 0,
    seedMax: 3, // já descontado 1 para replantio
  },
  "minecraft:carrots": {
    state: "growth",
    maxAge: 7,
    cropDrop: "minecraft:carrot",
    cropMin: 1,
    cropMax: 4, // já descontado 1 para replantio
  },
  "minecraft:potatoes": {
    state: "growth",
    maxAge: 7,
    cropDrop: "minecraft:potato",
    cropMin: 1,
    cropMax: 4, // já descontado 1 para replantio
    bonusDrop: "minecraft:poisonous_potato",
    bonusChance: 0.02,
  },
  "minecraft:beetroot": {
    state: "growth",
    maxAge: 7,
    cropDrop: "minecraft:beetroot",
    cropMin: 1,
    cropMax: 1,
    seedDrop: "minecraft:beetroot_seeds",
    seedMin: 0,
    seedMax: 3, // já descontado 1 para replantio
  },
  "minecraft:nether_wart": {
    state: "age",
    maxAge: 3,
    cropDrop: "minecraft:nether_wart",
    cropMin: 1,
    cropMax: 3, // já descontado 1 para replantio
  },
  "minecraft:cocoa": {
    state: "age",
    maxAge: 2,
    cropDrop: "minecraft:cocoa_beans",
    cropMin: 2,
    cropMax: 2, // drop normal 3, -1 para replantio
    preserveStates: ["direction"],
  },
};

export const DIMENSION_NAMES = {
  "minecraft:overworld": "Superfície",
  "minecraft:nether": "Nether",
  "minecraft:the_end": "The End",
};

/**
 * Nomes traduzidos em PT-BR para os principais mobs vanilla.
 * Mobs de outros mods/addons têm o nome formatado automaticamente a partir do typeId.
 */
export const MOB_NAMES_PT = {
  "minecraft:zombie": "Zumbi",
  "minecraft:zombie_villager": "Aldeão Zumbi",
  "minecraft:zombie_villager_v2": "Aldeão Zumbi",
  "minecraft:husk": "Zumbi-Múmia",
  "minecraft:drowned": "Afogado",
  "minecraft:skeleton": "Esqueleto",
  "minecraft:stray": "Esqueleto Glacial",
  "minecraft:bogged": "Esqueleto Pantanoso",
  "minecraft:wither_skeleton": "Esqueleto Wither",
  "minecraft:creeper": "Creeper",
  "minecraft:spider": "Aranha",
  "minecraft:cave_spider": "Aranha da Caverna",
  "minecraft:enderman": "Enderman",
  "minecraft:witch": "Bruxa",
  "minecraft:slime": "Slime",
  "minecraft:magma_cube": "Cubo de Magma",
  "minecraft:blaze": "Blaze",
  "minecraft:ghast": "Ghast",
  "minecraft:piglin": "Piglin",
  "minecraft:piglin_brute": "Piglin Bárbaro",
  "minecraft:zombie_pigman": "Piglin Zumbi",
  "minecraft:hoglin": "Hoglin",
  "minecraft:zoglin": "Zoglin",
  "minecraft:phantom": "Phantom",
  "minecraft:pillager": "Saqueador",
  "minecraft:vindicator": "Vingador",
  "minecraft:evocation_illager": "Invocador",
  "minecraft:ravager": "Devastador",
  "minecraft:vex": "Vex",
  "minecraft:breeze": "Breeze",
  "minecraft:warden": "Warden",
  "minecraft:wither": "Wither",
  "minecraft:ender_dragon": "Dragão Ender",
  "minecraft:guardian": "Guardião",
  "minecraft:elder_guardian": "Guardião Mestre",
  "minecraft:shulker": "Shulker",
  "minecraft:silverfish": "Traça",
  "minecraft:endermite": "Endermite",
  "minecraft:cow": "Vaca",
  "minecraft:mooshroom": "Coguvaca",
  "minecraft:pig": "Porco",
  "minecraft:sheep": "Ovelha",
  "minecraft:chicken": "Galinha",
  "minecraft:horse": "Cavalo",
  "minecraft:donkey": "Burro",
  "minecraft:mule": "Mula",
  "minecraft:llama": "Lhama",
  "minecraft:wolf": "Lobo",
  "minecraft:cat": "Gato",
  "minecraft:ocelot": "Jaguatirica",
  "minecraft:fox": "Raposa",
  "minecraft:rabbit": "Coelho",
  "minecraft:panda": "Panda",
  "minecraft:polar_bear": "Urso Polar",
  "minecraft:bee": "Abelha",
  "minecraft:iron_golem": "Golem de Ferro",
  "minecraft:snow_golem": "Golem de Neve",
  "minecraft:villager": "Aldeão",
  "minecraft:villager_v2": "Aldeão",
  "minecraft:wandering_trader": "Vendedor Ambulante",
  "minecraft:axolotl": "Axolote",
  "minecraft:dolphin": "Golfinho",
  "minecraft:turtle": "Tartaruga",
  "minecraft:squid": "Lula",
  "minecraft:glow_squid": "Lula Brilhante",
  "minecraft:bat": "Morcego",
  "minecraft:parrot": "Papagaio",
  "minecraft:goat": "Cabra",
  "minecraft:frog": "Sapo",
  "minecraft:camel": "Camelo",
  "minecraft:sniffer": "Farejador",
  "minecraft:armadillo": "Tatu",
  "minecraft:allay": "Allay",
  "minecraft:strider": "Lavagante",
  "minecraft:creaking": "Rangente",
};

/**
 * Entidades ignoradas pela barra de vida (não são mobs vivos relevantes).
 */
export const HEALTH_BAR_IGNORED = new Set([
  "minecraft:armor_stand",
  "minecraft:item",
  "minecraft:xp_orb",
  "minecraft:arrow",
  "minecraft:boat",
  "minecraft:chest_boat",
  "minecraft:minecart",
  "minecraft:chest_minecart",
  "minecraft:hopper_minecart",
  "minecraft:tnt_minecart",
  "minecraft:command_block_minecart",
  "minecraft:painting",
  "minecraft:leash_knot",
  "minecraft:falling_block",
  "minecraft:tnt",
  "minecraft:area_effect_cloud",
  "minecraft:lightning_bolt",
  "minecraft:fireworks_rocket",
  "minecraft:fishing_hook",
]);

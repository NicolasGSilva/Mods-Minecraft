// Space-Control v1.0.0 - Central Configuration

export const ADDON_PREFIX = "§b[Space-Control]§r";
export const TW_PREFIX = "§6[The World]§r";

export const ITEM_IDS = {
  PORTAL_GUN: "spacecontrol:portal_gun",
  NETHER_PORTAL_GUN: "spacecontrol:nether_portal_gun",
  RICK_MORTY_PORTAL_GUN: "spacecontrol:rick_morty_portal_gun",
  THE_WORLD: "spacecontrol:the_world",
  THE_WORLD_ACTIVE: "spacecontrol:the_world_active",
};

export const PORTAL_ENTITY_ID = "spacecontrol:portal";
export const TIMESTOP_FOG_ID = "spacecontrol:timestop_fog";
export const TIMESTOP_FOG_TAG = "sc_timestop_fog";

// Dynamic property keys on ItemStack
export const ITEM_DP = {
  OWNER_ID: "sc_owner_id",
  OWNER_NAME: "sc_owner_name",
  ITEM_KEY: "sc_item_key",
  SERIAL: "sc_serial",
};

// Dynamic property keys on World
export const WORLD_DP = {
  REGISTRY: "sc_registry_v1",
  PORTALS: "sc_portals_v1",
  RULES_BACKUP: "sc_rules_backup_v1",
};

// Portal Guns configuration
export const PORTAL_GUN_CONFIG = {
  portal_gun: {
    key: "portal_gun",
    itemId: ITEM_IDS.PORTAL_GUN,
    displayName: "§bPortal Gun",
    plainName: "Portal Gun",
    uiTitle: "§1§lPortal Gun",
    loreHint: "§7Dimensão: §aOverworld",
    allowedDimensions: ["minecraft:overworld"],
    crossDimensional: false,
    maxRange: 50,
    entry: {
      color: "blue",
      event: "spacecontrol:set_blue",
      label: "§bPortal de Entrada (Azul)",
      buttonLabel: "§1§lPortal de Entrada (Azul)",
    },
    exit: {
      color: "orange",
      event: "spacecontrol:set_orange",
      label: "§6Portal de Saída (Laranja)",
      buttonLabel: "§6§lPortal de Saída (Laranja)",
    },
    recipeRefund: [
      { id: "minecraft:iron_ingot", count: 4 },
      { id: "minecraft:diamond", count: 3 },
      { id: "minecraft:ender_eye", count: 1 },
    ],
  },
  nether_portal_gun: {
    key: "nether_portal_gun",
    itemId: ITEM_IDS.NETHER_PORTAL_GUN,
    displayName: "§cNether Portal Gun",
    plainName: "Nether Portal Gun",
    uiTitle: "§4§lNether Portal Gun",
    loreHint: "§7Dimensão: §cNether",
    allowedDimensions: ["minecraft:nether"],
    crossDimensional: false,
    maxRange: 50,
    entry: {
      color: "red",
      event: "spacecontrol:set_red",
      label: "§cPortal de Entrada (Vermelho)",
      buttonLabel: "§4§lPortal de Entrada (Vermelho)",
    },
    exit: {
      color: "purple",
      event: "spacecontrol:set_purple",
      label: "§dPortal de Saída (Roxo)",
      buttonLabel: "§5§lPortal de Saída (Roxo)",
    },
    recipeRefund: [
      { id: "minecraft:blaze_rod", count: 4 },
      { id: "minecraft:diamond", count: 3 },
      { id: "minecraft:ender_eye", count: 1 },
    ],
  },
  rick_morty_portal_gun: {
    key: "rick_morty_portal_gun",
    itemId: ITEM_IDS.RICK_MORTY_PORTAL_GUN,
    displayName: "§aRick & Morty Portal Gun",
    plainName: "Rick & Morty Portal Gun",
    uiTitle: "§2§lRick & Morty Portal Gun",
    loreHint: "§7Dimensão: §aInterdimensional (Todas)",
    allowedDimensions: ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"],
    crossDimensional: true,
    maxRange: 50,
    entry: {
      color: "green",
      event: "spacecontrol:set_green",
      label: "§aPortal de Entrada (Verde)",
      buttonLabel: "§2§lPortal de Entrada (Verde)",
    },
    exit: {
      color: "green",
      event: "spacecontrol:set_green",
      label: "§2Portal de Saída (Verde)",
      buttonLabel: "§2§lPortal de Saída (Verde)",
    },
    recipeRefund: [
      { id: "minecraft:end_stone", count: 4 },
      { id: "minecraft:netherite_ingot", count: 2 },
      { id: "minecraft:ender_pearl", count: 1 },
    ],
  },
};

// The World configuration
export const THE_WORLD_CONFIG = {
  key: "the_world",
  itemId: ITEM_IDS.THE_WORLD,
  activeItemId: ITEM_IDS.THE_WORLD_ACTIVE,
  displayName: "§6The World",
  plainName: "The World",
  loreHint: "§7Tempo Parado = Nível de XP (Custo: 1 nível)",
  xpCostLevels: 1,
  cooldownTicks: 100, // 5 seconds
  projectileFreezeDelayTicks: 3,
  recipeRefund: [
    { id: "minecraft:gold_ingot", count: 8 },
    { id: "minecraft:ender_eye", count: 1 },
  ],
};

// Unified map from unique item key -> metadata
export const UNIQUE_ITEM_CONFIG = {
  portal_gun: PORTAL_GUN_CONFIG.portal_gun,
  nether_portal_gun: PORTAL_GUN_CONFIG.nether_portal_gun,
  rick_morty_portal_gun: PORTAL_GUN_CONFIG.rick_morty_portal_gun,
  the_world: THE_WORLD_CONFIG,
};

// Map Minecraft item typeId -> unique item key
export function getUniqueKeyFromTypeId(typeId) {
  switch (typeId) {
    case ITEM_IDS.PORTAL_GUN:
      return "portal_gun";
    case ITEM_IDS.NETHER_PORTAL_GUN:
      return "nether_portal_gun";
    case ITEM_IDS.RICK_MORTY_PORTAL_GUN:
      return "rick_morty_portal_gun";
    case ITEM_IDS.THE_WORLD:
    case ITEM_IDS.THE_WORLD_ACTIVE:
      return "the_world";
    default:
      return null;
  }
}

export function isPortalGunKey(key) {
  return key === "portal_gun" || key === "nether_portal_gun" || key === "rick_morty_portal_gun";
}

export function getDimensionDisplayName(dimId) {
  if (dimId === "minecraft:overworld") return "Overworld";
  if (dimId === "minecraft:nether") return "Nether";
  if (dimId === "minecraft:the_end") return "The End";
  return dimId;
}

export const DIMENSION_IDS = ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"];

export const DIMENSION_Y_BOUNDS = {
  "minecraft:overworld": { min: -60, max: 318 },
  "minecraft:nether": { min: 2, max: 125 },
  "minecraft:the_end": { min: 2, max: 254 },
};

// Projectile entity identifiers frozen mid-air by The World
export const PROJECTILE_TYPE_IDS = new Set([
  "minecraft:arrow",
  "minecraft:thrown_trident",
  "minecraft:snowball",
  "minecraft:egg",
  "minecraft:ender_pearl",
  "minecraft:fireball",
  "minecraft:small_fireball",
  "minecraft:dragon_fireball",
  "minecraft:wither_skull",
  "minecraft:wither_skull_dangerous",
  "minecraft:splash_potion",
  "minecraft:lingering_potion",
  "minecraft:xp_bottle",
  "minecraft:llama_spit",
  "minecraft:shulker_bullet",
  "minecraft:wind_charge_projectile",
  "minecraft:breeze_wind_charge_projectile",
  "minecraft:fireworks_rocket",
  "minecraft:fishing_hook",
]);

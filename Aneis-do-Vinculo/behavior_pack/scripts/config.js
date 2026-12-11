// Configurações gerais e balanceamento do Add-On Anéis do Vínculo v2.0

export const CONFIG = {
  // Distância máxima (em blocos) para o buff do Anel de Compromisso funcionar
  COMMITMENT_RANGE: 250,

  // Anel do Eterno Compromisso (Tier 4)
  ETERNAL_RANGE: 50,
  ETERNAL_REQUIRED_DAYS: 100,

  // Duração da penalidade da Carta de Separação: 50 dias de jogo (1 dia = 24.000 ticks)
  SEPARATION_DAYS: 50,
  TICKS_PER_DAY: 24000,
  SEPARATION_DURATION_TICKS: 50 * 24000, // 1.200.000 ticks

  // Quantidade de mobs hostis para remover a penalidade e ganhar o buff eterno
  REDEMPTION_KILLS_REQUIRED: 100,

  // Limite máximo de vida (HP) e fome durante a penalidade da Carta de Separação
  SEPARATION_MAX_HEALTH: 10,
  SEPARATION_MAX_HUNGER: 10,

  // Cooldowns (em ticks)
  SUMMON_COOLDOWN_TICKS: 30 * 20,
  CRITICAL_ALERT_COOLDOWN_TICKS: 20 * 20,
  AFFECTION_COOLDOWN_TICKS: 60 * 20,
  AFFECTION_REGEN_TICKS: 5 * 20,

  // Cofre do Casal
  VAULT_TIMEOUT_TICKS: 60 * 20,
  VAULT_MAX_DISTANCE: 7,

  // Totem de Terreno do Casal (50x50 = raio 25 em X e Z, máx 2 por casal)
  MAX_TOTEMS_PER_COUPLE: 2,
  TOTEM_HALF_SIZE: 25,

  // Cama de Casal: Velocidade I durante o dia inteiro (12.000 ticks = 10 min)
  COUPLE_BED_SPEED_TICKS: 12000,

  // Buquê de Flores: 3 minutos (3600 ticks) de Regeneração II enquanto buff do casal ativo
  BOUQUET_DURATION_TICKS: 3 * 60 * 20,

  // Filhos do Casal: até 2 filhos por casal, crescimento em 3 fases
  MAX_CHILDREN_PER_COUPLE: 2,
  CHILD_GROW_TO_CHILD_TICKS: 30 * 24000, // 30 dias no jogo (Bebê -> Criança)
  CHILD_GROW_TO_YOUTH_TICKS: 50 * 24000, // 50 dias no jogo (Criança -> Jovem)
  BABY_STARVE_TICKS: 3 * 24000,          // Bebê morre se ficar 3 dias sem comer
  BABY_MAX_FEEDS_PER_DAY: 3,             // Bebê pode ser alimentado até 3x por dia
  CHILD_MAX_FEEDS_PER_DAY: 4,            // Criança/Jovem se alimentam até 4x por dia
  CHILD_FEED_GROWTH_BONUS_DAYS: 0.5,     // +0,5 dia de buff de crescimento por refeição
  CRADLE_MAX_DISTANCE_FROM_BED: 20,      // Berço até 20 blocos da Cama de Casal
  CHILD_FLEE_HEALTH_RATIO: 0.35,         // Abaixo de 35% pede permissão para fugir
  CHILD_INITIAL_LOVE: 30,                // Começa em 30/100 (exige dedicação para conquistar!)
  CHILD_LOVE_HATE_MAX: 29,               // 0..29 = Odeia / Revoltado
  CHILD_LOVE_HIGH_MIN: 70,               // 70..100 = Ama os Pais (buffs próprios + presentes bons)
  PARENTING_BUFF_RANGE: 24,              // Raio para Buff de Paternidade/Maternidade somar aos buffs do casal

  // Marcos de aniversário de relacionamento (em dias do Minecraft)
  ANNIVERSARY_MILESTONES: [25, 50, 75, 100],

  // Pedra do Lar (teleporte para casa) e Sincronia de Combate em Dupla
  HEARTHSTONE_COOLDOWN_TICKS: 120 * 20, // 2 minutos
  SYNERGY_RANGE: 30,                    // 30 blocos para bônus de XP em dupla

  // Altar de Casamento / Lua de Mel (3 dias no jogo)
  HONEYMOON_DURATION_TICKS: 3 * 24000,
  ALTAR_COOLDOWN_TICKS: 10 * 24000,

  // Buff eterno de superação (após matar 100 mobs hostis)
  REDEMPTION_BUFF: {
    healthBoostAmplifier: 1, // +4 corações (+8 HP)
    strengthAmplifier: 0,    // Força I
  },
};

export const ITEMS = {
  COMPROMISSO: "aneis:anel_compromisso",
  NAMORO_OURO: "aneis:anel_namoro_ouro",
  NAMORO_FERRO: "aneis:anel_namoro_ferro",
  CASAMENTO_DIAMANTE: "aneis:anel_casamento_diamante",
  CASAMENTO_NETHERITE: "aneis:anel_casamento_netherite",
  ETERNO: "aneis:anel_eterno",
  CARTA_SEPARACAO: "aneis:carta_separacao",
  VINCULO_CASAL: "aneis:vinculo_casal",
  TOTEM_TERRENO: "aneis:totem_terreno",
  BUQUE_FLORES: "aneis:buque_flores",
  CAMA_CASAL: "aneis:cama_casal",
  CAMA_FILHO: "aneis:cama_filho",
  TORTA_CASAL: "aneis:torta_casal",
  BOMBOM_CACAU: "aneis:bombom_cacau",
  JANTAR_ROMANTICO: "aneis:jantar_romantico",
  BOLO_ANIVERSARIO: "aneis:bolo_aniversario",
  BERCO_FAMILIA: "aneis:berco_familia",
  CARTA_AMOR: "aneis:carta_amor",
  FOGOS_CORACAO: "aneis:fogos_coracao",
  PEDRA_LAR: "aneis:pedra_lar",
  ALTAR_CASAMENTO: "aneis:altar_casamento",
  BAU_FILHO: "aneis:bau_filho",
  // Brinquedos (Bebê / Criança)
  CHOCALHO: "aneis:chocalho",
  URSINHO_PELUCIA: "aneis:ursinho_pelucia",
  CARRINHO_MADEIRA: "aneis:carrinho_madeira",
  // Itens Jovens (Jovem Aventureiro)
  VIOLAO_MADEIRA: "aneis:violao_madeira",
  DIARIO_AVENTURAS: "aneis:diario_aventuras",
  MEDALHAO_HEROI: "aneis:medalhao_heroi",
  // Arma exclusiva para filhos (10 de dano na mão do filho, 2 na mão de players)
  ESPADA_FILHO_PRODIGO: "aneis:espada_filho_prodigo",
  // Item exclusivo do Criativo para testes solo
  BONECO_TESTE: "aneis:boneco_teste",
};

export const COUPLE_BED_ITEMS = {
  "aneis:cama_casal": "vermelha",
  "aneis:cama_casal_branca": "branca",
  "aneis:cama_casal_laranja": "laranja",
  "aneis:cama_casal_magenta": "magenta",
  "aneis:cama_casal_azul_claro": "azul_claro",
  "aneis:cama_casal_amarela": "amarela",
  "aneis:cama_casal_verde_limao": "verde_limao",
  "aneis:cama_casal_rosa": "rosa",
  "aneis:cama_casal_cinza": "cinza",
  "aneis:cama_casal_cinza_claro": "cinza_claro",
  "aneis:cama_casal_ciano": "ciano",
  "aneis:cama_casal_roxa": "roxa",
  "aneis:cama_casal_azul": "azul",
  "aneis:cama_casal_marrom": "marrom",
  "aneis:cama_casal_verde": "verde",
  "aneis:cama_casal_preta": "preta",
};

export function isCoupleBedItem(typeId) {
  return Boolean(COUPLE_BED_ITEMS[typeId]);
}

export const CHILD_GIFTS = {
  [ITEMS.CHOCALHO]: {
    name: "Chocalho de Madeira",
    love: 4,
    stages: ["baby", "child"],
    stageHint: "Bebê ou Criança",
  },
  [ITEMS.URSINHO_PELUCIA]: {
    name: "Ursinho de Pelúcia",
    love: 7,
    stages: ["baby", "child"],
    stageHint: "Bebê ou Criança",
  },
  [ITEMS.CARRINHO_MADEIRA]: {
    name: "Carrinho de Madeira",
    love: 10,
    stages: ["child"],
    stageHint: "Criança",
  },
  [ITEMS.VIOLAO_MADEIRA]: {
    name: "Violão Acústico",
    love: 5,
    stages: ["youth"],
    stageHint: "Jovem",
  },
  [ITEMS.DIARIO_AVENTURAS]: {
    name: "Diário de Aventuras",
    love: 8,
    stages: ["youth"],
    stageHint: "Jovem",
  },
  [ITEMS.MEDALHAO_HEROI]: {
    name: "Medalhão do Herói",
    love: 12,
    stages: ["youth"],
    stageHint: "Jovem",
  },
};

export const COUPLE_CONSUMABLES = {
  [ITEMS.BUQUE_FLORES]: {
    name: "Buquê de Flores",
    durationTicks: CONFIG.BOUQUET_DURATION_TICKS,
    effects: [{ id: "regeneration", amplifier: 1 }], // Regeneração II por 3 min
    label: "Regeneração II (3 min)",
  },
  [ITEMS.TORTA_CASAL]: {
    name: "Torta de Frutas do Casal",
    durationTicks: 5 * 60 * 20, // 5 min
    effects: [
      { id: "absorption", amplifier: 1 },
      { id: "regeneration", amplifier: 0 },
    ],
    label: "Absorção II + Regeneração I (5 min)",
  },
  [ITEMS.BOMBOM_CACAU]: {
    name: "Bombom de Cacau",
    durationTicks: 4 * 60 * 20, // 4 min
    effects: [{ id: "haste", amplifier: 1 }], // Pressa II
    label: "Pressa II (4 min)",
  },
  [ITEMS.JANTAR_ROMANTICO]: {
    name: "Jantar Romântico",
    durationTicks: 6 * 60 * 20, // 6 min
    effects: [
      { id: "resistance", amplifier: 0 },
      { id: "night_vision", amplifier: 0 },
    ],
    label: "Resistência I + Visão Noturna (6 min)",
  },
  [ITEMS.BOLO_ANIVERSARIO]: {
    name: "Bolo de Aniversário",
    durationTicks: 5 * 60 * 20, // 5 min
    effects: [
      { id: "regeneration", amplifier: 1 },
      { id: "absorption", amplifier: 2 },
      { id: "speed", amplifier: 0 },
    ],
    label: "Regeneração II + Absorção III + Velocidade I (5 min)",
  },
};

export const RINGS = {
  [ITEMS.COMPROMISSO]: {
    id: ITEMS.COMPROMISSO,
    name: "Anel de Compromisso",
    shortName: "Compromisso (Flores)",
    color: "§a",
    tier: 1,
    material: "flores",
    vaultSlots: 0,
    canSummon: false,
    friendlyFireProtected: false,
    sharesPets: false,
    indissoluble: false,
    requiresProximity: true,
    healthBoostAmplifier: 0, // +2 corações
    strengthAmplifier: 0,    // Força I
    description: "Buff leve de Vida (+2 corações) e Força I a até 250 blocos do parceiro.",
  },
  [ITEMS.NAMORO_OURO]: {
    id: ITEMS.NAMORO_OURO,
    name: "Anel de Namoro (Ouro)",
    shortName: "Namoro - Ouro",
    color: "§6",
    tier: 2,
    material: "ouro",
    vaultSlots: 18,
    canSummon: false,
    friendlyFireProtected: false,
    sharesPets: true,
    indissoluble: false,
    requiresProximity: false,
    healthBoostAmplifier: 2, // +6 corações
    strengthAmplifier: 0,    // Força I
    description: "Foco em Vida (+6 corações), Força I, Inventário (18 slots) e Pets Compartilhados.",
  },
  [ITEMS.NAMORO_FERRO]: {
    id: ITEMS.NAMORO_FERRO,
    name: "Anel de Namoro (Ferro)",
    shortName: "Namoro - Ferro",
    color: "§7",
    tier: 2,
    material: "ferro",
    vaultSlots: 18,
    canSummon: false,
    friendlyFireProtected: false,
    sharesPets: true,
    indissoluble: false,
    requiresProximity: false,
    healthBoostAmplifier: 0, // +2 corações
    strengthAmplifier: 1,    // Força II
    description: "Foco em Força (Força II), +2 corações, Inventário (18 slots) e Pets Compartilhados.",
  },
  [ITEMS.CASAMENTO_DIAMANTE]: {
    id: ITEMS.CASAMENTO_DIAMANTE,
    name: "Anel de Casamento (Diamante)",
    shortName: "Casamento - Diamante",
    color: "§b",
    tier: 3,
    material: "diamante",
    vaultSlots: 27,
    canSummon: true,
    friendlyFireProtected: true,
    sharesPets: true,
    indissoluble: false,
    requiresProximity: false,
    healthBoostAmplifier: 4, // +10 corações (dobro da vida!)
    strengthAmplifier: 0,    // Força I
    description: "Dobro de Vida (+10 corações), Força I, Inventário (27 slots), Invocar Parceiro, Sem Fogo Amigo e Filhos.",
  },
  [ITEMS.CASAMENTO_NETHERITE]: {
    id: ITEMS.CASAMENTO_NETHERITE,
    name: "Anel de Casamento (Netherite)",
    shortName: "Casamento - Netherite",
    color: "§5",
    tier: 3,
    material: "netherite",
    vaultSlots: 27,
    canSummon: true,
    friendlyFireProtected: true,
    sharesPets: true,
    indissoluble: false,
    requiresProximity: false,
    healthBoostAmplifier: 1, // +4 corações
    strengthAmplifier: 2,    // Força III
    description: "Dano Massivo (Força III), +4 corações, Inventário (27 slots), Invocar Parceiro, Sem Fogo Amigo e Filhos.",
  },
  [ITEMS.ETERNO]: {
    id: ITEMS.ETERNO,
    name: "Anel do Eterno Compromisso",
    shortName: "Eterno Compromisso",
    color: "§e§l",
    tier: 4,
    material: "eterno",
    vaultSlots: 27,
    canSummon: true,
    friendlyFireProtected: true,
    sharesPets: true,
    indissoluble: true,
    requiresProximity: false,
    // Fora dos 50 blocos: equivale ao Anel de Casamento de Diamante
    healthBoostAmplifier: 4, // +10 corações
    strengthAmplifier: 0,    // Força I
    // Dentro dos 50 blocos: Triplo de vida, Força IV, Velocidade II, Imunidade a Veneno, Armadura Cheia (Resistência IV)
    closeHealthBoostAmplifier: 9, // +20 corações (30 corações = triplo da vida!)
    closeStrengthAmplifier: 3,    // Força IV
    closeSpeedAmplifier: 1,       // Velocidade II
    closeResistanceAmplifier: 3,  // Resistência IV (80% redução = armadura cheia)
    description:
      "Requer 100 dias casados. Indissolúvel! Até 50 blocos: Triplo de Vida, Força IV, Velocidade II, Imune a Veneno e Armadura Cheia. Fora: Casamento de Diamante.",
  },
};

export function isRingItem(typeId) {
  return Boolean(RINGS[typeId]);
}

export const HOSTILE_MOBS = new Set([
  "minecraft:zombie",
  "minecraft:zombie_villager",
  "minecraft:zombie_villager_v2",
  "minecraft:husk",
  "minecraft:drowned",
  "minecraft:skeleton",
  "minecraft:stray",
  "minecraft:bogged",
  "minecraft:wither_skeleton",
  "minecraft:creeper",
  "minecraft:spider",
  "minecraft:cave_spider",
  "minecraft:enderman",
  "minecraft:witch",
  "minecraft:slime",
  "minecraft:magma_cube",
  "minecraft:blaze",
  "minecraft:ghast",
  "minecraft:phantom",
  "minecraft:pillager",
  "minecraft:vindicator",
  "minecraft:evocation_illager",
  "minecraft:ravager",
  "minecraft:vex",
  "minecraft:guardian",
  "minecraft:elder_guardian",
  "minecraft:shulker",
  "minecraft:silverfish",
  "minecraft:endermite",
  "minecraft:piglin",
  "minecraft:piglin_brute",
  "minecraft:hoglin",
  "minecraft:zoglin",
  "minecraft:zombie_pigman",
  "minecraft:breeze",
  "minecraft:warden",
  "minecraft:wither",
  "minecraft:ender_dragon",
  "minecraft:creaking",
]);

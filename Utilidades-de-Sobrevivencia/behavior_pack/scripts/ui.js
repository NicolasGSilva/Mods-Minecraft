import { system } from "@minecraft/server";
import { ActionFormData, ModalFormData, FormCancelationReason } from "@minecraft/server-ui";
import { getConfig, saveConfig } from "./config.js";
import { clearPlayerDeathMarker } from "./durability_refill.js";

const HEALTH_MODES = ["overhead", "hud", "both", "off"];
const HEALTH_MODE_LABELS = [
  "Sobre a cabeça (Padrão)",
  "Na HUD ao olhar",
  "Ambos (Cabeça + HUD)",
  "Desativado",
];

const HEALTH_STYLES = ["bar", "hearts", "compact"];
const HEALTH_STYLE_LABELS = [
  "Barra colorida (████░░ 16/20)",
  "Corações (♥♥♥♥♡ 16/20)",
  "Compacto (♥ 16/20 HP)",
];

/**
 * Abre um formulário aguardando o chat fechar caso o jogador ainda esteja ocupado (UserBusy).
 */
async function showFormWithRetry(player, form, retries = 8) {
  for (let i = 0; i < retries; i++) {
    const res = await form.show(player);
    if (res.cancelationReason !== FormCancelationReason.UserBusy) {
      return res;
    }
    await new Promise((resolve) => system.runTimeout(resolve, 6));
  }
  return { canceled: true };
}

/**
 * Menu principal do addon Utilidades de Sobrevivência.
 */
export async function showMainMenu(player) {
  const form = new ActionFormData()
    .title("§l§eUtilidades de Sobrevivência")
    .body("§7Personalize todas as funções do addon em tempo real.\n§8Compatível com Actions & Stuff e mods de mobs.")
    .button("§c❤ Barra de Vida\n§8Posição, estilo, jogadores e nomes", "textures/ui/heart_new")
    .button("§e☀ Iluminação & Offhand\n§8Luz dinâmica, água, itens no chão", "textures/items/torch_on")
    .button("§a⛏ Coleta & Mineração\n§8Árvores, folhas, vein miner, foice", "textures/items/diamond_pickaxe")
    .button("§b⚙ Sobrevivência & QoL\n§8Durabilidade, auto-refill, morte, portas", "textures/ui/gear")
    .button("§f📖 Guia Rápido de Uso\n§8Ver atalhos e como cada função funciona", "textures/items/book_normal")
    .button("§7☠ Limpar Marcador de Morte\n§8Remove o contador de distância na tela");

  const res = await showFormWithRetry(player, form);
  if (res.canceled) return;

  switch (res.selection) {
    case 0:
      await showHealthBarMenu(player);
      break;
    case 1:
      await showLightingMenu(player);
      break;
    case 2:
      await showGatheringMenu(player);
      break;
    case 3:
      await showSurvivalMenu(player);
      break;
    case 4:
      await showGuideMenu(player);
      break;
    case 5:
      clearPlayerDeathMarker(player);
      player.sendMessage("§a✔ Marcador de morte removido.");
      break;
  }
}

async function showHealthBarMenu(player) {
  const cfg = getConfig();
  const modeIdx = Math.max(0, HEALTH_MODES.indexOf(cfg.healthBarMode));
  const styleIdx = Math.max(0, HEALTH_STYLES.indexOf(cfg.healthBarStyle));

  const form = new ModalFormData()
    .title("§c❤ Barra de Vida")
    .dropdown("Modo de exibição", HEALTH_MODE_LABELS, modeIdx)
    .dropdown("Estilo visual", HEALTH_STYLE_LABELS, styleIdx)
    .toggle("Mostrar barra de vida em jogadores", cfg.healthBarShowPlayers)
    .toggle("Mostrar nome do mob acima da barra", cfg.healthBarShowName);

  const res = await form.show(player);
  if (res.canceled || !res.formValues) return;

  const [newModeIdx, newStyleIdx, showPlayers, showName] = res.formValues;
  saveConfig({
    healthBarMode: HEALTH_MODES[newModeIdx] || "overhead",
    healthBarStyle: HEALTH_STYLES[newStyleIdx] || "bar",
    healthBarShowPlayers: Boolean(showPlayers),
    healthBarShowName: Boolean(showName),
  });

  player.sendMessage("§a✔ Configurações da Barra de Vida atualizadas!");
}

async function showLightingMenu(player) {
  const cfg = getConfig();

  const form = new ModalFormData()
    .title("§e☀ Iluminação & Offhand")
    .toggle("Iluminação dinâmica nas mãos", cfg.dynamicLight)
    .toggle("Luz em itens dropados no chão", cfg.droppedLight)
    .toggle("Apagar itens de fogo ao entrar na água", cfg.waterExtinguish)
    .toggle("Atalho rápido Offhand (agachar + usar)", cfg.quickOffhand);

  const res = await form.show(player);
  if (res.canceled || !res.formValues) return;

  const [dynamicLight, droppedLight, waterExtinguish, quickOffhand] = res.formValues;
  saveConfig({
    dynamicLight: Boolean(dynamicLight),
    droppedLight: Boolean(droppedLight),
    waterExtinguish: Boolean(waterExtinguish),
    quickOffhand: Boolean(quickOffhand),
  });

  player.sendMessage("§a✔ Configurações de Iluminação & Offhand atualizadas!");
}

async function showGatheringMenu(player) {
  const cfg = getConfig();

  const form = new ModalFormData()
    .title("§a⛏ Coleta & Mineração")
    .toggle("Derrubar árvore inteira com machado\n§8(Apenas árvores com folhas; agache para desativar)", cfg.treeCapitator)
    .toggle("Queda rápida de folhas após derrubar árvore", cfg.fastLeafDecay)
    .toggle("Mineração em veio (agachar + picareta Diamante/Netherite)", cfg.veinMiner)
    .toggle("Colheita e replantio com 1 clique (apenas foice/enxada)", cfg.hoeHarvest);

  const res = await form.show(player);
  if (res.canceled || !res.formValues) return;

  const [treeCapitator, fastLeafDecay, veinMiner, hoeHarvest] = res.formValues;
  saveConfig({
    treeCapitator: Boolean(treeCapitator),
    fastLeafDecay: Boolean(fastLeafDecay),
    veinMiner: Boolean(veinMiner),
    hoeHarvest: Boolean(hoeHarvest),
  });

  player.sendMessage("§a✔ Configurações de Coleta & Mineração atualizadas!");
}

async function showSurvivalMenu(player) {
  const cfg = getConfig();

  const form = new ModalFormData()
    .title("§b⚙ Sobrevivência & QoL")
    .toggle("Durabilidade atual/máxima no tooltip do item", cfg.durabilityLore)
    .toggle("Aviso de durabilidade crítica (≤ 10% ou ≤ 10 usos)", cfg.lowDurabilityAlert)
    .toggle("Reposição automática na mão (Auto-Refill)", cfg.autoRefill)
    .toggle("Mostrar coordenadas da morte no chat", cfg.deathCoords)
    .toggle("Mostrar distância até a morte na HUD", cfg.deathDistanceHud)
    .toggle("Portas duplas sincronizadas", cfg.doubleDoors);

  const res = await form.show(player);
  if (res.canceled || !res.formValues) return;

  const [
    durabilityLore,
    lowDurabilityAlert,
    autoRefill,
    deathCoords,
    deathDistanceHud,
    doubleDoors,
  ] = res.formValues;

  saveConfig({
    durabilityLore: Boolean(durabilityLore),
    lowDurabilityAlert: Boolean(lowDurabilityAlert),
    autoRefill: Boolean(autoRefill),
    deathCoords: Boolean(deathCoords),
    deathDistanceHud: Boolean(deathDistanceHud),
    doubleDoors: Boolean(doubleDoors),
  });

  player.sendMessage("§a✔ Configurações de Sobrevivência & QoL atualizadas!");
}

async function showGuideMenu(player) {
  const text = [
    "§e☀ Mão Secundária Rápida:",
    "§7Agache + use (clique direito/toque) com uma tocha, lanterna ou outro item de luz na mão para mover/trocar para a mão secundária. Agache + clique com a mão vazia em um bloco para puxar de volta.",
    "",
    "§e🔥 Iluminação Realista:",
    "§7Itens de luz iluminam na mão principal, secundária e dropados no chão. Itens de fogo apagam na água; itens aquáticos (Lanterna do Mar, Pepino-do-Mar, Pedra Luminosa, Froglights) iluminam debaixo d'água.",
    "",
    "§a🪓 Derrubar Árvore:",
    "§7Quebre qualquer tronco natural com um machado (exige folhas naturais, protegendo casas). Agache para quebrar apenas 1 bloco.",
    "",
    "§b⛏ Mineração em Veio:",
    "§7Agache e quebre um minério usando picareta de §bDiamante §7ou §dNetherite§7. Respeita Fortuna, Toque Suave e Inquebrável.",
    "",
    "§a🌾 Colheita com Foice:",
    "§7Interaja (clique direito/toque) em plantações maduras segurando uma §efoice/enxada§7 para colher e replantar automaticamente.",
    "",
    "§c❤ Barra de Vida & Comandos:",
    "§7Funciona em mobs vanilla, mobs de outros mods e jogadores. Digite §e!utilidades §7ou §e!us §7no chat para abrir este menu.",
  ].join("\n");

  const form = new ActionFormData()
    .title("§f📖 Guia Rápido")
    .body(text)
    .button("Voltar");

  const res = await form.show(player);
  if (!res.canceled) {
    await showMainMenu(player);
  }
}

/**
 * ============================================================================
 * SaintForge Studio — Gerador de Skin (.png) e .bbmodel a partir de .json
 * ============================================================================
 * Fluxo principal:
 *   1. Lançar arquivo .json (.geo.json Bedrock, .bbmodel Blockbench ou receita .json)
 *      ou usar presets embutidos (Áries Divina, Áries Ouro, Template Base).
 *   2. Personalizar a skin como desejar: acabamento metálico, paletas prontas,
 *      6 cores livres, brilho, bordas, granulação pixel-art, gemas, recorte alpha
 *      nas asas e atribuição de estilo por região UV detectada no .json.
 *   3. Pré-visualizar em 3D (Canvas 2D) e no atlas PNG com mapa UV, e baixar
 *      imediatamente a Skin .png e/ou o arquivo .bbmodel válido para o Blockbench.
 * ============================================================================
 */

(() => {
  'use strict';

  /* ==========================================================================
     1. CONSTANTES, TEMAS RÁPIDOS E PRESETS EMBUTIDOS
     ========================================================================== */

  const STORAGE_KEY = 'saintforge_bbmodel_presets_v2';

  /** Paletas prontas de 1 clique para estilizar qualquer .json ou preset. */
  const QUICK_THEMES = {
    ouro_divino: {
      finish: 'divine_gold',
      palette: {
        goldPrimary: '#f0c451',
        goldShade: '#9e6c19',
        secondary: '#45d4a8',
        underSuit: '#24302a',
        backPrimary: '#fae8a7',
        backAccent: '#7c4c12',
      },
    },
    ouro_classico: {
      finish: 'classic_metal',
      palette: {
        goldPrimary: '#e2ae3b',
        goldShade: '#8b5912',
        secondary: '#d1433b',
        underSuit: '#1f232e',
        backPrimary: '#f2f4f8',
        backAccent: '#c4cbd8',
      },
    },
    espectro: {
      finish: 'surplice_dark',
      palette: {
        goldPrimary: '#3c425e',
        goldShade: '#191d2d',
        secondary: '#c84b9e',
        underSuit: '#11131b',
        backPrimary: '#4d5478',
        backAccent: '#1b1e30',
      },
    },
    prata_celeste: {
      finish: 'brushed_steel',
      palette: {
        goldPrimary: '#cfd7e6',
        goldShade: '#69758c',
        secondary: '#4ba3e3',
        underSuit: '#1d2230',
        backPrimary: '#eef3fa',
        backAccent: '#8d9cb8',
      },
    },
    bronze_pegaso: {
      finish: 'classic_metal',
      palette: {
        goldPrimary: '#d99568',
        goldShade: '#844b2a',
        secondary: '#3ea8e8',
        underSuit: '#222638',
        backPrimary: '#f0f5fc',
        backAccent: '#7fa7d6',
      },
    },
    esmeralda: {
      finish: 'divine_gold',
      palette: {
        goldPrimary: '#d8e3c5',
        goldShade: '#5d7a59',
        secondary: '#39d98a',
        underSuit: '#192621',
        backPrimary: '#d4f7e4',
        backAccent: '#3d8f66',
      },
    },
  };

  /** Opções de estilo de pintura para cada região UV detectada em um .json. */
  const UV_ROLE_OPTIONS = [
    { value: 'helmet', label: 'Elmo + Gema' },
    { value: 'chest', label: 'Peitoral + Gema' },
    { value: 'arms', label: 'Ombreiras' },
    { value: 'horns', label: 'Chifres / Estriado' },
    { value: 'waist_legs', label: 'Cinto / Abas' },
    { value: 'greaves_boots', label: 'Grevas / Botas' },
    { value: 'cape', label: 'Capa (Dobras)' },
    { value: 'wing_left', label: 'Asa Esquerda' },
    { value: 'wing_right', label: 'Asa Direita' },
    { value: 'emblem', label: 'Emblema / Escudo' },
    { value: 'undersuit', label: 'Sub-traje / Malha' },
    { value: 'gold_plate', label: 'Placa Metálica' },
  ];

  const DEFAULT_SKIN_STYLE = {
    finish: 'divine_gold',
    shine: 75,
    border: 2,
    grain: 45,
    gems: true,
    wingAlpha: true,
    rivets: true,
    hornRibs: true,
  };

  const DEFAULT_PRESETS = [
    {
      id: 'aries_divina',
      builtin: true,
      name: 'Áries — Armadura Divina',
      filename: 'aries_armadura_divina.bbmodel',
      modelIdentifier: 'geometry.armor.aries_divina',
      resolution: 64,
      backMode: 'wings',
      hornStyle: 'aries_spiral',
      pauldronStyle: 'divine_layered',
      palette: deepCloneStatic(QUICK_THEMES.ouro_divino.palette),
      skinStyle: deepCloneStatic(DEFAULT_SKIN_STYLE),
      scales: {
        global: 1.0,
        helmHorns: 1.15,
        chestDepth: 1.1,
        pauldrons: 1.2,
        pauldronHorns: 1.25,
        back: 1.2,
        limbs: 1.05,
      },
      bones: {
        head: true,
        body: true,
        leftArm: true,
        rightArm: true,
        leftLeg: true,
        rightLeg: true,
      },
    },
    {
      id: 'aries_ouro',
      builtin: true,
      name: 'Áries — Armadura de Ouro',
      filename: 'aries_armadura_ouro.bbmodel',
      modelIdentifier: 'geometry.armor.aries_ouro',
      resolution: 64,
      backMode: 'cape',
      hornStyle: 'aries_spiral',
      pauldronStyle: 'classic_gold',
      palette: deepCloneStatic(QUICK_THEMES.ouro_classico.palette),
      skinStyle: { ...deepCloneStatic(DEFAULT_SKIN_STYLE), finish: 'classic_metal' },
      scales: {
        global: 1.0,
        helmHorns: 1.0,
        chestDepth: 1.0,
        pauldrons: 1.05,
        pauldronHorns: 1.0,
        back: 1.0,
        limbs: 1.0,
      },
      bones: {
        head: true,
        body: true,
        leftArm: true,
        rightArm: true,
        leftLeg: true,
        rightLeg: true,
      },
    },
    {
      id: 'template_base',
      builtin: true,
      name: 'Template — Armadura Base Editável',
      filename: 'armadura_custom_bedrock.bbmodel',
      modelIdentifier: 'geometry.armor.custom_base',
      resolution: 64,
      backMode: 'none',
      hornStyle: 'minimal_crest',
      pauldronStyle: 'sleek_plate',
      palette: deepCloneStatic(QUICK_THEMES.prata_celeste.palette),
      skinStyle: { ...deepCloneStatic(DEFAULT_SKIN_STYLE), finish: 'brushed_steel' },
      scales: {
        global: 1.0,
        helmHorns: 0.8,
        chestDepth: 0.95,
        pauldrons: 0.95,
        pauldronHorns: 0.6,
        back: 1.0,
        limbs: 0.95,
      },
      bones: {
        head: true,
        body: true,
        leftArm: true,
        rightArm: true,
        leftLeg: true,
        rightLeg: true,
      },
    },
  ];

  /** Pivôs oficiais do esqueleto humanoide no Blockbench (formato bedrock). */
  const BEDROCK_BONE_PIVOTS = {
    head: [0, 24, 0],
    body: [0, 24, 0],
    rightArm: [5, 22, 0],
    leftArm: [-5, 22, 0],
    rightLeg: [1.9, 12, 0],
    leftLeg: [-1.9, 12, 0],
  };

  /** Silhueta de referência do jogador padrão (Steve). */
  const STEVE_REFERENCE_CUBES = [
    { name: 'steve_head', from: [-4, 24, -4], to: [4, 32, 4] },
    { name: 'steve_body', from: [-4, 12, -2], to: [4, 24, 2] },
    { name: 'steve_rightArm', from: [4, 12, -2], to: [8, 24, 2] },
    { name: 'steve_leftArm', from: [-8, 12, -2], to: [-4, 24, 2] },
    { name: 'steve_rightLeg', from: [0, 0, -2], to: [4, 12, 2] },
    { name: 'steve_leftLeg', from: [-4, 0, -2], to: [0, 12, 2] },
  ];

  /**
   * Exemplo embutido de .geo.json Bedrock 128x128 com 4 geometrias (elmo, peitoral+asas,
   * calças/cintura e botas) compatível com resource packs Bedrock (como Saint-Craft).
   */
  function createSampleBedrockGeoJson() {
    const faceBox = (u, v, w = 32, h = 32) => ({
      north: { uv: [u, v], uv_size: [w, h] },
      south: { uv: [u, v], uv_size: [w, h] },
      east: { uv: [u, v], uv_size: [w, h] },
      west: { uv: [u, v], uv_size: [w, h] },
      up: { uv: [u, v], uv_size: [w, h] },
      down: { uv: [u, v], uv_size: [w, h] },
    });

    return {
      format_version: '1.12.0',
      'minecraft:geometry': [
        {
          description: {
            identifier: 'geometry.saintcraft.aries_divina_helmet',
            texture_width: 128,
            texture_height: 128,
            visible_bounds_width: 4.5,
            visible_bounds_height: 4.5,
            visible_bounds_offset: [0, 1.5, 0],
          },
          bones: [
            {
              name: 'head',
              pivot: [0, 24, 0],
              cubes: [
                { origin: [-4.4, 30.2, -4.6], size: [8.8, 2.2, 1.0], uv: faceBox(0, 0) },
                { origin: [-4.3, 31.6, -4.2], size: [8.6, 1.2, 8.6], uv: faceBox(0, 0) },
                { origin: [-4.6, 26.8, -4.0], size: [0.9, 4.2, 7.8], uv: faceBox(0, 0) },
                { origin: [3.7, 26.8, -4.0], size: [0.9, 4.2, 7.8], uv: faceBox(0, 0) },
                { origin: [-4.3, 27.0, 3.6], size: [8.6, 4.6, 1.0], uv: faceBox(0, 0) },
                // Chifres de Áries (UV 96,0)
                { origin: [-6.4, 29.5, -1.8], size: [2.2, 2.2, 2.6], rotation: [-16, 18, -18], pivot: [-5.3, 30.6, -0.5], uv: faceBox(96, 0) },
                { origin: [-7.4, 28.4, 0.4], size: [1.8, 2.0, 2.6], rotation: [-46, 14, -22], pivot: [-6.5, 29.4, 1.7], uv: faceBox(96, 0) },
                { origin: [-7.0, 26.2, 0.2], size: [1.4, 2.2, 1.8], rotation: [18, -14, 12], pivot: [-6.3, 27.3, 1.1], uv: faceBox(96, 0) },
                { origin: [4.2, 29.5, -1.8], size: [2.2, 2.2, 2.6], rotation: [-16, -18, 18], pivot: [5.3, 30.6, -0.5], uv: faceBox(96, 0) },
                { origin: [5.6, 28.4, 0.4], size: [1.8, 2.0, 2.6], rotation: [-46, -14, 22], pivot: [6.5, 29.4, 1.7], uv: faceBox(96, 0) },
                { origin: [5.6, 26.2, 0.2], size: [1.4, 2.2, 1.8], rotation: [18, 14, -12], pivot: [6.3, 27.3, 1.1], uv: faceBox(96, 0) },
              ],
            },
          ],
        },
        {
          description: {
            identifier: 'geometry.saintcraft.aries_divina_chestplate',
            texture_width: 128,
            texture_height: 128,
            visible_bounds_width: 4.5,
            visible_bounds_height: 4.5,
            visible_bounds_offset: [0, 1.5, 0],
          },
          bones: [
            {
              name: 'body',
              pivot: [0, 24, 0],
              cubes: [
                { origin: [-4.4, 12.2, -2.5], size: [8.8, 11.8, 5.0], uv: faceBox(32, 0) },
                { origin: [-3.8, 17.5, -3.1], size: [7.6, 5.2, 0.9], uv: faceBox(32, 0) },
                // Asas Divinas nas costas (UV 0,64 e 64,64 em 64x64)
                { origin: [-20.5, 13.5, 2.8], size: [17.5, 14.5, 0.5], uv: faceBox(0, 64, 64, 64) },
                { origin: [3.0, 13.5, 2.8], size: [17.5, 14.5, 0.5], uv: faceBox(64, 64, 64, 64) },
              ],
            },
            {
              name: 'rightArm',
              pivot: [-5, 22, 0],
              cubes: [
                { origin: [-8.3, 12.2, -2.3], size: [4.6, 11.6, 4.6], uv: faceBox(64, 0) },
                { origin: [-9.4, 20.6, -3.0], size: [5.6, 3.8, 6.0], uv: faceBox(64, 0) },
                { origin: [-11.3, 22.0, -1.8], size: [2.6, 2.8, 3.6], rotation: [0, 0, 24], pivot: [-10.0, 23.2, 0], uv: faceBox(96, 0) },
              ],
            },
            {
              name: 'leftArm',
              pivot: [5, 22, 0],
              cubes: [
                { origin: [3.7, 12.2, -2.3], size: [4.6, 11.6, 4.6], uv: faceBox(64, 0) },
                { origin: [3.8, 20.6, -3.0], size: [5.6, 3.8, 6.0], uv: faceBox(64, 0) },
                { origin: [8.7, 22.0, -1.8], size: [2.6, 2.8, 3.6], rotation: [0, 0, -24], pivot: [10.0, 23.2, 0], uv: faceBox(96, 0) },
              ],
            },
          ],
        },
        {
          description: {
            identifier: 'geometry.saintcraft.aries_divina_leggings',
            texture_width: 128,
            texture_height: 128,
          },
          bones: [
            {
              name: 'waist',
              pivot: [0, 12, 0],
              cubes: [
                { origin: [-4.5, 10.6, -2.7], size: [9.0, 2.6, 5.4], uv: faceBox(0, 32) },
              ],
            },
            {
              name: 'rightLeg',
              pivot: [-1.9, 12, 0],
              cubes: [
                { origin: [-4.2, 5.2, -2.3], size: [4.0, 6.8, 4.6], uv: faceBox(0, 32) },
              ],
            },
            {
              name: 'leftLeg',
              pivot: [1.9, 12, 0],
              cubes: [
                { origin: [0.2, 5.2, -2.3], size: [4.0, 6.8, 4.6], uv: faceBox(0, 32) },
              ],
            },
          ],
        },
        {
          description: {
            identifier: 'geometry.saintcraft.aries_divina_boots',
            texture_width: 128,
            texture_height: 128,
          },
          bones: [
            {
              name: 'rightLeg',
              pivot: [-1.9, 12, 0],
              cubes: [
                { origin: [-4.3, 0.0, -2.4], size: [4.1, 5.4, 4.8], uv: faceBox(32, 32) },
                { origin: [-4.3, 0.0, -3.4], size: [4.1, 1.8, 1.4], uv: faceBox(32, 32) },
              ],
            },
            {
              name: 'leftLeg',
              pivot: [1.9, 12, 0],
              cubes: [
                { origin: [0.2, 0.0, -2.4], size: [4.1, 5.4, 4.8], uv: faceBox(32, 32) },
                { origin: [0.2, 0.0, -3.4], size: [4.1, 1.8, 1.4], uv: faceBox(32, 32) },
              ],
            },
          ],
        },
      ],
    };
  }

  /* ==========================================================================
     2. UTILITÁRIOS (UUID, MATEMÁTICA, CORES E SANITIZAÇÃO)
     ========================================================================== */

  function deepCloneStatic(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function generateUUID() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function hexToRgb(hex) {
    const clean = (hex || '#d8a548').replace('#', '').trim();
    const num = parseInt(
      clean.length === 3
        ? clean.split('').map((ch) => ch + ch).join('')
        : clean.padEnd(6, '0').slice(0, 6),
      16
    );
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  function shadeRgb(rgb, factor) {
    return {
      r: clamp(Math.round(rgb.r * factor), 0, 255),
      g: clamp(Math.round(rgb.g * factor), 0, 255),
      b: clamp(Math.round(rgb.b * factor), 0, 255),
    };
  }

  function mixRgb(a, b, t) {
    const k = clamp(t, 0, 1);
    return {
      r: Math.round(a.r + (b.r - a.r) * k),
      g: Math.round(a.g + (b.g - a.g) * k),
      b: Math.round(a.b + (b.b - a.b) * k),
    };
  }

  function rgbCss(rgb, alpha = 1) {
    return alpha < 1
      ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
      : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  }

  function slugify(str) {
    return (str || 'skin')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'skin';
  }

  function normalizeFilename(name) {
    const trimmed = (name || 'armadura.bbmodel').trim().replace(/[\\/:*?"<>|]+/g, '_');
    return trimmed.toLowerCase().endsWith('.bbmodel') ? trimmed : `${trimmed}.bbmodel`;
  }

  /** Remove comentários // e /* *\/ comuns em arquivos JSON do Minecraft Bedrock. */
  function parseJsonLenient(text) {
    try {
      return JSON.parse(text);
    } catch (_) {
      const stripped = text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '')
        .replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(stripped);
    }
  }

  /* ==========================================================================
     3. MOTOR DE PINTURA PROCEDURAL DE SKIN PNG (SENSÍVEL ÀS REGIÕES UV)
     ========================================================================== */

  /**
   * Pinta uma região retangular específica (rx, ry, rw, rh) no canvas da skin
   * de acordo com o papel visual escolhido (elmo, peitoral, braço, chifre, cinto,
   * grevas, capa, asa esquerda/direita com recorte alpha, emblema, sub-traje).
   */
  function paintUvRegion(ctx, rect, role, palette, skinStyle) {
    const { x: rx, y: ry, w: rw, h: rh } = rect;
    if (rw <= 0 || rh <= 0) return;

    const cMain = hexToRgb(palette.goldPrimary);
    const cShade = hexToRgb(palette.goldShade);
    const cGem = hexToRgb(palette.secondary);
    const cUnder = hexToRgb(palette.underSuit);
    const cBack = hexToRgb(palette.backPrimary);
    const cBackAcc = hexToRgb(palette.backAccent);

    const finish = skinStyle.finish || 'divine_gold';
    const shineAmt = (Number(skinStyle.shine) || 0) / 100;
    const borderPx = Math.max(0, Math.round(Number(skinStyle.border) || 0));
    const grainAmt = (Number(skinStyle.grain) || 0) / 100;
    const drawGems = Boolean(skinStyle.gems);
    const wingAlpha = Boolean(skinStyle.wingAlpha);
    const drawRivets = Boolean(skinStyle.rivets);
    const hornRibs = Boolean(skinStyle.hornRibs);

    const cBright = mixRgb(cMain, { r: 255, g: 252, b: 235 }, finish === 'surplice_dark' ? 0.35 : 0.52);
    const cDark = shadeRgb(cShade, finish === 'surplice_dark' ? 0.55 : 0.65);

    const setPx = (lx, ly, rgb, alpha = 1) => {
      if (lx < 0 || ly < 0 || lx >= rw || ly >= rh) return;
      ctx.fillStyle = rgbCss(rgb, alpha);
      ctx.fillRect(rx + lx, ry + ly, 1, 1);
    };

    // Helper: brilho metálico diagonal suave
    const metalColor = (lx, ly, baseRgb, darkRgb) => {
      const nx = lx / Math.max(1, rw - 1);
      const ny = ly / Math.max(1, rh - 1);

      let factor = 1.0;
      if (finish === 'pixel_clean') {
        factor = 1.0 + (ny < 0.25 ? 0.08 : ny > 0.78 ? -0.1 : 0);
      } else if (finish === 'brushed_steel') {
        const streak = Math.sin(ny * 26) * 0.06 + Math.sin((nx + ny) * 5.2) * 0.16 * shineAmt;
        factor = 0.96 + streak;
      } else if (finish === 'surplice_dark') {
        const edgeGlow = Math.exp(-Math.pow((nx + ny - 0.85) * 4.5, 2)) * 0.45 * shineAmt;
        factor = 0.86 + edgeGlow - ny * 0.12;
      } else {
        // divine_gold / classic_metal: faixa especular diagonal + leve gradiente vertical
        const diag = Math.exp(-Math.pow((nx * 0.85 + ny * 0.85 - 0.62) * 3.8, 2));
        const diag2 = Math.exp(-Math.pow((nx * 0.85 + ny * 0.85 - 1.25) * 5.2, 2)) * 0.45;
        factor = 0.92 + (diag + diag2) * 0.42 * shineAmt - ny * 0.10;
      }

      // Granulação pixel-art controlada
      if (grainAmt > 0) {
        const hash = (((lx * 19 + ly * 37) % 11) - 5) / 5;
        factor += hash * 0.07 * grainAmt;
      }

      // Micro-rebites espaçados nas placas
      if (drawRivets && rw >= 16 && rh >= 16 && lx > 3 && lx < rw - 4 && ly > 3 && ly < rh - 4) {
        if (lx % 5 === 2 && ly % 5 === 2) {
          factor += 0.12;
        }
      }

      return factor < 0.78 ? mixRgb(darkRgb, baseRgb, 0.5) : shadeRgb(baseRgb, factor);
    };

    // Helper: desenha moldura em relevo (chanfro claro topo/esquerda, escuro base/direita)
    const drawBevelFrame = (bx, by, bw, bh, thick = borderPx, outerCol = cDark, hiCol = cBright) => {
      if (thick <= 0 || bw < 4 || bh < 4) return;
      for (let t = 0; t < thick; t++) {
        for (let i = 0; i < bw; i++) {
          setPx(bx + i, by + t, t === 0 ? outerCol : hiCol);
          setPx(bx + i, by + bh - 1 - t, outerCol);
        }
        for (let j = 0; j < bh; j++) {
          setPx(bx + t, by + j, t === 0 ? outerCol : hiCol);
          setPx(bx + bw - 1 - t, by + j, outerCol);
        }
      }
    };

    // Helper: desenha gema lapidada brilhante centrada em (cx, cy) com raio r
    const drawGemMedallion = (cx, cy, radius) => {
      if (!drawGems || radius < 1.5) return;
      const r2 = radius * radius;
      const rimR2 = (radius + 1.2) * (radius + 1.2);
      for (let dy = -Math.ceil(radius + 2); dy <= Math.ceil(radius + 2); dy++) {
        for (let dx = -Math.ceil(radius + 2); dx <= Math.ceil(radius + 2); dx++) {
          const d2 = dx * dx + dy * dy;
          if (d2 <= rimR2 && d2 > r2) {
            setPx(Math.round(cx + dx), Math.round(cy + dy), cDark);
          } else if (d2 <= r2) {
            const norm = Math.sqrt(d2) / radius;
            const glint = dx < 0 && dy < 0 && norm < 0.55;
            const col = glint
              ? mixRgb(cGem, { r: 255, g: 255, b: 255 }, 0.72)
              : shadeRgb(cGem, 1.15 - norm * 0.45);
            setPx(Math.round(cx + dx), Math.round(cy + dy), col);
          }
        }
      }
    };

    /* -------------------- PINTORES ESPECIALIZADOS POR PAPEL -------------------- */

    // 1. ASAS COM RECORTE ALPHA REAL (Esquerda / Direita)
    if (role === 'wing_left' || role === 'wing_right') {
      ctx.clearRect(rx, ry, rw, rh);
      const isRight = role === 'wing_right';
      const featherCount = Math.max(4, Math.round(rw / 8));

      for (let ly = 0; ly < rh; ly++) {
        const ny = ly / Math.max(1, rh - 1);
        for (let lx = 0; lx < rw; lx++) {
          // Coordenada horizontal normalizada: 0 = raiz da asa (costas), 1 = ponta externa
          const nx = isRight ? (lx / Math.max(1, rw - 1)) : (1 - lx / Math.max(1, rw - 1));

          if (wingAlpha) {
            // Bordo superior curvado (envergadura elegante) + bordo inferior recortado em penas
            const topEdge = 0.06 + nx * 0.20 + Math.pow(nx, 2) * 0.04;
            const wave = Math.abs(Math.sin(nx * Math.PI * featherCount)) * 0.16;
            const bottomEdge = 0.90 - nx * 0.34 - wave;

            if (ny < topEdge || ny > bottomEdge) continue; // Transparente fora da pena!

            const distTop = ny - topEdge;
            const distBottom = bottomEdge - ny;
            const isOutline = distTop < 0.085 || distBottom < 0.075 || nx > 0.94;

            if (isOutline) {
              setPx(lx, ly, mixRgb(cBackAcc, cDark, 0.38));
            } else {
              const featherShade = 0.92 + (1 - ny) * 0.25 * shineAmt + Math.sin(nx * Math.PI * featherCount * 2) * 0.06;
              setPx(lx, ly, shadeRgb(cBack, featherShade));
            }
          } else {
            // Modo asa sólida metálica (sem transparência)
            const rib = (ny < 0.16 || ly % 6 === 0) ? cBackAcc : cBack;
            setPx(lx, ly, metalColor(lx, ly, rib, cBackAcc));
          }
        }
      }
      return;
    }

    // 2. CAPA TRASEIRA (Dobras verticais acetinadas + barras douradas)
    if (role === 'cape') {
      const barH = Math.max(2, Math.round(rh * 0.12));
      for (let ly = 0; ly < rh; ly++) {
        const isTrim = ly < barH || ly >= rh - barH;
        for (let lx = 0; lx < rw; lx++) {
          if (isTrim) {
            const col = (ly === 0 || ly === barH - 1 || ly === rh - barH || ly === rh - 1)
              ? cDark
              : metalColor(lx, ly, cMain, cShade);
            setPx(lx, ly, col);
          } else {
            const nx = lx / Math.max(1, rw - 1);
            const fold = Math.sin(nx * Math.PI * 5) * 0.12;
            const shade = 0.94 + fold - (ly / rh) * 0.08;
            const col = fold < -0.04 ? mixRgb(cBack, cBackAcc, 0.45) : shadeRgb(cBack, shade);
            setPx(lx, ly, col);
          }
        }
      }
      return;
    }

    // 3. CHIFRES / ESPINHOS / ESTRIAS ANELADAS
    if (role === 'horns') {
      const bandH = Math.max(2, Math.round(rh / 8));
      for (let ly = 0; ly < rh; ly++) {
        const phase = ly % bandH;
        for (let lx = 0; lx < rw; lx++) {
          let base = metalColor(lx, ly, cMain, cShade);
          if (hornRibs) {
            if (phase === 0) base = shadeRgb(base, 1.18);
            else if (phase === bandH - 1) base = mixRgb(cDark, cShade, 0.45);
          }
          setPx(lx, ly, base);
        }
      }
      drawBevelFrame(0, 0, rw, rh, Math.min(borderPx, 1));
      return;
    }

    // 4. SUB-TRAJE / MALHA ENTRELAÇADA
    if (role === 'undersuit') {
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          const weave = (lx + ly) % 2 === 0 ? 1.12 : 0.86;
          const seam = ly % 4 === 0 ? 0.9 : 1.0;
          setPx(lx, ly, shadeRgb(cUnder, weave * seam));
        }
      }
      return;
    }

    // 5. EMBLEMA / ESCUDO CIRCULAR COM GEMA CENTRAL
    if (role === 'emblem') {
      ctx.clearRect(rx, ry, rw, rh);
      const cx = (rw - 1) / 2;
      const cy = (rh - 1) / 2;
      const maxR = Math.min(rw, rh) * 0.46;
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          const d = Math.hypot(lx - cx, ly - cy);
          if (d > maxR) continue;
          const ring = d / maxR;
          if (ring > 0.88) setPx(lx, ly, cDark);
          else if (ring > 0.68) setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
          else if (ring > 0.52) setPx(lx, ly, cShade);
          else setPx(lx, ly, shadeRgb(cBright, 0.96));
        }
      }
      drawGemMedallion(cx, cy, Math.max(2, maxR * 0.28));
      return;
    }

    // 6. PEITORAL / COURAÇA ESCULPIDA (Fundo sub-traje + placa peitoral + gema + abdômen)
    if (role === 'chest') {
      // Fundo sub-traje nas laterais inferiores
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          setPx(lx, ly, shadeRgb(cUnder, (lx + ly) % 2 === 0 ? 1.05 : 0.92));
        }
      }
      const pad = Math.max(1, Math.round(rw * 0.08));
      const chestH = Math.round(rh * 0.54);
      // Placa peitoral superior
      for (let ly = pad; ly < chestH; ly++) {
        for (let lx = pad; lx < rw - pad; lx++) {
          setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
        }
      }
      drawBevelFrame(pad, pad, rw - pad * 2, chestH - pad, Math.min(borderPx, 2));

      // Duas placas abdominais escalonadas
      const ab1W = Math.round(rw * 0.62);
      const ab1X = Math.round((rw - ab1W) / 2);
      const ab1Y = chestH + 1;
      const ab1H = Math.max(3, Math.round(rh * 0.18));
      for (let ly = ab1Y; ly < ab1Y + ab1H; ly++) {
        for (let lx = ab1X; lx < ab1X + ab1W; lx++) {
          setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
        }
      }
      drawBevelFrame(ab1X, ab1Y, ab1W, ab1H, 1);

      const ab2W = Math.round(rw * 0.44);
      const ab2X = Math.round((rw - ab2W) / 2);
      const ab2Y = ab1Y + ab1H + 1;
      const ab2H = Math.max(3, rh - ab2Y - pad);
      for (let ly = ab2Y; ly < ab2Y + ab2H; ly++) {
        for (let lx = ab2X; lx < ab2X + ab2W; lx++) {
          setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
        }
      }
      drawBevelFrame(ab2X, ab2Y, ab2W, ab2H, 1);

      drawGemMedallion(rw * 0.5, pad + (chestH - pad) * 0.52, Math.max(2, Math.min(rw, rh) * 0.13));
      return;
    }

    // 7. ELMO / DIADEMA COM TIARA E GEMA FRONTAL
    if (role === 'helmet') {
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
        }
      }
      drawBevelFrame(0, 0, rw, rh, borderPx);
      // Moldura frontal da tiara
      const tiaraX = Math.round(rw * 0.14);
      const tiaraY = Math.round(rh * 0.08);
      const tiaraW = rw - tiaraX * 2;
      const tiaraH = Math.max(4, Math.round(rh * 0.24));
      drawBevelFrame(tiaraX, tiaraY, tiaraW, tiaraH, 1, cDark, cBright);
      drawGemMedallion(rw * 0.5, tiaraY + tiaraH * 0.5, Math.max(2, Math.min(rw, rh) * 0.11));
      return;
    }

    // 8. CINTO + ABAS VERTICAIS DAS COXAS (WAIST / LEGGINGS)
    if (role === 'waist_legs') {
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          setPx(lx, ly, shadeRgb(cUnder, (lx + ly) % 2 === 0 ? 1.04 : 0.92));
        }
      }
      const beltH = Math.max(5, Math.round(rh * 0.30));
      for (let ly = 0; ly < beltH; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
        }
      }
      drawBevelFrame(0, 0, rw, beltH, Math.min(borderPx, 2));
      drawGemMedallion(rw * 0.5, beltH * 0.5, Math.max(2, beltH * 0.32));

      // 4 faixas/abas verticais blindadas abaixo do cinto
      const flaps = 4;
      const gap = Math.max(1, Math.round(rw * 0.05));
      const flapW = Math.max(3, Math.floor((rw - gap * (flaps + 1)) / flaps));
      const flapY = beltH + Math.max(1, Math.round(rh * 0.06));
      const flapH = Math.max(4, rh - flapY - 1);
      for (let f = 0; f < flaps; f++) {
        const fx = gap + f * (flapW + gap);
        for (let ly = flapY; ly < flapY + flapH; ly++) {
          for (let lx = fx; lx < fx + flapW; lx++) {
            setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
          }
        }
        drawBevelFrame(fx, flapY, flapW, flapH, 1);
      }
      return;
    }

    // 9. GREVAS + JOELHEIRA + BOTAS
    if (role === 'greaves_boots') {
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          setPx(lx, ly, shadeRgb(cUnder, 0.9));
        }
      }
      const topH = Math.round(rh * 0.44);
      // Placa da joelheira/greva superior
      for (let ly = 1; ly < topH; ly++) {
        for (let lx = 1; lx < rw - 1; lx++) {
          setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
        }
      }
      drawBevelFrame(1, 1, rw - 2, topH - 1, Math.min(borderPx, 2));
      drawGemMedallion(rw * 0.5, topH * 0.5, Math.max(1.8, Math.min(rw, rh) * 0.09));

      // Placa da bota inferior
      const botY = topH + Math.max(2, Math.round(rh * 0.06));
      for (let ly = botY; ly < rh - 1; ly++) {
        for (let lx = 1; lx < rw - 1; lx++) {
          setPx(lx, ly, metalColor(lx, ly, ly > rh - 6 ? cShade : cMain, cShade));
        }
      }
      drawBevelFrame(1, botY, rw - 2, rh - 1 - botY, Math.min(borderPx, 2));
      return;
    }

    // 10. OMBREIRAS / BRAÇADEIRAS (CAMADAS ESCALONADAS)
    if (role === 'arms') {
      const splitY = Math.round(rh * 0.52);
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
        }
      }
      drawBevelFrame(0, 0, rw, splitY, Math.min(borderPx, 2));
      drawBevelFrame(1, splitY + 1, rw - 2, rh - splitY - 1, Math.min(borderPx, 2));
      return;
    }

    // 11. PADRÃO: PLACA METÁLICA PRINCIPAL (gold_plate)
    for (let ly = 0; ly < rh; ly++) {
      for (let lx = 0; lx < rw; lx++) {
        setPx(lx, ly, metalColor(lx, ly, cMain, cShade));
      }
    }
    drawBevelFrame(0, 0, rw, rh, borderPx);
  }

  /**
   * Mapeamento das 6 zonas padrão usadas nos presets embutidos (grade 64×64).
   */
  const PRESET_ZONES_64 = [
    { key: 'gold', label: '0,0 Ouro Principal', role: 'gold_plate', x: 0, y: 0, w: 32, h: 32 },
    { key: 'shade', label: '32,0 Sombra & Chifres', role: 'horns', x: 32, y: 0, w: 32, h: 32 },
    { key: 'secondary', label: '0,32 Detalhes & Gemas', role: 'helmet', x: 0, y: 32, w: 32, h: 16 },
    { key: 'undersuit', label: '32,32 Sub-traje / Malha', role: 'undersuit', x: 32, y: 32, w: 32, h: 16 },
    { key: 'backPrimary', label: '0,48 Capa / Asas Base', role: 'cape', x: 0, y: 48, w: 32, h: 16 },
    { key: 'backAccent', label: '32,48 Nervuras / Barra', role: 'arms', x: 32, y: 48, w: 32, h: 16 },
  ];

  /** Gera o atlas PNG padrão (usado pelos presets procedurais). */
  function generatePresetTextureAtlas(config) {
    const res = Number(config.resolution) || 64;
    const scale = res / 64;
    const canvas = document.createElement('canvas');
    canvas.width = res;
    canvas.height = res;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const pal = config.palette;
    const style = config.skinStyle || DEFAULT_SKIN_STYLE;

    // 1. Ouro Principal (0,0 .. 32,32)
    paintUvRegion(ctx, { x: 0, y: 0, w: Math.round(32 * scale), h: Math.round(32 * scale) }, 'gold_plate', pal, style);
    // 2. Sombra / Chifres estriados (32,0 .. 64,32)
    paintUvRegion(
      ctx,
      { x: Math.round(32 * scale), y: 0, w: Math.round(32 * scale), h: Math.round(32 * scale) },
      'horns',
      { ...pal, goldPrimary: pal.goldShade, goldShade: pal.goldShade },
      style
    );
    // 3. Detalhes / Gemas (0,32 .. 32,48)
    paintUvRegion(
      ctx,
      { x: 0, y: Math.round(32 * scale), w: Math.round(32 * scale), h: Math.round(16 * scale) },
      'gold_plate',
      { ...pal, goldPrimary: pal.secondary, goldShade: pal.goldShade },
      style
    );
    // 4. Sub-traje (32,32 .. 64,48)
    paintUvRegion(
      ctx,
      { x: Math.round(32 * scale), y: Math.round(32 * scale), w: Math.round(32 * scale), h: Math.round(16 * scale) },
      'undersuit',
      pal,
      style
    );
    // 5A. Capa / Asas Base (0,48 .. 32,64)
    paintUvRegion(
      ctx,
      { x: 0, y: Math.round(48 * scale), w: Math.round(32 * scale), h: Math.round(16 * scale) },
      config.backMode === 'cape' ? 'cape' : 'gold_plate',
      { ...pal, goldPrimary: pal.backPrimary, goldShade: pal.backAccent },
      style
    );
    // 5B. Detalhe Costas (32,48 .. 64,64)
    paintUvRegion(
      ctx,
      { x: Math.round(32 * scale), y: Math.round(48 * scale), w: Math.round(32 * scale), h: Math.round(16 * scale) },
      'gold_plate',
      { ...pal, goldPrimary: pal.backAccent, goldShade: pal.goldShade },
      style
    );

    const zones = PRESET_ZONES_64.map((z) => ({
      id: z.key,
      x: Math.round(z.x * scale),
      y: Math.round(z.y * scale),
      w: Math.round(z.w * scale),
      h: Math.round(z.h * scale),
      role: z.role,
      label: z.label,
    }));

    return {
      canvas,
      dataUrl: canvas.toDataURL('image/png'),
      width: res,
      height: res,
      zones,
    };
  }

  /**
   * Classifica automaticamente o papel de uma região UV descoberta em um .json
   * importado com base no nome dos ossos, proporções e coordenadas UV.
   */
  function autoClassifyUvZone(zone, texW, texH) {
    const bones = [...zone.bones].map((b) => b.toLowerCase());
    const boneStr = bones.join(' ');
    const ratioW = zone.w / Math.max(1, texW);
    const ratioH = zone.h / Math.max(1, texH);

    // Regiões grandes na metade inferior (ex.: 64x64 em 128x128) costumam ser asas
    if ((ratioW >= 0.4 && ratioH >= 0.35) || boneStr.includes('wing') || boneStr.includes('asa')) {
      return zone.x >= texW * 0.45 ? 'wing_right' : 'wing_left';
    }
    if (boneStr.includes('cape') || boneStr.includes('capa')) {
      return 'cape';
    }
    if (boneStr.includes('horn') || boneStr.includes('chifre') || boneStr.includes('spike')) {
      return 'horns';
    }
    // Padrão comum de atlas 128x128 (Saint-Craft): (96,0) = chifres/adornos, (96,32) = capa
    if (zone.x >= texW * 0.7 && zone.y < texH * 0.25 && (bones.includes('head') || boneStr.includes('arm'))) {
      return 'horns';
    }
    if (zone.x >= texW * 0.7 && zone.y >= texH * 0.2 && zone.y < texH * 0.5 && bones.includes('body')) {
      return 'cape';
    }
    if (bones.includes('head') && !bones.includes('body')) {
      return 'helmet';
    }
    if (bones.includes('body') && !bones.includes('head') && !boneStr.includes('leg')) {
      return 'chest';
    }
    if (bones.some((b) => b.includes('arm'))) {
      return 'arms';
    }
    if (bones.includes('waist') || (bones.some((b) => b.includes('leg')) && zone.x < texW * 0.2)) {
      return 'waist_legs';
    }
    if (bones.some((b) => b.includes('leg')) || boneStr.includes('boot') || boneStr.includes('greave')) {
      return 'greaves_boots';
    }
    return 'gold_plate';
  }

  /**
   * Gera a textura PNG pintando exatamente sobre todas as regiões UV encontradas
   * em um .json importado (seja Per-Face UV ou Box UV).
   */
  function generateImportedSkinCanvas(zones, texW, texH, palette, skinStyle, roleOverrides) {
    const canvas = document.createElement('canvas');
    canvas.width = texW;
    canvas.height = texH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // Se nenhuma região usa recorte alpha nas asas, mantém fundo transparente limpo fora das UVs
    ctx.clearRect(0, 0, texW, texH);

    // Ordena regiões maiores primeiro para que detalhes menores não sejam encobertos
    const ordered = [...zones].sort((a, b) => (b.w * b.h) - (a.w * a.h));

    ordered.forEach((zone) => {
      const role = roleOverrides[zone.id] || zone.autoRole || 'gold_plate';
      paintUvRegion(ctx, zone, role, palette, skinStyle);
    });

    return {
      canvas,
      dataUrl: canvas.toDataURL('image/png'),
      width: texW,
      height: texH,
      zones,
    };
  }

  /* ==========================================================================
     4. PARSER UNIVERSAL DE .JSON (.geo.json Bedrock, .bbmodel, Receita .json)
     ========================================================================== */

  /**
   * Analisa o arquivo .json enviado/colado pelo usuário e extrai sua estrutura
   * normalizada para visualização 3D, geração de skin PNG e exportação .bbmodel.
   */
  function parseIncomingJson(rawText, fileName = 'modelo.json') {
    const data = parseJsonLenient(rawText);
    if (!data || typeof data !== 'object') {
      throw new Error('O conteúdo informado não é um objeto JSON válido.');
    }

    // CASO 1: Receita SaintForge (.json de paleta/estilo/preset)
    if (data.saintforge_recipe === true || (data.palette && !data.elements && !data['minecraft:geometry'])) {
      return {
        kind: 'recipe',
        formatLabel: 'Receita Skin .json',
        fileName,
        recipe: data,
      };
    }

    // CASO 2: Blockbench .bbmodel
    if (Array.isArray(data.elements) && Array.isArray(data.outliner)) {
      const texW = Number(data.resolution?.width) || 64;
      const texH = Number(data.resolution?.height) || 64;
      return {
        kind: 'bbmodel',
        formatLabel: 'Blockbench .bbmodel',
        fileName,
        name: data.name || fileName.replace(/\.(bbmodel|json)$/i, ''),
        identifier: data.model_identifier || `geometry.armor.${slugify(fileName)}`,
        textureWidth: texW,
        textureHeight: texH,
        boxUv: Boolean(data.meta?.box_uv),
        rawBbmodel: data,
        geometries: [
          {
            id: data.model_identifier || 'bbmodel_root',
            label: data.name || 'Modelo .bbmodel',
            textureWidth: texW,
            textureHeight: texH,
          },
        ],
      };
    }

    // CASO 3: Minecraft Bedrock .geo.json (1.12.0+ "minecraft:geometry")
    if (Array.isArray(data['minecraft:geometry']) && data['minecraft:geometry'].length > 0) {
      const geometries = data['minecraft:geometry'].map((g, idx) => {
        const desc = g.description || {};
        return {
          id: desc.identifier || `geometry_${idx + 1}`,
          label: (desc.identifier || `Geometria #${idx + 1}`).replace(/^geometry\./, ''),
          textureWidth: Number(desc.texture_width) || 64,
          textureHeight: Number(desc.texture_height) || 64,
          visibleBox: [
            Number(desc.visible_bounds_width) || 4,
            Number(desc.visible_bounds_height) || 4,
            Number((desc.visible_bounds_offset || [])[1]) || 0,
          ],
          bones: Array.isArray(g.bones) ? g.bones : [],
        };
      });

      return {
        kind: 'bedrock_geo',
        formatLabel: 'Bedrock .geo.json',
        fileName,
        name: fileName.replace(/\.geo\.json$/i, '').replace(/\.json$/i, ''),
        identifier: geometries[0].id,
        textureWidth: geometries[0].textureWidth,
        textureHeight: geometries[0].textureHeight,
        geometries,
      };
    }

    // CASO 4: Minecraft Bedrock Legacy .geo.json (chaves "geometry.xxx" na raiz)
    const legacyKeys = Object.keys(data).filter((k) => k.startsWith('geometry.') && data[k] && Array.isArray(data[k].bones));
    if (legacyKeys.length > 0) {
      const geometries = legacyKeys.map((key) => {
        const g = data[key];
        return {
          id: key,
          label: key.replace(/^geometry\./, ''),
          textureWidth: Number(g.texturewidth) || 64,
          textureHeight: Number(g.textureheight) || 64,
          visibleBox: [4, 4, 0],
          bones: g.bones || [],
        };
      });

      return {
        kind: 'bedrock_geo',
        formatLabel: 'Bedrock Legacy .json',
        fileName,
        name: fileName.replace(/\.geo\.json$/i, '').replace(/\.json$/i, ''),
        identifier: geometries[0].id,
        textureWidth: geometries[0].textureWidth,
        textureHeight: geometries[0].textureHeight,
        geometries,
      };
    }

    throw new Error('Formato JSON não reconhecido. Envie um .geo.json (Bedrock), .bbmodel (Blockbench) ou receita .json.');
  }

  /* ==========================================================================
     5. CONSTRUTOR DE .BBMODEL A PARTIR DE .JSON IMPORTADO
     ========================================================================== */

  /** Calcula faces Box UV no padrão Blockbench. */
  function computeBoxUvFaces(uvOffset, w, h, d) {
    const [u, v] = uvOffset;
    const iw = Math.max(1, Math.floor(w));
    const ih = Math.max(1, Math.floor(h));
    const id = Math.max(1, Math.floor(d));
    return {
      north: { uv: [u + id, v + id, u + id + iw, v + id + ih], texture: 0 },
      east: { uv: [u, v + id, u + id, v + id + ih], texture: 0 },
      south: { uv: [u + id + iw + id, v + id, u + id + iw + id + iw, v + id + ih], texture: 0 },
      west: { uv: [u + id + iw, v + id, u + id + iw + id, v + id + ih], texture: 0 },
      up: { uv: [u + id + iw, v + id, u + id, v], texture: 0 },
      down: { uv: [u + id + iw + iw, v, u + id + iw, v + id], texture: 0 },
    };
  }

  /**
   * Converte o arquivo importado (.geo.json ou .bbmodel) em um modelo completo
   * com pele PNG recém-pintada sobre as UVs exatas do .json e .bbmodel pronto.
   */
  function buildSceneFromImported(importState, config) {
    const src = importState.parsed;
    const scaleGlobal = Number(config.scales.global) || 1;
    const uvMode = importState.uvMode || 'preserve';
    const overrideRes = importState.resolutionOverride === 'auto'
      ? null
      : Number(importState.resolutionOverride);

    let baseTexW = src.textureWidth || 64;
    let baseTexH = src.textureHeight || 64;

    if (src.kind === 'bedrock_geo' && importState.selectedGeoId !== '__all__') {
      const picked = src.geometries.find((g) => g.id === importState.selectedGeoId);
      if (picked) {
        baseTexW = picked.textureWidth;
        baseTexH = picked.textureHeight;
      }
    }

    const outTexW = overrideRes || baseTexW;
    const outTexH = overrideRes || baseTexH;
    const uvScaleX = outTexW / Math.max(1, baseTexW);
    const uvScaleY = outTexH / Math.max(1, baseTexH);

    const elements = [];
    const outliner = [];
    const previewMeta = new Map();
    const zoneMap = new Map(); // "x,y,w,h" -> { id, x, y, w, h, bones: Set, count }
    let hasPerFaceUv = false;

    const registerUvZone = (u, v, w, h, boneName) => {
      const x0 = clamp(Math.floor(Math.min(u, u + w)), 0, outTexW - 1);
      const y0 = clamp(Math.floor(Math.min(v, v + h)), 0, outTexH - 1);
      const x1 = clamp(Math.ceil(Math.max(u, u + w)), x0 + 1, outTexW);
      const y1 = clamp(Math.ceil(Math.max(v, v + h)), y0 + 1, outTexH);
      const zw = x1 - x0;
      const zh = y1 - y0;
      const key = `${x0},${y0},${zw}x${zh}`;

      if (!zoneMap.has(key)) {
        zoneMap.set(key, {
          id: key,
          x: x0,
          y: y0,
          w: zw,
          h: zh,
          bones: new Set(),
          count: 0,
        });
      }
      const z = zoneMap.get(key);
      z.bones.add(boneName || 'body');
      z.count++;
      return key;
    };

    const makeGroup = (name, origin, color, children = [], rot = [0, 0, 0]) => ({
      name,
      origin: [round2(origin[0]), round2(origin[1]), round2(origin[2])],
      rotation: [round2(rot[0] || 0), round2(rot[1] || 0), round2(rot[2] || 0)],
      color,
      uuid: generateUUID(),
      export: true,
      mirror_uv: false,
      isOpen: true,
      locked: false,
      visibility: true,
      autouv: 0,
      children,
    });

    if (src.kind === 'bedrock_geo') {
      const selectedGeos = importState.selectedGeoId === '__all__'
        ? src.geometries
        : src.geometries.filter((g) => g.id === importState.selectedGeoId);

      // Agrupa ossos de mesmo nome (ex.: leftLeg de leggings + leftLeg de boots) para um Outliner limpo
      const mergedBones = new Map();
      const boneOrder = [];

      selectedGeos.forEach((geo) => {
        const shortGeo = geo.label.split('.').pop();
        (geo.bones || []).forEach((bone) => {
          const bName = bone.name || 'bone';
          if (importState.boneToggles[bName] === false) return;

          if (!mergedBones.has(bName)) {
            const p = bone.pivot || [0, 0, 0];
            const br = bone.rotation || [0, 0, 0];
            mergedBones.set(bName, {
              name: bName,
              parent: bone.parent || null,
              // Bedrock -> Blockbench inverte X no pivô e X/Y na rotação
              origin: [-p[0], p[1], p[2]],
              rotation: [-br[0], -br[1], br[2]],
              children: [],
            });
            boneOrder.push(bName);
          }

          const targetBone = mergedBones.get(bName);
          const bonePivotBb = targetBone.origin;

          (bone.cubes || []).forEach((cube, cIdx) => {
            const o = cube.origin || [0, 0, 0];
            const s = cube.size || [1, 1, 1];
            const inf = Number(cube.inflate) || 0;

            // Conversão Bedrock -> Blockbench: from.x = -(o.x + s.x), to.x = -o.x
            const rawFrom = [-(o[0] + s[0]), o[1], o[2]];
            const rawTo = [-o[0], o[1] + s[1], o[2] + s[2]];

            const cp = cube.pivot ? [-cube.pivot[0], cube.pivot[1], cube.pivot[2]] : bonePivotBb;
            const cr = cube.rotation ? [-cube.rotation[0], -cube.rotation[1], cube.rotation[2]] : [0, 0, 0];

            const scalePt = (pt) => [
              round2(bonePivotBb[0] + (pt[0] - bonePivotBb[0]) * scaleGlobal),
              round2(bonePivotBb[1] + (pt[1] - bonePivotBb[1]) * scaleGlobal),
              round2(bonePivotBb[2] + (pt[2] - bonePivotBb[2]) * scaleGlobal),
            ];

            const f = scalePt(rawFrom);
            const t = scalePt(rawTo);
            const normFrom = [Math.min(f[0], t[0]), Math.min(f[1], t[1]), Math.min(f[2], t[2])];
            const normTo = [
              Math.max(f[0], t[0], normFrom[0] + 0.05),
              Math.max(f[1], t[1], normFrom[1] + 0.05),
              Math.max(f[2], t[2], normFrom[2] + 0.05),
            ];
            const pivotScaled = scalePt(cp);
            const w = normTo[0] - normFrom[0];
            const h = normTo[1] - normFrom[1];
            const d = normTo[2] - normFrom[2];

            let faces;
            let uvOffset = [0, 0];
            let primaryZoneId = null;

            const isPerFace = cube.uv && !Array.isArray(cube.uv) && typeof cube.uv === 'object';

            if (uvMode === 'preserve' && isPerFace) {
              hasPerFaceUv = true;
              faces = {};
              // Ao inverter X (Bedrock -> Blockbench), east e west trocam de lado
              const faceMap = {
                north: cube.uv.north,
                south: cube.uv.south,
                east: cube.uv.west || cube.uv.east,
                west: cube.uv.east || cube.uv.west,
                up: cube.uv.up,
                down: cube.uv.down,
              };
              const fallback = cube.uv.north || Object.values(cube.uv)[0] || { uv: [0, 0], uv_size: [16, 16] };

              ['north', 'east', 'south', 'west', 'up', 'down'].forEach((dir) => {
                const fd = faceMap[dir] || fallback;
                const u0 = round2((fd.uv?.[0] ?? 0) * uvScaleX);
                const v0 = round2((fd.uv?.[1] ?? 0) * uvScaleY);
                const uw = round2((fd.uv_size?.[0] ?? 16) * uvScaleX);
                const vh = round2((fd.uv_size?.[1] ?? 16) * uvScaleY);
                faces[dir] = { uv: [u0, v0, round2(u0 + uw), round2(v0 + vh)], texture: 0 };
                const zid = registerUvZone(u0, v0, uw, vh, bName);
                if (!primaryZoneId) primaryZoneId = zid;
              });
              uvOffset = [Math.round(faces.north.uv[0]), Math.round(faces.north.uv[1])];
            } else {
              // Box UV (original ou reempacotado)
              const rawU = Array.isArray(cube.uv) ? cube.uv[0] : 0;
              const rawV = Array.isArray(cube.uv) ? cube.uv[1] : 0;
              const u = clamp(Math.round(rawU * uvScaleX), 0, Math.max(0, outTexW - 2));
              const v = clamp(Math.round(rawV * uvScaleY), 0, Math.max(0, outTexH - 2));
              uvOffset = [u, v];
              faces = computeBoxUvFaces(uvOffset, w, h, d);
              const bw = Math.max(2, 2 * (Math.floor(w) + Math.floor(d)));
              const bh = Math.max(2, Math.floor(d) + Math.floor(h));
              primaryZoneId = registerUvZone(u, v, Math.min(bw, outTexW - u), Math.min(bh, outTexH - v), bName);
            }

            const uuid = generateUUID();
            const cubeObj = {
              name: `${bName}_${shortGeo}_${cIdx + 1}`,
              box_uv: !(uvMode === 'preserve' && isPerFace),
              rescale: false,
              locked: false,
              render_order: 'default',
              allow_mirror_modeling: true,
              from: normFrom,
              to: normTo,
              autouv: 0,
              color: 1,
              inflate: round2(inf),
              origin: pivotScaled,
              rotation: [round2(cr[0]), round2(cr[1]), round2(cr[2])],
              uv_offset: uvOffset,
              faces,
              type: 'cube',
              uuid,
            };

            elements.push(cubeObj);
            targetBone.children.push(uuid);
            previewMeta.set(uuid, {
              boneRoot: bName,
              zoneId: primaryZoneId,
              material: 'gold',
            });
          });
        });
      });

      // Monta a hierarquia pai/filho do Outliner
      const groupNodes = new Map();
      boneOrder.forEach((bName, i) => {
        const b = mergedBones.get(bName);
        groupNodes.set(bName, makeGroup(b.name, b.origin, (i % 6) + 1, b.children, b.rotation));
      });

      boneOrder.forEach((bName) => {
        const b = mergedBones.get(bName);
        const gNode = groupNodes.get(bName);
        if (b.parent && groupNodes.has(b.parent)) {
          groupNodes.get(b.parent).children.push(gNode);
        } else {
          outliner.push(gNode);
        }
      });
    } else if (src.kind === 'bbmodel') {
      // Importa diretamente de um .bbmodel existente, re-escala e re-pinta a skin
      const raw = deepCloneStatic(src.rawBbmodel);
      const oldById = new Map((raw.elements || []).map((el) => [el.uuid, el]));
      hasPerFaceUv = !raw.meta?.box_uv && uvMode === 'preserve';

      const cloneNode = (node, rootBoneName) => {
        if (typeof node === 'string') {
          const orig = oldById.get(node);
          if (!orig) return null;
          const bRoot = rootBoneName || 'body';
          if (importState.boneToggles[bRoot] === false) return null;

          const f = orig.from || [0, 0, 0];
          const t = orig.to || [1, 1, 1];
          const pivot = orig.origin || [0, 16, 0];
          const scalePt = (pt) => [
            round2(pivot[0] + (pt[0] - pivot[0]) * scaleGlobal),
            round2(pivot[1] + (pt[1] - pivot[1]) * scaleGlobal),
            round2(pivot[2] + (pt[2] - pivot[2]) * scaleGlobal),
          ];
          const sf = scalePt(f);
          const st = scalePt(t);
          const normFrom = [Math.min(sf[0], st[0]), Math.min(sf[1], st[1]), Math.min(sf[2], st[2])];
          const normTo = [
            Math.max(sf[0], st[0], normFrom[0] + 0.05),
            Math.max(sf[1], st[1], normFrom[1] + 0.05),
            Math.max(sf[2], st[2], normFrom[2] + 0.05),
          ];

          const newUuid = generateUUID();
          const faces = {};
          let primaryZoneId = null;

          ['north', 'east', 'south', 'west', 'up', 'down'].forEach((dir) => {
            const fd = orig.faces?.[dir] || { uv: [0, 0, 16, 16] };
            const u0 = round2((fd.uv?.[0] ?? 0) * uvScaleX);
            const v0 = round2((fd.uv?.[1] ?? 0) * uvScaleY);
            const u1 = round2((fd.uv?.[2] ?? 16) * uvScaleX);
            const v1 = round2((fd.uv?.[3] ?? 16) * uvScaleY);
            faces[dir] = { uv: [u0, v0, u1, v1], texture: 0 };
            const zid = registerUvZone(u0, v0, u1 - u0, v1 - v0, bRoot);
            if (!primaryZoneId) primaryZoneId = zid;
          });

          const uvOff = [
            Math.round((orig.uv_offset?.[0] ?? 0) * uvScaleX),
            Math.round((orig.uv_offset?.[1] ?? 0) * uvScaleY),
          ];

          elements.push({
            ...orig,
            from: normFrom,
            to: normTo,
            uv_offset: uvOff,
            faces,
            uuid: newUuid,
            type: 'cube',
          });
          previewMeta.set(newUuid, { boneRoot: bRoot, zoneId: primaryZoneId, material: 'gold' });
          return newUuid;
        }

        if (node && typeof node === 'object') {
          const bName = rootBoneName || node.name;
          if (!rootBoneName && importState.boneToggles[bName] === false) return null;
          const kids = (node.children || []).map((ch) => cloneNode(ch, bName)).filter(Boolean);
          return makeGroup(node.name, node.origin || [0, 0, 0], node.color ?? 1, kids, node.rotation || [0, 0, 0]);
        }
        return null;
      };

      (raw.outliner || []).forEach((root) => {
        const res = cloneNode(root, null);
        if (res) outliner.push(res);
      });
    }

    // Classifica cada zona UV detectada e gera a skin PNG exatamente nas coordenadas do .json
    const zones = [...zoneMap.values()].map((z) => ({
      ...z,
      autoRole: autoClassifyUvZone(z, outTexW, outTexH),
    }));

    const texture = generateImportedSkinCanvas(
      zones,
      outTexW,
      outTexH,
      config.palette,
      config.skinStyle,
      importState.zoneRoleOverrides
    );

    const cleanFilename = normalizeFilename(config.filename);
    const modelBaseName = cleanFilename.replace(/\.bbmodel$/i, '');
    const textureName = `${slugify(modelBaseName)}.png`;

    const bbmodel = {
      meta: {
        format_version: '4.10',
        model_format: 'bedrock',
        box_uv: uvMode === 'repack_box' ? true : !hasPerFaceUv,
      },
      name: modelBaseName,
      model_identifier: (config.modelIdentifier || src.identifier || `geometry.armor.${slugify(modelBaseName)}`).trim(),
      visible_box: [4, 4, 0],
      variable_placeholders: '',
      variable_placeholder_buttons: [],
      timeline_setups: [],
      unhandled_root_fields: {},
      resolution: { width: outTexW, height: outTexH },
      elements,
      outliner,
      textures: [
        {
          path: '',
          name: textureName,
          folder: 'textures/models/armor',
          namespace: 'saintcraft',
          id: '0',
          group: '',
          width: outTexW,
          height: outTexH,
          uv_width: outTexW,
          uv_height: outTexH,
          particle: false,
          use_as_default: true,
          layers_enabled: false,
          sync_to_project: '',
          render_mode: 'default',
          render_sides: 'auto',
          frame_time: 1,
          frame_order_type: 'loop',
          frame_order: '',
          frame_interpolate: false,
          visible: true,
          internal: true,
          saved: true,
          uuid: generateUUID(),
          relative_path: '',
          source: texture.dataUrl,
        },
      ],
      animations: [],
    };

    const groupElementMap = indexOutlinerGroups(outliner);
    return { bbmodel, texture, previewMeta, groupElementMap, zones, isImported: true };
  }

  /** Indexa todos os UUIDs de cubos descendentes de cada grupo do Outliner. */
  function indexOutlinerGroups(outliner) {
    const map = new Map();
    const collect = (node) => {
      const ids = new Set();
      (node.children || []).forEach((ch) => {
        if (typeof ch === 'string') ids.add(ch);
        else if (ch && typeof ch === 'object') {
          collect(ch).forEach((id) => ids.add(id));
        }
      });
      map.set(node.uuid, ids);
      return ids;
    };
    (outliner || []).forEach((root) => {
      if (root && typeof root === 'object') collect(root);
    });
    return map;
  }

  /* ==========================================================================
     6. CONSTRUTOR PROCEDURAL DE PRESETS (ÁRIES DIVINA / OURO / TEMPLATE)
     ========================================================================== */

  function pickPresetUvOffset(materialKey, w, h, d, resolution) {
    const scale = resolution / 64;
    const zone = PRESET_ZONES_64.find((z) => z.key === materialKey) || PRESET_ZONES_64[0];
    const zx = Math.round(zone.x * scale);
    const zy = Math.round(zone.y * scale);
    const zw = Math.round(zone.w * scale);
    const zh = Math.round(zone.h * scale);

    const iw = Math.max(1, Math.floor(w));
    const ih = Math.max(1, Math.floor(h));
    const id = Math.max(1, Math.floor(d));
    const uvBoxW = 2 * (iw + id);
    const uvBoxH = id + ih;

    const maxU = Math.max(0, resolution - uvBoxW);
    const maxV = Math.max(0, resolution - uvBoxH);
    const u = clamp(zx + (uvBoxW < zw ? Math.floor((zw - uvBoxW) * 0.2) : 0), 0, maxU);
    const v = clamp(zy + (uvBoxH < zh ? Math.floor((zh - uvBoxH) * 0.2) : 0), 0, maxV);
    return [u, v];
  }

  function buildArmorBbmodelFromPreset(config) {
    const resolution = Number(config.resolution) || 64;
    const texture = generatePresetTextureAtlas(config);
    const elements = [];
    const outliner = [];
    const previewMeta = new Map();

    const sGlobal = Number(config.scales.global) || 1;
    const sHelmHorns = Number(config.scales.helmHorns) || 1;
    const sChest = Number(config.scales.chestDepth) || 1;
    const sPauldrons = Number(config.scales.pauldrons) || 1;
    const sPauldronHorns = Number(config.scales.pauldronHorns);
    const sBack = Number(config.scales.back) || 1;
    const sLimbs = Number(config.scales.limbs) || 1;

    const MATERIAL_BB_COLOR = {
      gold: 1,
      shade: 2,
      secondary: 4,
      undersuit: 6,
      backPrimary: 0,
      backAccent: 1,
    };

    function addCube({
      name, from, to, origin, rotation = [0, 0, 0],
      material = 'gold', inflate = 0, anchorPivot = [0, 16, 0],
      boneRoot = 'body', groupId = '',
    }) {
      const scalePt = (pt) => [
        round2(anchorPivot[0] + (pt[0] - anchorPivot[0]) * sGlobal),
        round2(anchorPivot[1] + (pt[1] - anchorPivot[1]) * sGlobal),
        round2(anchorPivot[2] + (pt[2] - anchorPivot[2]) * sGlobal),
      ];

      const f = scalePt(from);
      const t = scalePt(to);
      const normFrom = [Math.min(f[0], t[0]), Math.min(f[1], t[1]), Math.min(f[2], t[2])];
      const normTo = [
        Math.max(f[0], t[0], normFrom[0] + 0.1),
        Math.max(f[1], t[1], normFrom[1] + 0.1),
        Math.max(f[2], t[2], normFrom[2] + 0.1),
      ];
      const pivot = origin
        ? scalePt(origin)
        : [round2((normFrom[0] + normTo[0]) / 2), round2((normFrom[1] + normTo[1]) / 2), round2((normFrom[2] + normTo[2]) / 2)];

      const w = round2(normTo[0] - normFrom[0]);
      const h = round2(normTo[1] - normFrom[1]);
      const d = round2(normTo[2] - normFrom[2]);
      const uvOffset = pickPresetUvOffset(material, w, h, d, resolution);
      const uuid = generateUUID();

      elements.push({
        name,
        box_uv: true,
        rescale: false,
        locked: false,
        render_order: 'default',
        allow_mirror_modeling: true,
        from: normFrom,
        to: normTo,
        autouv: 0,
        color: MATERIAL_BB_COLOR[material] ?? 1,
        inflate: round2(inflate),
        origin: pivot,
        rotation: [round2(rotation[0]), round2(rotation[1]), round2(rotation[2])],
        uv_offset: uvOffset,
        faces: computeBoxUvFaces(uvOffset, w, h, d),
        type: 'cube',
        uuid,
      });

      previewMeta.set(uuid, { material, boneRoot, groupId });
      return uuid;
    }

    function createGroup(name, origin, colorIndex, children = []) {
      return {
        name,
        origin: [round2(origin[0]), round2(origin[1]), round2(origin[2])],
        rotation: [0, 0, 0],
        color: colorIndex,
        uuid: generateUUID(),
        export: true,
        mirror_uv: false,
        isOpen: true,
        locked: false,
        visibility: true,
        autouv: 0,
        children,
      };
    }

    // OSSO 1: HEAD
    if (config.bones.head) {
      const pHead = BEDROCK_BONE_PIVOTS.head;
      const headChildren = [
        addCube({ name: 'helm_brow_front', from: [-4.5, 29.8, -4.7], to: [4.5, 31.8, -3.7], origin: pHead, material: 'gold', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' }),
        addCube({ name: 'helm_crown_cap', from: [-4.4, 31.4, -4.3], to: [4.4, 32.6, 4.4], origin: pHead, material: 'gold', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' }),
        addCube({ name: 'helm_back_guard', from: [-4.4, 26.8, 3.6], to: [4.4, 31.6, 4.6], origin: pHead, material: 'shade', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' }),
        addCube({ name: 'helm_forehead_crest', from: [-1.1, 30.2, -5.2], to: [1.1, 33.4, -4.2], origin: [0, 31.2, -4.6], rotation: [-10, 0, 0], material: 'gold', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' }),
        addCube({ name: 'helm_forehead_gem', from: [-0.6, 30.6, -5.45], to: [0.6, 31.8, -4.7], origin: [0, 31.2, -5.0], material: 'secondary', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' }),
        addCube({ name: 'helm_cheek_left', from: [-4.7, 26.2, -4.4], to: [-3.8, 30.6, 3.8], origin: pHead, material: 'gold', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' }),
        addCube({ name: 'helm_cheek_right', from: [3.8, 26.2, -4.4], to: [4.7, 30.6, 3.8], origin: pHead, material: 'gold', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' }),
      ];

      if (config.hornStyle !== 'minimal_crest') {
        headChildren.push(
          addCube({ name: 'helm_dorsal_ridge', from: [-0.7, 32.4, -3.5], to: [0.7, 33.5, 4.2], origin: [0, 32.8, 0], material: 'shade', anchorPivot: pHead, boneRoot: 'head', groupId: 'head' })
        );
      }

      const buildHelmHornSubgroup = (sideSign, sideName) => {
        const hornGroupName = `helm_horn_${sideName}`;
        const pivot = [sideSign * 4.4, 29.8, -1.2];
        const hs = sHelmHorns;
        let defs;

        if (config.hornStyle === 'aries_spiral') {
          defs = [
            { name: 'base', x: 4.3, y: 29.6, z: -1.6, sx: 1.9 * hs, sy: 1.9 * hs, sz: 1.9 * hs, rot: [-14, sideSign * -18, sideSign * 18], mat: 'gold' },
            { name: 'arch1', x: 5.2 + 0.9 * hs, y: 30.2 + 0.9 * hs, z: -0.2 + 0.5 * hs, sx: 1.7 * hs, sy: 1.7 * hs, sz: 2.3 * hs, rot: [-26, sideSign * -22, sideSign * 34], mat: 'shade' },
            { name: 'arch2', x: 5.9 + 1.5 * hs, y: 29.5 + 1.2 * hs, z: 1.6 + 1.1 * hs, sx: 1.5 * hs, sy: 1.6 * hs, sz: 2.4 * hs, rot: [-58, sideSign * -12, sideSign * 20], mat: 'gold' },
            { name: 'curve', x: 6.1 + 1.6 * hs, y: 27.6 + 0.4 * hs, z: 2.2 + 1.2 * hs, sx: 1.3 * hs, sy: 2.1 * hs, sz: 1.4 * hs, rot: [22, sideSign * 14, sideSign * -12], mat: 'shade' },
            { name: 'tip', x: 5.6 + 1.3 * hs, y: 26.3 - 0.1 * hs, z: 0.7 + 0.5 * hs, sx: 1.0 * hs, sy: 1.1 * hs, sz: 2.1 * hs, rot: [16, sideSign * 26, sideSign * -18], mat: 'gold' },
          ];
        } else if (config.hornStyle === 'royal_swept') {
          defs = [
            { name: 'root', x: 4.3, y: 30.2, z: -2.0, sx: 1.5 * hs, sy: 1.6 * hs, sz: 1.7 * hs, rot: [20, sideSign * -16, sideSign * 24], mat: 'gold' },
            { name: 'mid', x: 5.0 + 0.8 * hs, y: 31.8 + 1.2 * hs, z: -0.6, sx: 1.3 * hs, sy: 2.4 * hs, sz: 1.4 * hs, rot: [36, sideSign * -12, sideSign * 28], mat: 'shade' },
            { name: 'tip', x: 5.6 + 1.4 * hs, y: 33.4 + 2.3 * hs, z: 1.0, sx: 0.9 * hs, sy: 2.3 * hs, sz: 1.0 * hs, rot: [48, sideSign * -8, sideSign * 22], mat: 'gold' },
          ];
        } else {
          defs = [
            { name: 'fin_base', x: 4.4, y: 30.2, z: -2.2, sx: 1.1 * hs, sy: 1.4 * hs, sz: 2.2 * hs, rot: [12, sideSign * -14, sideSign * 16], mat: 'gold' },
            { name: 'fin_tip', x: 4.9 + 0.5 * hs, y: 31.2 + 0.7 * hs, z: -0.4, sx: 0.8 * hs, sy: 1.1 * hs, sz: 2.4 * hs, rot: [22, sideSign * -10, sideSign * 18], mat: 'secondary' },
          ];
        }

        const segs = defs.map((seg) => {
          const cx = sideSign * seg.x;
          return addCube({
            name: `horn_${sideName}_${seg.name}`,
            from: [cx - seg.sx / 2, seg.y - seg.sy / 2, seg.z - seg.sz / 2],
            to: [cx + seg.sx / 2, seg.y + seg.sy / 2, seg.z + seg.sz / 2],
            origin: [cx, seg.y, seg.z],
            rotation: seg.rot,
            material: seg.mat,
            anchorPivot: pHead,
            boneRoot: 'head',
            groupId: hornGroupName,
          });
        });

        return createGroup(hornGroupName, pivot, 2, segs);
      };

      headChildren.push(buildHelmHornSubgroup(-1, 'left'), buildHelmHornSubgroup(1, 'right'));
      outliner.push(createGroup('head', pHead, 1, headChildren));
    }

    // OSSO 2: BODY
    if (config.bones.body) {
      const pBody = BEDROCK_BONE_PIVOTS.body;
      const bodyChildren = [];
      const cd = sChest;

      const chestCubes = [
        addCube({ name: 'chest_core_cuirass', from: [-4.4, 15.2, -2.5 * cd], to: [4.4, 23.8, 2.5 * cd], origin: pBody, material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
        addCube({ name: 'chest_pectoral_left', from: [-4.0, 18.4, -3.25 * cd], to: [-0.3, 22.9, -2.0 * cd], origin: [-2.1, 20.6, -2.6 * cd], rotation: [-6, 7, 0], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
        addCube({ name: 'chest_pectoral_right', from: [0.3, 18.4, -3.25 * cd], to: [4.0, 22.9, -2.0 * cd], origin: [2.1, 20.6, -2.6 * cd], rotation: [-6, -7, 0], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
        addCube({ name: 'chest_sternum_frame', from: [-1.2, 18.0, -3.45 * cd], to: [1.2, 22.2, -2.4 * cd], origin: [0, 20.1, -2.9 * cd], material: 'shade', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
        addCube({ name: 'chest_sternum_gem', from: [-0.7, 19.3, -3.7 * cd], to: [0.7, 21.1, -2.9 * cd], origin: [0, 20.2, -3.3 * cd], material: 'secondary', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
        addCube({ name: 'chest_gorget_front', from: [-3.6, 23.0, -3.0 * cd], to: [3.6, 24.5, -1.7 * cd], origin: [0, 23.6, -2.4 * cd], rotation: [12, 0, 0], material: 'shade', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
        addCube({ name: 'chest_gorget_back', from: [-3.8, 23.0, 1.7 * cd], to: [3.8, 24.8, 2.9 * cd], origin: [0, 23.8, 2.3 * cd], rotation: [-10, 0, 0], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
        addCube({ name: 'chest_back_plate', from: [-3.5, 16.4, 2.1 * cd], to: [3.5, 23.0, 3.0 * cd], origin: [0, 19.7, 2.5 * cd], material: 'shade', anchorPivot: pBody, boneRoot: 'body', groupId: 'chest_layered' }),
      ];
      bodyChildren.push(createGroup('chest_layered', [0, 20, 0], 1, chestCubes));

      const waistCubes = [
        addCube({ name: 'abdomen_undersuit', from: [-4.15, 12.2, -2.25 * cd], to: [4.15, 15.5, 2.25 * cd], origin: [0, 13.8, 0], material: 'undersuit', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_belt' }),
        addCube({ name: 'abdomen_plate_front', from: [-3.3, 13.6, -2.75 * cd], to: [3.3, 16.0, -1.8 * cd], origin: [0, 14.8, -2.2 * cd], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_belt' }),
        addCube({ name: 'waist_belt_band', from: [-4.55, 11.8, -2.7 * cd], to: [4.55, 13.8, 2.7 * cd], origin: [0, 12.8, 0], material: 'shade', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_belt' }),
        addCube({ name: 'waist_belt_buckle', from: [-1.5, 11.5, -3.15 * cd], to: [1.5, 14.1, -2.2 * cd], origin: [0, 12.8, -2.7 * cd], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_belt' }),
        addCube({ name: 'waist_buckle_gem', from: [-0.65, 12.2, -3.35 * cd], to: [0.65, 13.4, -2.7 * cd], origin: [0, 12.8, -3.0 * cd], material: 'secondary', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_belt' }),
      ];
      bodyChildren.push(createGroup('waist_belt', [0, 13, 0], 2, waistCubes));

      const tassetCubes = [
        addCube({ name: 'tasset_front_center', from: [-1.45, 7.8, -3.0 * cd], to: [1.45, 12.0, -2.2 * cd], origin: [0, 12.0, -2.6 * cd], rotation: [-9, 0, 0], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_tassets' }),
        addCube({ name: 'tasset_front_trim', from: [-0.8, 7.2, -3.2 * cd], to: [0.8, 10.6, -2.5 * cd], origin: [0, 12.0, -2.6 * cd], rotation: [-9, 0, 0], material: 'shade', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_tassets' }),
        addCube({ name: 'tasset_flap_left', from: [-4.95, 8.2, -2.5 * cd], to: [-3.95, 12.2, 2.5 * cd], origin: [-4.4, 12.2, 0], rotation: [0, 0, 14], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_tassets' }),
        addCube({ name: 'tasset_flap_right', from: [3.95, 8.2, -2.5 * cd], to: [4.95, 12.2, 2.5 * cd], origin: [4.4, 12.2, 0], rotation: [0, 0, -14], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_tassets' }),
        addCube({ name: 'tasset_back_plate', from: [-3.8, 8.6, 2.15 * cd], to: [3.8, 12.1, 2.95 * cd], origin: [0, 12.1, 2.5 * cd], rotation: [10, 0, 0], material: 'shade', anchorPivot: pBody, boneRoot: 'body', groupId: 'waist_tassets' }),
      ];
      bodyChildren.push(createGroup('waist_tassets', [0, 12, 0], 1, tassetCubes));

      if (config.backMode === 'wings' || config.backMode === 'both') {
        const ws = sBack;
        const zBase = 3.0 * cd;
        const buildWingSide = (sideSign, sideName) => {
          const wGroup = `back_wing_${sideName}`;
          const blades = [
            { name: `wing_${sideName}_mount`, x: 2.1, y: 20.6, z: zBase + 0.55, sx: 2.8, sy: 4.4, sz: 1.2, rot: [8, sideSign * -14, sideSign * -10], mat: 'gold' },
            { name: `wing_${sideName}_blade_top`, x: 2.4 + 5.6 * ws, y: 22.8 + 2.5 * ws, z: zBase + 1.55 * ws, sx: 12.6 * ws, sy: 4.2 * ws, sz: 0.72, rot: [8, sideSign * -18, sideSign * -22], mat: 'backPrimary' },
            { name: `wing_${sideName}_rib_top`, x: 2.2 + 5.2 * ws, y: 24.1 + 3.0 * ws, z: zBase + 1.35 * ws, sx: 12.0 * ws, sy: 1.15 * ws, sz: 0.92, rot: [8, sideSign * -18, sideSign * -22], mat: 'backAccent' },
            { name: `wing_${sideName}_blade_mid`, x: 2.2 + 4.7 * ws, y: 19.6 + 0.9 * ws, z: zBase + 1.85 * ws, sx: 10.8 * ws, sy: 4.1 * ws, sz: 0.68, rot: [11, sideSign * -20, sideSign * -10], mat: 'backPrimary' },
            { name: `wing_${sideName}_blade_low`, x: 2.0 + 3.3 * ws, y: 16.4 - 0.3 * ws, z: zBase + 2.05 * ws, sx: 8.2 * ws, sy: 3.8 * ws, sz: 0.62, rot: [13, sideSign * -18, sideSign * 8], mat: 'backAccent' },
            { name: `wing_${sideName}_plume_tail`, x: 1.9 + 2.0 * ws, y: 12.5 - 1.2 * ws, z: zBase + 2.2 * ws, sx: 5.0 * ws, sy: 6.2 * ws, sz: 0.56, rot: [15, sideSign * -15, sideSign * 20], mat: 'backPrimary' },
          ];
          const cubes = blades.map((b) => {
            const cx = sideSign * b.x;
            return addCube({
              name: b.name,
              from: [cx - b.sx / 2, b.y - b.sy / 2, b.z - b.sz / 2],
              to: [cx + b.sx / 2, b.y + b.sy / 2, b.z + b.sz / 2],
              origin: [cx, b.y, b.z],
              rotation: b.rot,
              material: b.mat,
              anchorPivot: pBody,
              boneRoot: 'body',
              groupId: wGroup,
            });
          });
          return createGroup(wGroup, [sideSign * 1.6, 21.5, 2.9 * cd], 4, cubes);
        };
        bodyChildren.push(createGroup('back_wings', [0, 21.5, 2.8 * cd], 4, [buildWingSide(-1, 'left'), buildWingSide(1, 'right')]));
      }

      if (config.backMode === 'cape' || config.backMode === 'both') {
        const cs = sBack;
        const zOff = config.backMode === 'both' ? 1.0 : 0.0;
        const capeCubes = [
          addCube({ name: 'cape_clasp_left', from: [-4.4, 22.6, 2.2 * cd + zOff], to: [-2.6, 24.0, 3.2 * cd + zOff], origin: [-3.5, 23.3, 2.7 * cd + zOff], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'back_cape' }),
          addCube({ name: 'cape_clasp_right', from: [2.6, 22.6, 2.2 * cd + zOff], to: [4.4, 24.0, 3.2 * cd + zOff], origin: [3.5, 23.3, 2.7 * cd + zOff], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'back_cape' }),
          addCube({ name: 'cape_upper_drape', from: [-4.6 * Math.min(1.15, cs), 16.5, 3.15 * cd + zOff], to: [4.6 * Math.min(1.15, cs), 23.4, 3.8 * cd + zOff], origin: [0, 23.2, 3.45 * cd + zOff], rotation: [8, 0, 0], material: 'backPrimary', anchorPivot: pBody, boneRoot: 'body', groupId: 'back_cape' }),
          addCube({ name: 'cape_mid_drape', from: [-5.1 * Math.min(1.2, cs), 10.0 - 1.5 * (cs - 1), 4.0 * cd + zOff], to: [5.1 * Math.min(1.2, cs), 17.0, 4.65 * cd + zOff], origin: [0, 17.0, 4.3 * cd + zOff], rotation: [12, 0, 0], material: 'backPrimary', anchorPivot: pBody, boneRoot: 'body', groupId: 'back_cape' }),
          addCube({ name: 'cape_lower_drape', from: [-5.6 * Math.min(1.25, cs), Math.max(1.2, 4.0 - 3.0 * (cs - 1)), 5.3 * cd + zOff], to: [5.6 * Math.min(1.25, cs), 10.6, 5.95 * cd + zOff], origin: [0, 10.6, 5.6 * cd + zOff], rotation: [16, 0, 0], material: 'backAccent', anchorPivot: pBody, boneRoot: 'body', groupId: 'back_cape' }),
          addCube({ name: 'cape_hem_border', from: [-5.7 * Math.min(1.25, cs), Math.max(0.6, 3.0 - 3.0 * (cs - 1)), 6.2 * cd + zOff], to: [5.7 * Math.min(1.25, cs), Math.max(1.7, 4.2 - 3.0 * (cs - 1)), 6.85 * cd + zOff], origin: [0, 10.6, 5.6 * cd + zOff], rotation: [16, 0, 0], material: 'gold', anchorPivot: pBody, boneRoot: 'body', groupId: 'back_cape' }),
        ];
        bodyChildren.push(createGroup('back_cape', [0, 23.2, 3.15 * cd], 0, capeCubes));
      }

      outliner.push(createGroup('body', pBody, 1, bodyChildren));
    }

    // OSSOS 3 & 4: ARMS
    const buildArmBone = (sideName, sideSign) => {
      const boneName = sideName === 'left' ? 'leftArm' : 'rightArm';
      if (!config.bones[boneName]) return;
      const pArm = BEDROCK_BONE_PIVOTS[boneName];
      const armCenterX = sideSign * 6.0;
      const ps = sPauldrons;
      const phs = sPauldronHorns;
      const ls = sLimbs;

      const pauldronId = `${sideName}_pauldron`;
      const pWidth = 5.2 * ps;
      const pDepth = 5.2 * ps;
      const pOuterX = armCenterX + sideSign * (0.75 * ps);
      const pauldronCubes = [
        addCube({ name: `${sideName}_pauldron_base`, from: [pOuterX - pWidth / 2, 20.6, -pDepth / 2], to: [pOuterX + pWidth / 2, 24.0 + 0.4 * ps, pDepth / 2], origin: [armCenterX, 22.8, 0], rotation: [0, 0, sideSign * -8], material: 'gold', anchorPivot: pArm, boneRoot: boneName, groupId: pauldronId }),
      ];

      if (config.pauldronStyle !== 'sleek_plate') {
        pauldronCubes.push(
          addCube({ name: `${sideName}_pauldron_upper_shell`, from: [pOuterX - pWidth * 0.52, 22.4, -pDepth * 0.52], to: [pOuterX + pWidth * 0.52, 24.6 + 0.6 * ps, pDepth * 0.52], origin: [pOuterX, 23.4, 0], rotation: [0, 0, sideSign * -14], material: 'gold', anchorPivot: pArm, boneRoot: boneName, groupId: pauldronId }),
          addCube({ name: `${sideName}_pauldron_lower_tier`, from: [pOuterX - pWidth * 0.48, 19.0, -pDepth * 0.48], to: [pOuterX + pWidth * 0.48, 21.1, pDepth * 0.48], origin: [pOuterX, 20.2, 0], rotation: [0, 0, sideSign * -10], material: 'shade', anchorPivot: pArm, boneRoot: boneName, groupId: pauldronId })
        );
      }

      pauldronCubes.push(
        addCube({ name: `${sideName}_pauldron_ridge`, from: [pOuterX - 0.75, 24.1 + 0.5 * ps, -pDepth * 0.42], to: [pOuterX + 0.75, 25.1 + 0.75 * ps, pDepth * 0.42], origin: [pOuterX, 24.4, 0], rotation: [0, 0, sideSign * -12], material: config.pauldronStyle === 'divine_layered' ? 'secondary' : 'shade', anchorPivot: pArm, boneRoot: boneName, groupId: pauldronId })
      );

      const armChildren = [createGroup(pauldronId, [sideSign * 5.8, 23.0, 0], 1, pauldronCubes)];

      if (phs > 0.01) {
        const hornId = `${sideName}_pauldron_horn`;
        const segDefs = config.pauldronStyle === 'divine_layered'
          ? [
              { name: 'root', dx: 2.8 * ps, dy: 23.8 + 0.3 * ps, dz: -0.2, sx: 1.9 * phs, sy: 1.9 * phs, sz: 2.0 * phs, rot: [8, 0, sideSign * -28], mat: 'gold' },
              { name: 'mid1', dx: 3.0 * ps + 1.4 * phs, dy: 24.8 + 1.2 * phs, dz: 0.35, sx: 1.6 * phs, sy: 2.2 * phs, sz: 1.7 * phs, rot: [18, sideSign * -10, sideSign * -36], mat: 'shade' },
              { name: 'mid2', dx: 3.1 * ps + 2.3 * phs, dy: 26.3 + 2.2 * phs, dz: 0.8, sx: 1.25 * phs, sy: 2.3 * phs, sz: 1.35 * phs, rot: [28, sideSign * -16, sideSign * -18], mat: 'gold' },
              { name: 'tip', dx: 2.8 * ps + 2.0 * phs, dy: 27.8 + 3.0 * phs, dz: -0.1, sx: 0.9 * phs, sy: 1.9 * phs, sz: 0.95 * phs, rot: [-18, sideSign * -12, sideSign * 14], mat: 'shade' },
            ]
          : [
              { name: 'base', dx: 2.6 * ps, dy: 23.4 + 0.25 * ps, dz: 0.0, sx: 1.6 * phs, sy: 1.7 * phs, sz: 1.7 * phs, rot: [0, 0, sideSign * -24], mat: 'shade' },
              { name: 'mid', dx: 2.7 * ps + 1.2 * phs, dy: 24.6 + 1.1 * phs, dz: 0.25, sx: 1.25 * phs, sy: 2.0 * phs, sz: 1.25 * phs, rot: [12, sideSign * -8, sideSign * -32], mat: 'gold' },
              { name: 'tip', dx: 2.6 * ps + 1.9 * phs, dy: 26.0 + 2.0 * phs, dz: 0.35, sx: 0.85 * phs, sy: 1.8 * phs, sz: 0.85 * phs, rot: [16, sideSign * -10, sideSign * -14], mat: 'gold' },
            ];
        const hornCubes = segDefs.map((seg) => {
          const cx = armCenterX + sideSign * seg.dx;
          return addCube({
            name: `${sideName}_shoulder_horn_${seg.name}`,
            from: [cx - seg.sx / 2, seg.dy - seg.sy / 2, seg.dz - seg.sz / 2],
            to: [cx + seg.sx / 2, seg.dy + seg.sy / 2, seg.dz + seg.sz / 2],
            origin: [cx, seg.dy, seg.dz],
            rotation: seg.rot,
            material: seg.mat,
            anchorPivot: pArm,
            boneRoot: boneName,
            groupId: hornId,
          });
        });
        armChildren.push(createGroup(hornId, [armCenterX + sideSign * (2.8 * ps), 23.8 + 0.4 * ps, -0.2], 2, hornCubes));
      }

      const gauntletId = `${sideName}_gauntlet`;
      const halfLimb = 2.3 * ls;
      const elbowFinCenterX = armCenterX + sideSign * (halfLimb + 0.28);
      const gauntletCubes = [
        addCube({ name: `${sideName}_arm_undersuit`, from: [armCenterX - 2.1, 16.5, -2.1], to: [armCenterX + 2.1, 20.8, 2.1], origin: pArm, material: 'undersuit', anchorPivot: pArm, boneRoot: boneName, groupId: gauntletId }),
        addCube({ name: `${sideName}_arm_bicep_ring`, from: [armCenterX - halfLimb, 17.6, -halfLimb], to: [armCenterX + halfLimb, 19.3, halfLimb], origin: [armCenterX, 18.4, 0], material: 'shade', anchorPivot: pArm, boneRoot: boneName, groupId: gauntletId }),
        addCube({ name: `${sideName}_gauntlet_forearm`, from: [armCenterX - (halfLimb + 0.15), 12.6, -(halfLimb + 0.15)], to: [armCenterX + (halfLimb + 0.15), 17.5, halfLimb + 0.15], origin: [armCenterX, 15.0, 0], material: 'gold', anchorPivot: pArm, boneRoot: boneName, groupId: gauntletId }),
        addCube({ name: `${sideName}_gauntlet_elbow_fin`, from: [elbowFinCenterX - 0.45, 15.4, -1.2], to: [elbowFinCenterX + 0.45, 18.2, 1.2], origin: [elbowFinCenterX, 16.6, 0], rotation: [0, 0, sideSign * -14], material: 'shade', anchorPivot: pArm, boneRoot: boneName, groupId: gauntletId }),
        addCube({ name: `${sideName}_gauntlet_hand`, from: [armCenterX - (halfLimb + 0.1), 11.4, -(halfLimb + 0.1)], to: [armCenterX + (halfLimb + 0.1), 13.0, halfLimb + 0.1], origin: [armCenterX, 12.2, 0], material: 'shade', anchorPivot: pArm, boneRoot: boneName, groupId: gauntletId }),
      ];
      armChildren.push(createGroup(gauntletId, [armCenterX, 15.5, 0], 1, gauntletCubes));
      outliner.push(createGroup(boneName, pArm, 3, armChildren));
    };

    buildArmBone('left', -1);
    buildArmBone('right', 1);

    // OSSOS 5 & 6: LEGS
    const buildLegBone = (sideName, sideSign) => {
      const boneName = sideName === 'left' ? 'leftLeg' : 'rightLeg';
      if (!config.bones[boneName]) return;
      const pLeg = BEDROCK_BONE_PIVOTS[boneName];
      const ls = sLimbs;
      const hz = 2.2 * ls;
      const legSpanX = (outerPad) => {
        const inner = sideSign * 0.14;
        const outer = sideSign * (4.05 + outerPad * ls);
        return [Math.min(inner, outer), Math.max(inner, outer)];
      };
      const [tx0, tx1] = legSpanX(0.32);
      const [gx0, gx1] = legSpanX(0.45);
      const [bx0, bx1] = legSpanX(0.55);
      const legCenterX = (tx0 + tx1) / 2;
      const thighTrimCenterX = sideSign * (4.05 + 0.42 * ls);

      const legChildren = [
        createGroup(`${sideName}_thigh`, [legCenterX, 9.8, 0], 1, [
          addCube({ name: `${sideName}_thigh_plate`, from: [tx0, 7.2, -hz], to: [tx1, 12.0, hz], origin: pLeg, material: 'gold', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_thigh` }),
          addCube({ name: `${sideName}_thigh_trim`, from: [thighTrimCenterX - 0.35, 7.6, -1.4], to: [thighTrimCenterX + 0.35, 11.4, 1.4], origin: [thighTrimCenterX, 9.5, 0], material: 'shade', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_thigh` }),
        ]),
        createGroup(`${sideName}_knee`, [legCenterX, 7.0, -hz], 2, [
          addCube({ name: `${sideName}_knee_guard`, from: [legCenterX - 1.45, 5.8, -(hz + 0.72)], to: [legCenterX + 1.45, 8.2, -(hz - 0.35)], origin: [legCenterX, 7.0, -hz], rotation: [-10, 0, 0], material: 'gold', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_knee` }),
          addCube({ name: `${sideName}_knee_crest`, from: [legCenterX - 0.6, 6.4, -(hz + 1.0)], to: [legCenterX + 0.6, 8.8, -(hz + 0.18)], origin: [legCenterX, 7.4, -(hz + 0.48)], rotation: [-16, 0, 0], material: 'secondary', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_knee` }),
        ]),
        createGroup(`${sideName}_greave`, [legCenterX, 4.5, 0], 1, [
          addCube({ name: `${sideName}_greave_main`, from: [gx0, 2.4, -(hz + 0.12)], to: [gx1, 6.6, hz + 0.12], origin: [legCenterX, 4.5, 0], material: 'gold', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_greave` }),
          addCube({ name: `${sideName}_greave_shin_ridge`, from: [legCenterX - 0.7, 2.7, -(hz + 0.55)], to: [legCenterX + 0.7, 6.2, -(hz - 0.18)], origin: [legCenterX, 4.4, -hz], material: 'shade', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_greave` }),
        ]),
        createGroup(`${sideName}_boot`, [legCenterX, 1.2, 0], 2, [
          addCube({ name: `${sideName}_boot_ankle`, from: [bx0, 0.8, -(hz + 0.2)], to: [bx1, 2.7, hz + 0.25], origin: [legCenterX, 1.8, 0], material: 'shade', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_boot` }),
          addCube({ name: `${sideName}_boot_sole`, from: [bx0, 0.0, -(hz + 1.05)], to: [bx1, 1.35, hz + 0.42], origin: [legCenterX, 0.7, 0], material: 'gold', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_boot` }),
          addCube({ name: `${sideName}_boot_toe_cap`, from: [legCenterX - 1.65, 0.35, -(hz + 1.42)], to: [legCenterX + 1.65, 1.85, -(hz - 0.1)], origin: [legCenterX, 1.1, -(hz + 0.78)], rotation: [12, 0, 0], material: 'shade', anchorPivot: pLeg, boneRoot: boneName, groupId: `${sideName}_boot` }),
        ]),
      ];

      outliner.push(createGroup(boneName, pLeg, 5, legChildren));
    };

    buildLegBone('left', -1);
    buildLegBone('right', 1);

    const cleanFilename = normalizeFilename(config.filename);
    const modelBaseName = cleanFilename.replace(/\.bbmodel$/i, '');
    const textureName = `${slugify(modelBaseName)}.png`;

    const bbmodel = {
      meta: { format_version: '4.10', model_format: 'bedrock', box_uv: true },
      name: modelBaseName,
      model_identifier: (config.modelIdentifier || `geometry.armor.${slugify(modelBaseName)}`).trim(),
      visible_box: [4, 4, 0],
      variable_placeholders: '',
      variable_placeholder_buttons: [],
      timeline_setups: [],
      unhandled_root_fields: {},
      resolution: { width: resolution, height: resolution },
      elements,
      outliner,
      textures: [
        {
          path: '',
          name: textureName,
          folder: 'textures/models/armor',
          namespace: 'saintcraft',
          id: '0',
          group: '',
          width: resolution,
          height: resolution,
          uv_width: resolution,
          uv_height: resolution,
          particle: false,
          use_as_default: true,
          layers_enabled: false,
          sync_to_project: '',
          render_mode: 'default',
          render_sides: 'auto',
          frame_time: 1,
          frame_order_type: 'loop',
          frame_order: '',
          frame_interpolate: false,
          visible: true,
          internal: true,
          saved: true,
          uuid: generateUUID(),
          relative_path: '',
          source: texture.dataUrl,
        },
      ],
      animations: [],
    };

    const groupElementMap = indexOutlinerGroups(outliner);
    return { bbmodel, texture, previewMeta, groupElementMap, zones: texture.zones, isImported: false };
  }

  /* ==========================================================================
     7. VALIDADOR ESTRUTURAL DO .BBMODEL
     ========================================================================== */

  function validateBbmodel(bbmodel) {
    const checks = [];
    const errors = [];
    const warnings = [];

    if (bbmodel?.meta?.model_format === 'bedrock') {
      const uvLabel = bbmodel.meta.box_uv ? 'box_uv=true' : 'per-face UV (box_uv=false)';
      checks.push(`Meta Bedrock válida (${uvLabel}).`);
    } else {
      errors.push('Campo meta inválido (esperado model_format="bedrock").');
    }

    const rw = bbmodel?.resolution?.width;
    const rh = bbmodel?.resolution?.height;
    if (Number.isInteger(rw) && Number.isInteger(rh) && rw >= 16 && rh >= 16) {
      checks.push(`Resolução da skin: ${rw}×${rh}px.`);
    } else {
      errors.push('Resolução da textura inválida.');
    }

    const elementIds = new Set();
    let invalidCubes = 0;
    const reqFaces = ['north', 'east', 'south', 'west', 'up', 'down'];

    (bbmodel.elements || []).forEach((el) => {
      if (!el.uuid || elementIds.has(el.uuid)) invalidCubes++;
      elementIds.add(el.uuid);
      const dimsOk = Array.isArray(el.from) && Array.isArray(el.to)
        && el.to[0] > el.from[0] && el.to[1] > el.from[1] && el.to[2] > el.from[2];
      const facesOk = el.faces && reqFaces.every((f) => el.faces[f] && Array.isArray(el.faces[f].uv));
      if (!dimsOk || !facesOk) invalidCubes++;
    });

    if (elementIds.size === 0) {
      errors.push('Nenhum cubo ativo: habilite ao menos um osso.');
    } else if (invalidCubes > 0) {
      errors.push(`${invalidCubes} cubo(s) com geometria ou faces UV inválidas.`);
    } else {
      checks.push(`${elementIds.size} cubos validados (UUID, from/to, origin, faces UV).`);
    }

    const referencedIds = new Set();
    const groupIds = new Set();
    let missingRefs = 0;
    let totalGroups = 0;

    const walk = (nodes) => {
      (nodes || []).forEach((node) => {
        if (typeof node === 'string') {
          if (!elementIds.has(node)) missingRefs++;
          referencedIds.add(node);
        } else if (node && typeof node === 'object') {
          totalGroups++;
          if (!node.uuid || groupIds.has(node.uuid)) errors.push(`UUID duplicado no grupo "${node.name}".`);
          groupIds.add(node.uuid);
          walk(node.children);
        }
      });
    };
    walk(bbmodel.outliner);

    const orphans = [...elementIds].filter((id) => !referencedIds.has(id)).length;
    if (missingRefs > 0 || orphans > 0) {
      errors.push(`Outliner inconsistente (${missingRefs} refs ausentes, ${orphans} órfãos).`);
    } else {
      checks.push(`Outliner consistente: ${totalGroups} ossos/grupos.`);
    }

    const tex = (bbmodel.textures || [])[0];
    if (tex && typeof tex.source === 'string' && tex.source.startsWith('data:image/png;base64,')) {
      checks.push(`Skin PNG Base64 embutida (${tex.width}×${tex.height}px).`);
    } else {
      errors.push('Textura PNG Base64 ausente.');
    }

    return {
      isValid: errors.length === 0,
      status: errors.length > 0 ? 'error' : warnings.length > 0 ? 'warn' : 'valid',
      totalGroups,
      totalCubes: elementIds.size,
      checks,
      warnings,
      errors,
    };
  }

  /* ==========================================================================
     8. RENDERIZADOR 3D EM CANVAS 2D (COM AMOSTRAGEM REAL DA SKIN PNG)
     ========================================================================== */

  class ArmorViewport3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.yaw = 0.56;
      this.pitch = 0.24;
      this.zoom = 1.0;
      this.autoRotate = false;
      this.showSteve = true;
      this.showWireframe = true;
      this.showBones = false;
      this.scene = null;
      this.palette = null;
      this.texImageData = null;
      this.selectedCubeIds = null;
      this.selectedPivot = null;
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;

      this._bindInteraction();
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.canvas.parentElement);
      this.resize();
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, parent.clientWidth);
      const h = Math.max(320, parent.clientHeight);
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.viewW = w;
      this.viewH = h;
      this.render();
    }

    setModel(scene, palette) {
      this.scene = scene;
      this.palette = palette;
      // Extrai ImageData da skin PNG gerada para amostrar cores reais por face UV no 3D!
      if (scene?.texture?.canvas) {
        const tCtx = scene.texture.canvas.getContext('2d');
        this.texImageData = tCtx.getImageData(0, 0, scene.texture.width, scene.texture.height);
      } else {
        this.texImageData = null;
      }
      this.render();
    }

    setCameraPreset(preset) {
      if (preset === 'iso') { this.yaw = 0.56; this.pitch = 0.24; }
      else if (preset === 'front') { this.yaw = 0; this.pitch = 0.06; }
      else if (preset === 'back') { this.yaw = Math.PI; this.pitch = 0.1; }
      else if (preset === 'side') { this.yaw = Math.PI / 2; this.pitch = 0.08; }
      this.render();
    }

    _bindInteraction() {
      const stage = this.canvas.parentElement;
      stage.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      window.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        this.yaw += (e.clientX - this.lastX) * 0.01;
        this.pitch = clamp(this.pitch + (e.clientY - this.lastY) * 0.009, -1.25, 1.25);
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.render();
      });
      window.addEventListener('pointerup', () => { this.dragging = false; });
      stage.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoom = clamp(this.zoom * (e.deltaY < 0 ? 1.09 : 0.92), 0.55, 2.4);
        this.render();
        if (typeof this.onZoomChange === 'function') this.onZoomChange(this.zoom);
      }, { passive: false });
    }

    /** Amostra a cor média dos pixels visíveis (alpha > 20) na região UV de uma face. */
    _sampleFaceUvColor(uv, fallbackRgb) {
      if (!this.texImageData || !Array.isArray(uv) || uv.length < 4) return fallbackRgb;
      const { width, height, data } = this.texImageData;
      const x0 = clamp(Math.floor(Math.min(uv[0], uv[2])), 0, width - 1);
      const x1 = clamp(Math.ceil(Math.max(uv[0], uv[2])), x0 + 1, width);
      const y0 = clamp(Math.floor(Math.min(uv[1], uv[3])), 0, height - 1);
      const y1 = clamp(Math.ceil(Math.max(uv[1], uv[3])), y0 + 1, height);

      const stepX = Math.max(1, Math.floor((x1 - x0) / 5));
      const stepY = Math.max(1, Math.floor((y1 - y0) / 5));
      let r = 0, g = 0, b = 0, count = 0;

      for (let y = y0; y < y1; y += stepY) {
        for (let x = x0; x < x1; x += stepX) {
          const idx = (y * width + x) * 4;
          if (data[idx + 3] > 24) {
            r += data[idx];
            g += data[idx + 1];
            b += data[idx + 2];
            count++;
          }
        }
      }

      if (count === 0) return fallbackRgb;
      return { r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) };
    }

    _rotatePointZYX(pt, origin, rotDeg) {
      let x = pt[0] - origin[0];
      let y = pt[1] - origin[1];
      let z = pt[2] - origin[2];
      const rx = (rotDeg[0] || 0) * (Math.PI / 180);
      const ry = (rotDeg[1] || 0) * (Math.PI / 180);
      const rz = (rotDeg[2] || 0) * (Math.PI / 180);

      if (rx !== 0) {
        const c = Math.cos(rx), s = Math.sin(rx);
        const ny = y * c - z * s, nz = y * s + z * c;
        y = ny; z = nz;
      }
      if (ry !== 0) {
        const c = Math.cos(ry), s = Math.sin(ry);
        const nx = x * c + z * s, nz = -x * s + z * c;
        x = nx; z = nz;
      }
      if (rz !== 0) {
        const c = Math.cos(rz), s = Math.sin(rz);
        const nx = x * c - y * s, ny = x * s + y * c;
        x = nx; y = ny;
      }
      return [x + origin[0], y + origin[1], z + origin[2]];
    }

    _projectPoint(pt) {
      const cx = pt[0];
      const cy = pt[1] - 16.5;
      const cz = pt[2];
      const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
      const cosP = Math.cos(this.pitch), sinP = Math.sin(this.pitch);

      const camX = -cx * cosY + cz * sinY;
      const camZ0 = -cx * sinY - cz * cosY;
      const camY = cy * cosP - camZ0 * sinP;
      const camZ = cy * sinP + camZ0 * cosP;

      const baseScale = Math.min(this.viewW, this.viewH) * 0.0205 * this.zoom;
      return {
        sx: this.viewW * 0.5 + camX * baseScale,
        sy: this.viewH * 0.52 - camY * baseScale,
        x: camX, y: camY, z: camZ,
      };
    }

    _buildCubeFaces(from, to, origin, rotation, fallbackRgb, options = {}) {
      const [x0, y0, z0] = from;
      const [x1, y1, z1] = to;
      const rawVerts = [
        [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
        [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
      ];

      const proj = rawVerts.map((v) => {
        const rv = rotation && (rotation[0] || rotation[1] || rotation[2])
          ? this._rotatePointZYX(v, origin, rotation)
          : v;
        return this._projectPoint(rv);
      });

      // Winding anti-horário externo (normal aponta para fora)
      const faceDefs = [
        { dir: 'north', idxs: [1, 0, 3, 2] },
        { dir: 'south', idxs: [4, 5, 6, 7] },
        { dir: 'east', idxs: [5, 1, 2, 6] },
        { dir: 'west', idxs: [0, 4, 7, 3] },
        { dir: 'up', idxs: [3, 7, 6, 2] },
        { dir: 'down', idxs: [4, 0, 1, 5] },
      ];

      const light = { x: 0.36, y: 0.68, z: 0.64 };
      const faces = [];

      for (const { dir, idxs } of faceDefs) {
        const p0 = proj[idxs[0]], p1 = proj[idxs[1]], p2 = proj[idxs[2]], p3 = proj[idxs[3]];
        const ux = p1.x - p0.x, uy = p1.y - p0.y, uz = p1.z - p0.z;
        const vx = p3.x - p0.x, vy = p3.y - p0.y, vz = p3.z - p0.z;
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;

        if (nz <= 0 && !options.doubleSided) continue;

        const len = Math.hypot(nx, ny, nz) || 1;
        const dot = (nx / len) * light.x + (ny / len) * light.y + (nz / len) * light.z;
        const shade = clamp(0.52 + Math.max(0, dot) * 0.60, 0.46, 1.16);

        const uv = options.facesUv?.[dir]?.uv;
        const sampled = options.sampleTexture ? this._sampleFaceUvColor(uv, fallbackRgb) : fallbackRgb;
        const finalRgb = options.highlight ? shadeRgb(sampled, 1.2) : sampled;

        // Detecta se a região UV possui transparência real (ex.: asas recortadas / emblema)
        let hasAlphaCutout = false;
        if (options.useTextureMap && this.texImageData && Array.isArray(uv) && uv.length >= 4) {
          const tw = this.texImageData.width;
          const th = this.texImageData.height;
          const d = this.texImageData.data;
          const sx = clamp(Math.floor(Math.min(uv[0], uv[2])), 0, tw - 1);
          const sy = clamp(Math.floor(Math.min(uv[1], uv[3])), 0, th - 1);
          const ex = clamp(Math.ceil(Math.max(uv[0], uv[2])) - 1, sx, tw - 1);
          const ey = clamp(Math.ceil(Math.max(uv[1], uv[3])) - 1, sy, th - 1);
          if (
            d[(sy * tw + sx) * 4 + 3] < 20 ||
            d[(ey * tw + sx) * 4 + 3] < 20 ||
            d[(sy * tw + ex) * 4 + 3] < 20 ||
            d[(ey * tw + ex) * 4 + 3] < 20
          ) {
            hasAlphaCutout = true;
          }
        }

        // Em painéis finos com recorte alpha (ex.: asas 0.5px em Z), omite as bordas estreitas para evitar linhas soltas
        if (hasAlphaCutout) {
          const dx = Math.abs(x1 - x0);
          const dy = Math.abs(y1 - y0);
          const dz = Math.abs(z1 - z0);
          if (dz <= 1.0 && dir !== 'north' && dir !== 'south') continue;
          if (dx <= 1.0 && dir !== 'east' && dir !== 'west') continue;
          if (dy <= 1.0 && dir !== 'up' && dir !== 'down') continue;
        }

        faces.push({
          pts: [p0, p1, p2, p3],
          depth: (p0.z + p1.z + p2.z + p3.z) * 0.25,
          color: shadeRgb(finalRgb, shade),
          shade,
          uv: options.useTextureMap ? uv : null,
          hasAlphaCutout,
          alpha: options.alpha ?? 1,
          stroke: options.stroke || null,
          highlight: !!options.highlight,
        });
      }

      return faces;
    }

    _drawGroundPedestal(ctx) {
      const radius = 14;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const p = this._projectPoint([Math.cos(a) * radius, 0, Math.sin(a) * radius]);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(216, 165, 72, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const fStart = this._projectPoint([0, 0, -14]);
      const fEnd = this._projectPoint([0, 0, -17.5]);
      ctx.beginPath();
      ctx.moveTo(fStart.sx, fStart.sy);
      ctx.lineTo(fEnd.sx, fEnd.sy);
      ctx.strokeStyle = 'rgba(216, 165, 72, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(216, 165, 72, 0.72)';
      ctx.font = '600 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FRENTE (-Z)', fEnd.sx, fEnd.sy + 12);
      ctx.restore();
    }

    _drawBonePivots(ctx) {
      if (!this.scene) return;
      ctx.save();
      const drawNode = (node, parentOrigin = null) => {
        const p = this._projectPoint(node.origin);
        if (parentOrigin) {
          const pp = this._projectPoint(parentOrigin);
          ctx.beginPath();
          ctx.moveTo(pp.sx, pp.sy);
          ctx.lineTo(p.sx, p.sy);
          ctx.strokeStyle = 'rgba(240, 197, 115, 0.45)';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, parentOrigin ? 3.2 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = parentOrigin ? '#efc573' : '#45c8d6';
        ctx.fill();
        ctx.strokeStyle = '#0e1014';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        if (!parentOrigin) {
          ctx.font = '500 10px JetBrains Mono, monospace';
          ctx.fillStyle = '#eef0f4';
          ctx.fillText(node.name, p.sx + 7, p.sy + 3);
        }
        (node.children || []).forEach((ch) => {
          if (ch && typeof ch === 'object') drawNode(ch, node.origin);
        });
      };
      this.scene.bbmodel.outliner.forEach((root) => drawNode(root, null));
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      if (!ctx || !this.viewW || !this.viewH) return;
      ctx.clearRect(0, 0, this.viewW, this.viewH);
      this._drawGroundPedestal(ctx);
      if (!this.scene || !this.palette) return;

      const materialRgb = {
        gold: hexToRgb(this.palette.goldPrimary),
        shade: hexToRgb(this.palette.goldShade),
        secondary: hexToRgb(this.palette.secondary),
        undersuit: hexToRgb(this.palette.underSuit),
        backPrimary: hexToRgb(this.palette.backPrimary),
        backAccent: hexToRgb(this.palette.backAccent),
      };

      const allFaces = [];

      if (this.showSteve) {
        const steveRgb = { r: 78, g: 88, b: 106 };
        STEVE_REFERENCE_CUBES.forEach((sc) => {
          allFaces.push(
            ...this._buildCubeFaces(sc.from, sc.to, [0, 0, 0], [0, 0, 0], steveRgb, {
              alpha: 0.34,
              stroke: 'rgba(160, 175, 200, 0.20)',
            })
          );
        });
      }

      const hasSelection = this.selectedCubeIds && this.selectedCubeIds.size > 0;
      const texCanvas = this.scene.texture?.canvas || null;
      const useTextureMap = Boolean(this.scene.isImported && texCanvas);

      for (const el of this.scene.bbmodel.elements) {
        const meta = this.scene.previewMeta.get(el.uuid) || { material: 'gold' };
        const isSelected = hasSelection && this.selectedCubeIds.has(el.uuid);
        const fallbackRgb = materialRgb[meta.material] || materialRgb.gold;

        allFaces.push(
          ...this._buildCubeFaces(el.from, el.to, el.origin, el.rotation, fallbackRgb, {
            alpha: hasSelection && !isSelected ? 0.25 : 1.0,
            highlight: isSelected,
            sampleTexture: useTextureMap,
            useTextureMap,
            facesUv: el.faces,
            stroke: isSelected
              ? 'rgba(255, 232, 160, 0.94)'
              : this.showWireframe
                ? 'rgba(12, 14, 18, 0.42)'
                : null,
          })
        );
      }

      allFaces.sort((a, b) => a.depth - b.depth);

      for (const face of allFaces) {
        const [p0, p1, p2, p3] = face.pts;

        // Mapeamento afim real da skin PNG sobre o paralelogramo ortográfico 3D!
        if (face.uv && texCanvas) {
          const sx = clamp(Math.min(face.uv[0], face.uv[2]), 0, texCanvas.width - 1);
          const sy = clamp(Math.min(face.uv[1], face.uv[3]), 0, texCanvas.height - 1);
          const sw = clamp(Math.abs(face.uv[2] - face.uv[0]), 1, texCanvas.width - sx);
          const sh = clamp(Math.abs(face.uv[3] - face.uv[1]), 1, texCanvas.height - sy);

          const m11 = p2.sx - p3.sx;
          const m12 = p2.sy - p3.sy;
          const m21 = p0.sx - p3.sx;
          const m22 = p0.sy - p3.sy;
          const det = m11 * m22 - m12 * m21;

          if (Math.abs(det) > 0.25) {
            ctx.save();
            ctx.globalAlpha = face.alpha;
            ctx.imageSmoothingEnabled = false;
            ctx.transform(m11, m12, m21, m22, p3.sx, p3.sy);
            ctx.drawImage(texCanvas, sx, sy, sw, sh, 0, 0, 1, 1);
            ctx.restore();

            // Sombreamento direcional suave apenas em faces sólidas (preserva recorte alpha nas asas!)
            if (!face.hasAlphaCutout) {
              ctx.beginPath();
              ctx.moveTo(p0.sx, p0.sy);
              ctx.lineTo(p1.sx, p1.sy);
              ctx.lineTo(p2.sx, p2.sy);
              ctx.lineTo(p3.sx, p3.sy);
              ctx.closePath();

              if (face.shade < 0.96) {
                ctx.fillStyle = `rgba(0, 0, 0, ${clamp((1 - face.shade) * 0.52, 0, 0.36) * face.alpha})`;
                ctx.fill();
              } else if (face.highlight) {
                ctx.fillStyle = 'rgba(255, 232, 160, 0.22)';
                ctx.fill();
              }

              if (face.stroke) {
                ctx.strokeStyle = face.stroke;
                ctx.lineWidth = face.highlight ? 1.35 : 0.65;
                ctx.stroke();
              }
            } else if (face.highlight && face.stroke) {
              ctx.beginPath();
              ctx.moveTo(p0.sx, p0.sy);
              ctx.lineTo(p1.sx, p1.sy);
              ctx.lineTo(p2.sx, p2.sy);
              ctx.lineTo(p3.sx, p3.sy);
              ctx.closePath();
              ctx.strokeStyle = face.stroke;
              ctx.lineWidth = 1.25;
              ctx.stroke();
            }
            continue;
          }
        }

        // Fallback sólido (silhueta Steve e presets procedurais)
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.lineTo(p3.sx, p3.sy);
        ctx.closePath();
        ctx.fillStyle = rgbCss(face.color, face.alpha);
        ctx.fill();
        if (face.stroke) {
          ctx.strokeStyle = face.stroke;
          ctx.lineWidth = face.highlight ? 1.35 : 0.75;
          ctx.stroke();
        }
      }

      if (this.selectedPivot) {
        const sp = this._projectPoint(this.selectedPivot);
        ctx.save();
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#efc573';
        ctx.fill();
        ctx.strokeStyle = '#101319';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      if (this.showBones) this._drawBonePivots(ctx);
    }
  }

  /* ==========================================================================
     9. CONTROLADOR DA APLICAÇÃO E INTERFACE
     ========================================================================== */

  const appState = {
    sourceMode: 'import', // 'import' | 'preset'
    presets: [],
    activePresetId: 'aries_divina',
    imported: {
      parsed: null,
      selectedGeoId: '__all__',
      uvMode: 'preserve',
      resolutionOverride: 'auto',
      zoneRoleOverrides: {},
      boneToggles: {},
    },
    scene: null,
    validation: null,
    selectedNodeId: null,
    collapsedGroups: new Set(),
    toastTimer: null,
  };

  const dom = {
    globalDropOverlay: document.getElementById('global-drop-overlay'),
    modeBtnImport: document.getElementById('mode-btn-import'),
    modeBtnPreset: document.getElementById('mode-btn-preset'),
    sourceImportPanel: document.getElementById('source-import-panel'),
    sourcePresetPanel: document.getElementById('source-preset-panel'),
    presetOnlyScales: document.getElementById('preset-only-scales'),

    // Importação JSON
    dropzone: document.getElementById('json-dropzone'),
    fileInput: document.getElementById('json-file-input'),
    btnOpenPaste: document.getElementById('btn-open-paste'),
    btnLoadSampleGeo: document.getElementById('btn-load-sample-geo'),
    btnExportRecipe: document.getElementById('btn-export-recipe'),
    pasteDrawer: document.getElementById('paste-json-drawer'),
    pasteInput: document.getElementById('paste-json-input'),
    btnCancelPaste: document.getElementById('btn-cancel-paste'),
    btnApplyPaste: document.getElementById('btn-apply-paste'),
    importedCard: document.getElementById('imported-file-card'),
    importedFormatTag: document.getElementById('imported-format-tag'),
    importedFilename: document.getElementById('imported-filename'),
    importedSummary: document.getElementById('imported-summary'),
    btnClearImport: document.getElementById('btn-clear-import'),
    geoSelectorWrap: document.getElementById('geo-selector-wrap'),
    importedGeoSelect: document.getElementById('imported-geo-select'),
    importUvMode: document.getElementById('import-uv-mode'),
    importResOverride: document.getElementById('import-resolution-override'),

    // Mapeador de regiões UV
    uvMapperSection: document.getElementById('uv-mapper-section'),
    uvZonesList: document.getElementById('uv-zones-list'),
    btnAutoClassifyUv: document.getElementById('btn-auto-classify-uv'),

    // Presets
    presetSelect: document.getElementById('preset-select'),
    presetNameInput: document.getElementById('preset-name-input'),
    textureResolution: document.getElementById('texture-resolution'),
    backAccessoryMode: document.getElementById('back-accessory-mode'),
    hornStyle: document.getElementById('horn-style'),
    pauldronStyle: document.getElementById('pauldron-style'),
    btnAddPreset: document.getElementById('btn-add-preset'),
    btnDuplicatePreset: document.getElementById('btn-duplicate-preset'),
    btnDeletePreset: document.getElementById('btn-delete-preset'),

    // Estilo da Skin PNG
    skinFinish: document.getElementById('skin-finish'),
    skinShine: document.getElementById('skin-shine'),
    valSkinShine: document.getElementById('val-skin-shine'),
    skinBorder: document.getElementById('skin-border'),
    valSkinBorder: document.getElementById('val-skin-border'),
    skinGrain: document.getElementById('skin-grain'),
    valSkinGrain: document.getElementById('val-skin-grain'),
    optSkinGems: document.getElementById('opt-skin-gems'),
    optWingAlpha: document.getElementById('opt-wing-alpha'),
    optSkinRivets: document.getElementById('opt-skin-rivets'),
    optHornRibs: document.getElementById('opt-horn-ribs'),

    // Paleta
    btnResetPalette: document.getElementById('btn-reset-palette'),
    colors: {
      goldPrimary: document.getElementById('color-gold-primary'),
      goldShade: document.getElementById('color-gold-shade'),
      secondary: document.getElementById('color-secondary'),
      underSuit: document.getElementById('color-undersuit'),
      backPrimary: document.getElementById('color-back-primary'),
      backAccent: document.getElementById('color-back-accent'),
    },
    hexLabels: {
      goldPrimary: document.getElementById('hex-gold-primary'),
      goldShade: document.getElementById('hex-gold-shade'),
      secondary: document.getElementById('hex-secondary'),
      underSuit: document.getElementById('hex-undersuit'),
      backPrimary: document.getElementById('hex-back-primary'),
      backAccent: document.getElementById('hex-back-accent'),
    },

    // Arquivo & Escalas
    outputFilename: document.getElementById('output-filename'),
    modelIdentifier: document.getElementById('model-identifier'),
    btnResetScales: document.getElementById('btn-reset-scales'),
    scales: {
      global: document.getElementById('scale-global'),
      helmHorns: document.getElementById('scale-helm-horns'),
      chestDepth: document.getElementById('scale-chest-depth'),
      pauldrons: document.getElementById('scale-pauldrons'),
      pauldronHorns: document.getElementById('scale-pauldron-horns'),
      back: document.getElementById('scale-back'),
      limbs: document.getElementById('scale-limbs'),
    },
    scaleVals: {
      global: document.getElementById('val-scale-global'),
      helmHorns: document.getElementById('val-scale-helm-horns'),
      chestDepth: document.getElementById('val-scale-chest-depth'),
      pauldrons: document.getElementById('val-scale-pauldrons'),
      pauldronHorns: document.getElementById('val-scale-pauldron-horns'),
      back: document.getElementById('val-scale-back'),
      limbs: document.getElementById('val-scale-limbs'),
    },
    boneToggleGrid: document.getElementById('bone-toggle-grid'),

    // Viewport & HUD
    previewCanvas: document.getElementById('preview-canvas'),
    optShowSteve: document.getElementById('opt-show-steve'),
    optShowWireframe: document.getElementById('opt-show-wireframe'),
    optShowBones: document.getElementById('opt-show-bones'),
    optAutorotate: document.getElementById('opt-autorotate'),
    hudPresetLabel: document.getElementById('hud-preset-label'),
    hudSelectionLabel: document.getElementById('hud-selection-label'),
    statBones: document.getElementById('stat-bones'),
    statCubes: document.getElementById('stat-cubes'),
    statRes: document.getElementById('stat-res'),
    statSize: document.getElementById('stat-size'),
    btnZoomIn: document.getElementById('btn-zoom-in'),
    btnZoomOut: document.getElementById('btn-zoom-out'),
    btnZoomReset: document.getElementById('btn-zoom-reset'),

    // Inspetor & Exportação
    outlinerTree: document.getElementById('outliner-tree'),
    validationReport: document.getElementById('validation-report'),
    validationBadge: document.getElementById('validation-badge'),
    validationText: document.getElementById('validation-text'),
    jsonPreview: document.getElementById('json-preview'),
    optFullBase64: document.getElementById('opt-full-base64'),
    optShowUvOverlay: document.getElementById('opt-show-uv-overlay'),
    texturePreviewCanvas: document.getElementById('texture-preview-canvas'),
    uvLegend: document.getElementById('uv-legend'),
    btnClearSelection: document.getElementById('btn-clear-selection'),
    btnCopyJson: document.getElementById('btn-copy-json'),
    btnDownloadBbmodel: document.getElementById('btn-download-bbmodel'),
    btnDownloadSkinTop: document.getElementById('btn-download-skin-top'),
    btnDownloadPng: document.getElementById('btn-download-png'),
    toast: document.getElementById('toast'),
  };

  const viewport = new ArmorViewport3D(dom.previewCanvas);

  function getActivePreset() {
    const p = appState.presets.find((item) => item.id === appState.activePresetId) || appState.presets[0];
    if (!p.skinStyle) p.skinStyle = deepCloneStatic(DEFAULT_SKIN_STYLE);
    return p;
  }

  function isImportActive() {
    return appState.sourceMode === 'import' && Boolean(appState.imported.parsed);
  }

  function loadPresets() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          appState.presets = parsed.map((p) => ({
            ...p,
            skinStyle: { ...DEFAULT_SKIN_STYLE, ...(p.skinStyle || {}) },
          }));
          appState.activePresetId = appState.presets[0].id;
          return;
        }
      }
    } catch (_) {
      // Fallback padrão
    }
    appState.presets = deepCloneStatic(DEFAULT_PRESETS);
    appState.activePresetId = appState.presets[0].id;
  }

  function savePresets() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.presets));
    } catch (_) {
      // Ignora em modo privado
    }
  }

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add('is-visible');
    clearTimeout(appState.toastTimer);
    appState.toastTimer = setTimeout(() => dom.toast.classList.remove('is-visible'), 2800);
  }

  /** Alterna a aba visual do Passo 1 entre "Meu .json" e "Presets". */
  function setSourceMode(mode) {
    appState.sourceMode = mode;
    dom.modeBtnImport.classList.toggle('is-active', mode === 'import');
    dom.modeBtnPreset.classList.toggle('is-active', mode === 'preset');
    dom.sourceImportPanel.classList.toggle('is-hidden', mode !== 'import');
    dom.sourcePresetPanel.classList.toggle('is-hidden', mode !== 'preset');
    updateImportUiState();
    rebuildAll();
  }

  function updateImportUiState() {
    const activeImport = isImportActive();
    dom.importedCard.classList.toggle('is-hidden', !activeImport);
    dom.uvMapperSection.classList.toggle('is-hidden', !activeImport);
    dom.presetOnlyScales.classList.toggle('is-hidden', activeImport);

    if (activeImport) {
      const src = appState.imported.parsed;
      dom.importedFormatTag.textContent = src.formatLabel;
      dom.importedFilename.textContent = src.fileName;

      if (src.kind === 'bedrock_geo' && src.geometries.length > 1) {
        dom.geoSelectorWrap.classList.remove('is-hidden');
        dom.importedGeoSelect.innerHTML = '';
        const allOpt = document.createElement('option');
        allOpt.value = '__all__';
        allOpt.textContent = `Todas combinadas (${src.geometries.length} peças)`;
        dom.importedGeoSelect.appendChild(allOpt);
        src.geometries.forEach((g) => {
          const opt = document.createElement('option');
          opt.value = g.id;
          opt.textContent = g.label;
          dom.importedGeoSelect.appendChild(opt);
        });
        dom.importedGeoSelect.value = appState.imported.selectedGeoId;
      } else {
        dom.geoSelectorWrap.classList.add('is-hidden');
      }
    }
  }

  /** Processa um arquivo/texto .json enviado pelo usuário. */
  function ingestJsonText(rawText, fileName = 'skin_importada.json') {
    try {
      const parsed = parseIncomingJson(rawText, fileName);
      const preset = getActivePreset();

      if (parsed.kind === 'recipe') {
        const rec = parsed.recipe;
        if (rec.palette) preset.palette = { ...preset.palette, ...rec.palette };
        if (rec.skinStyle) preset.skinStyle = { ...preset.skinStyle, ...rec.skinStyle };
        if (rec.scales) preset.scales = { ...preset.scales, ...rec.scales };
        if (rec.backMode) preset.backMode = rec.backMode;
        if (rec.hornStyle) preset.hornStyle = rec.hornStyle;
        if (rec.pauldronStyle) preset.pauldronStyle = rec.pauldronStyle;
        syncControlsFromPreset();
        rebuildAll();
        showToast(`Receita "${fileName}" aplicada à skin atual!`);
        return;
      }

      // Carrega .geo.json ou .bbmodel
      appState.imported.parsed = parsed;
      appState.imported.selectedGeoId = '__all__';
      appState.imported.zoneRoleOverrides = {};
      appState.imported.boneToggles = {};
      appState.sourceMode = 'import';

      // Atualiza nomes de saída com base no arquivo lançado
      const baseSlug = slugify(parsed.name);
      preset.filename = `${baseSlug}.bbmodel`;
      preset.modelIdentifier = parsed.identifier || `geometry.armor.${baseSlug}`;

      dom.modeBtnImport.classList.add('is-active');
      dom.modeBtnPreset.classList.remove('is-active');
      dom.sourceImportPanel.classList.remove('is-hidden');
      dom.sourcePresetPanel.classList.add('is-hidden');
      dom.pasteDrawer.classList.add('is-hidden');

      syncControlsFromPreset();
      updateImportUiState();
      rebuildAll();

      // Mostra imediatamente a aba Skin PNG para o usuário ver a skin gerada
      document.getElementById('tab-btn-texture').click();
      showToast(`"${fileName}" carregado! Personalize e baixe sua Skin .png.`);
    } catch (err) {
      showToast(`Erro ao ler JSON: ${err.message}`);
    }
  }

  function handleFileUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => ingestJsonText(String(reader.result || ''), file.name);
    reader.onerror = () => showToast('Não foi possível ler o arquivo selecionado.');
    reader.readAsText(file);
  }

  function renderPresetSelector() {
    const active = getActivePreset();
    dom.presetSelect.innerHTML = '';
    appState.presets.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      dom.presetSelect.appendChild(opt);
    });
    dom.presetSelect.value = active.id;
    dom.btnDeletePreset.disabled = appState.presets.length <= 1;
  }

  function syncControlsFromPreset() {
    const p = getActivePreset();
    const st = p.skinStyle || DEFAULT_SKIN_STYLE;

    dom.presetNameInput.value = p.name;
    dom.outputFilename.value = p.filename;
    dom.modelIdentifier.value = p.modelIdentifier;
    dom.textureResolution.value = String(p.resolution);
    dom.backAccessoryMode.value = p.backMode;
    dom.hornStyle.value = p.hornStyle;
    dom.pauldronStyle.value = p.pauldronStyle;

    dom.skinFinish.value = st.finish;
    dom.skinShine.value = String(st.shine);
    dom.valSkinShine.textContent = `${st.shine}%`;
    dom.skinBorder.value = String(st.border);
    dom.valSkinBorder.textContent = `${st.border} px`;
    dom.skinGrain.value = String(st.grain);
    dom.valSkinGrain.textContent = `${st.grain}%`;
    dom.optSkinGems.checked = Boolean(st.gems);
    dom.optWingAlpha.checked = Boolean(st.wingAlpha);
    dom.optSkinRivets.checked = Boolean(st.rivets);
    dom.optHornRibs.checked = Boolean(st.hornRibs);

    Object.keys(dom.colors).forEach((key) => {
      const hex = (p.palette[key] || '#d8a548').toLowerCase();
      dom.colors[key].value = hex;
      dom.hexLabels[key].textContent = hex.toUpperCase();
    });

    Object.keys(dom.scales).forEach((key) => {
      const val = Number(p.scales[key]);
      dom.scales[key].value = String(val);
      dom.scaleVals[key].textContent = `${val.toFixed(2)}×`;
    });
  }

  /** Renderiza os checkboxes de ossos (dinâmicos no modo .json importado ou fixos nos presets). */
  function renderBoneToggles() {
    dom.boneToggleGrid.innerHTML = '';

    if (isImportActive()) {
      const src = appState.imported.parsed;
      const boneNames = [];
      const seen = new Set();

      if (src.kind === 'bedrock_geo') {
        const geos = appState.imported.selectedGeoId === '__all__'
          ? src.geometries
          : src.geometries.filter((g) => g.id === appState.imported.selectedGeoId);
        geos.forEach((g) => (g.bones || []).forEach((b) => {
          const n = b.name || 'bone';
          if (!seen.has(n)) { seen.add(n); boneNames.push(n); }
        }));
      } else if (src.kind === 'bbmodel') {
        (src.rawBbmodel.outliner || []).forEach((n) => {
          if (n && typeof n === 'object' && !seen.has(n.name)) {
            seen.add(n.name);
            boneNames.push(n.name);
          }
        });
      }

      boneNames.forEach((bName) => {
        const checked = appState.imported.boneToggles[bName] !== false;
        const label = document.createElement('label');
        label.className = 'toggle-chip';
        label.innerHTML = `<input type="checkbox" ${checked ? 'checked' : ''}><span><code>${bName}</code></span>`;
        label.querySelector('input').addEventListener('change', (e) => {
          appState.imported.boneToggles[bName] = e.target.checked;
          rebuildAll();
        });
        dom.boneToggleGrid.appendChild(label);
      });
      return;
    }

    const preset = getActivePreset();
    const labels = [
      ['head', 'Elmo'],
      ['body', 'Tronco'],
      ['leftArm', 'Esq.'],
      ['rightArm', 'Dir.'],
      ['leftLeg', 'Esq.'],
      ['rightLeg', 'Dir.'],
    ];
    labels.forEach(([key, desc]) => {
      const label = document.createElement('label');
      label.className = 'toggle-chip';
      label.innerHTML = `<input type="checkbox" ${preset.bones[key] ? 'checked' : ''}><span><code>${key}</code> ${desc}</span>`;
      label.querySelector('input').addEventListener('change', (e) => {
        preset.bones[key] = e.target.checked;
        rebuildAll();
      });
      dom.boneToggleGrid.appendChild(label);
    });
  }

  /** Renderiza o editor de regiões UV descobertas no .json importado. */
  function renderUvZoneMapper(zones) {
    dom.uvZonesList.innerHTML = '';
    if (!isImportActive() || !zones || zones.length === 0) return;

    zones.forEach((zone) => {
      const currentRole = appState.imported.zoneRoleOverrides[zone.id] || zone.autoRole;
      const row = document.createElement('div');
      row.className = 'uv-zone-row';

      const info = document.createElement('div');
      info.className = 'uv-zone-info';
      info.innerHTML = `
        <span class="uv-zone-coords">${zone.x},${zone.y} (${zone.w}×${zone.h})</span>
        <span class="uv-zone-bones" title="${[...zone.bones].join(', ')}">${[...zone.bones].join(', ')}</span>
      `;

      const select = document.createElement('select');
      select.className = 'input-select uv-zone-select';
      UV_ROLE_OPTIONS.forEach((optDef) => {
        const opt = document.createElement('option');
        opt.value = optDef.value;
        opt.textContent = optDef.label;
        select.appendChild(opt);
      });
      select.value = currentRole;
      select.addEventListener('change', () => {
        appState.imported.zoneRoleOverrides[zone.id] = select.value;
        rebuildAll();
      });

      row.appendChild(info);
      row.appendChild(select);
      dom.uvZonesList.appendChild(row);
    });
  }

  function renderOutlinerTree() {
    const container = dom.outlinerTree;
    container.innerHTML = '';
    if (!appState.scene) return;
    const { bbmodel, groupElementMap } = appState.scene;
    const elementById = new Map(bbmodel.elements.map((el) => [el.uuid, el]));

    const buildNodeEl = (node) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'tree-node';

      if (node && typeof node === 'object') {
        const isCollapsed = appState.collapsedGroups.has(node.uuid);
        const cubeSet = groupElementMap.get(node.uuid) || new Set();
        const row = document.createElement('div');
        row.className = `tree-row${appState.selectedNodeId === node.uuid ? ' is-selected' : ''}`;
        row.innerHTML = `
          <span class="tree-caret">${isCollapsed ? '▸' : '▾'}</span>
          <span class="tree-icon bone" aria-hidden="true">◆</span>
          <span class="tree-label">${node.name}</span>
          <span class="tree-meta">${cubeSet.size}</span>
        `;
        row.addEventListener('click', (e) => {
          if (e.target.classList.contains('tree-caret')) {
            if (isCollapsed) appState.collapsedGroups.delete(node.uuid);
            else appState.collapsedGroups.add(node.uuid);
            renderOutlinerTree();
            return;
          }
          appState.selectedNodeId = node.uuid;
          viewport.selectedCubeIds = cubeSet;
          viewport.selectedPivot = node.origin;
          dom.hudSelectionLabel.textContent = `Osso: ${node.name} • pivô [${node.origin.join(', ')}]`;
          viewport.render();
          renderOutlinerTree();
        });
        wrapper.appendChild(row);

        const childrenWrap = document.createElement('div');
        childrenWrap.className = `tree-children${isCollapsed ? ' is-collapsed' : ''}`;
        (node.children || []).forEach((ch) => childrenWrap.appendChild(buildNodeEl(ch)));
        wrapper.appendChild(childrenWrap);
        return wrapper;
      }

      const cube = elementById.get(node);
      if (!cube) return wrapper;
      const row = document.createElement('div');
      row.className = `tree-row${appState.selectedNodeId === cube.uuid ? ' is-selected' : ''}`;
      const sizeStr = `${round2(cube.to[0] - cube.from[0])}×${round2(cube.to[1] - cube.from[1])}×${round2(cube.to[2] - cube.from[2])}`;
      row.innerHTML = `
        <span class="tree-caret"></span>
        <span class="tree-icon cube" aria-hidden="true">■</span>
        <span class="tree-label">${cube.name}</span>
        <span class="tree-meta">${sizeStr}</span>
      `;
      row.addEventListener('click', () => {
        appState.selectedNodeId = cube.uuid;
        viewport.selectedCubeIds = new Set([cube.uuid]);
        viewport.selectedPivot = cube.origin;
        dom.hudSelectionLabel.textContent = `Cubo: ${cube.name} • uv [${cube.uv_offset.join(', ')}]`;
        viewport.render();
        renderOutlinerTree();
      });
      wrapper.appendChild(row);
      return wrapper;
    };

    bbmodel.outliner.forEach((rootGroup) => container.appendChild(buildNodeEl(rootGroup)));
  }

  function renderValidation(validation) {
    dom.validationBadge.classList.remove('is-valid', 'is-warn', 'is-error');
    if (validation.status === 'valid') {
      dom.validationBadge.classList.add('is-valid');
      dom.validationText.textContent = 'Skin & .bbmodel válidos';
    } else if (validation.status === 'warn') {
      dom.validationBadge.classList.add('is-warn');
      dom.validationText.textContent = 'Válida (parcial)';
    } else {
      dom.validationBadge.classList.add('is-error');
      dom.validationText.textContent = `${validation.errors.length} erro(s)`;
    }

    const items = [
      ...validation.errors.map((m) => `<li class="err">${m}</li>`),
      ...validation.warnings.map((m) => `<li class="warn">${m}</li>`),
      ...validation.checks.map((m) => `<li class="ok">${m}</li>`),
    ];
    dom.validationReport.innerHTML = `
      <h3>Validação Blockbench Bedrock</h3>
      <ul class="validation-list">${items.join('')}</ul>
    `;
  }

  function renderJsonPreview() {
    if (!appState.scene) return;
    const clone = deepCloneStatic(appState.scene.bbmodel);
    if (!dom.optFullBase64.checked && clone.textures?.[0]) {
      const len = clone.textures[0].source.length;
      clone.textures[0].source = `${clone.textures[0].source.slice(0, 64)}... [PNG Base64: ${len} chars]`;
    }
    dom.jsonPreview.textContent = JSON.stringify(clone, null, 2);
  }

  /** Desenha a skin PNG gerada no painel direito com opção de sobreposição do Mapa UV. */
  function renderTexturePreview(preset, scene) {
    const { texture, zones } = scene;
    const canvas = dom.texturePreviewCanvas;
    const tCtx = canvas.getContext('2d');
    tCtx.imageSmoothingEnabled = false;
    tCtx.clearRect(0, 0, canvas.width, canvas.height);
    tCtx.drawImage(texture.canvas, 0, 0, canvas.width, canvas.height);

    // Sobreposição visual das caixas UV do .json
    if (dom.optShowUvOverlay.checked && zones) {
      const sx = canvas.width / Math.max(1, texture.width);
      const sy = canvas.height / Math.max(1, texture.height);
      tCtx.save();
      tCtx.lineWidth = 1.2;
      tCtx.font = '600 9px JetBrains Mono, monospace';
      zones.forEach((z) => {
        tCtx.strokeStyle = 'rgba(239, 197, 115, 0.9)';
        tCtx.strokeRect(z.x * sx + 0.5, z.y * sy + 0.5, z.w * sx - 1, z.h * sy - 1);
        tCtx.fillStyle = 'rgba(14, 16, 20, 0.72)';
        tCtx.fillRect(z.x * sx + 2, z.y * sy + 2, 34, 12);
        tCtx.fillStyle = '#efc573';
        tCtx.fillText(`${z.x},${z.y}`, z.x * sx + 4, z.y * sy + 11);
      });
      tCtx.restore();
    }

    // Legenda dinâmica das regiões da skin
    dom.uvLegend.innerHTML = '';
    const roleLabelMap = Object.fromEntries(UV_ROLE_OPTIONS.map((o) => [o.value, o.label]));
    const pal = preset.palette;
    const roleSwatch = {
      helmet: pal.goldPrimary,
      chest: pal.goldPrimary,
      arms: pal.goldPrimary,
      horns: pal.goldShade,
      waist_legs: pal.goldPrimary,
      greaves_boots: pal.goldShade,
      cape: pal.backPrimary,
      wing_left: pal.backPrimary,
      wing_right: pal.backAccent,
      emblem: pal.secondary,
      undersuit: pal.underSuit,
      gold_plate: pal.goldPrimary,
    };

    (zones || []).forEach((z) => {
      const role = appState.imported.zoneRoleOverrides[z.id] || z.autoRole || z.role || 'gold_plate';
      const item = document.createElement('div');
      item.className = 'uv-item';
      const swColor = roleSwatch[role] || pal.goldPrimary;
      const desc = z.label || `${roleLabelMap[role] || role} (${[...(z.bones || [])].join(', ')})`;
      item.innerHTML = `
        <span class="uv-swatch" style="background:${swColor}"></span>
        <span><code>${z.x},${z.y}</code> ${desc}</span>
      `;
      dom.uvLegend.appendChild(item);
    });
  }

  function rebuildAll() {
    const preset = getActivePreset();
    const scene = isImportActive()
      ? buildSceneFromImported(appState.imported, preset)
      : buildArmorBbmodelFromPreset(preset);

    const validation = validateBbmodel(scene.bbmodel);
    appState.scene = scene;
    appState.validation = validation;

    appState.selectedNodeId = null;
    viewport.selectedCubeIds = null;
    viewport.selectedPivot = null;
    dom.hudSelectionLabel.textContent = isImportActive()
      ? `JSON ativo: ${appState.imported.parsed.fileName}`
      : 'Arraste para girar • Solte um .json aqui';

    viewport.setModel(scene, preset.palette);
    renderBoneToggles();
    renderUvZoneMapper(scene.zones);
    renderOutlinerTree();
    renderValidation(validation);
    renderJsonPreview();
    renderTexturePreview(preset, scene);

    if (isImportActive()) {
      const src = appState.imported.parsed;
      const geoCount = src.geometries?.length || 1;
      dom.importedSummary.textContent =
        `${geoCount} geometria(s) • ${validation.totalCubes} cubos • ${scene.texture.width}×${scene.texture.height}px`;
    }

    const fullJsonStr = JSON.stringify(scene.bbmodel, null, 2);
    const sizeKb = (new Blob([fullJsonStr]).size / 1024).toFixed(1);
    dom.hudPresetLabel.textContent = isImportActive()
      ? `Skin de: ${appState.imported.parsed.name}`
      : preset.name;
    dom.statBones.textContent = String(validation.totalGroups);
    dom.statCubes.textContent = String(validation.totalCubes);
    dom.statRes.textContent = `${scene.texture.width}×${scene.texture.height}`;
    dom.statSize.textContent = sizeKb;

    savePresets();
  }

  /* ==========================================================================
     10. EXPORTAÇÃO (SKIN .PNG, .BBMODEL, RECEITA .JSON E COPIAR)
     ========================================================================== */

  function downloadSkinPng() {
    if (!appState.scene) return;
    const tex = appState.scene.bbmodel.textures[0];
    const anchor = document.createElement('a');
    anchor.href = tex.source;
    anchor.download = tex.name || 'skin_armadura.png';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    showToast(`Skin "${tex.name}" (${tex.width}×${tex.height}px) baixada!`);
  }

  function downloadBbmodel() {
    if (!appState.scene || !appState.validation) return;
    if (!appState.validation.isValid) {
      showToast('Corrija os erros de validação antes de exportar.');
      return;
    }
    const preset = getActivePreset();
    const filename = normalizeFilename(preset.filename);
    const jsonString = JSON.stringify(appState.scene.bbmodel, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Arquivo "${filename}" baixado com sucesso!`);
  }

  function exportRecipeJson() {
    const p = getActivePreset();
    const recipe = {
      saintforge_recipe: true,
      name: p.name,
      palette: p.palette,
      skinStyle: p.skinStyle,
      scales: p.scales,
      backMode: p.backMode,
      hornStyle: p.hornStyle,
      pauldronStyle: p.pauldronStyle,
    };
    const filename = `${slugify(p.name)}_receita_skin.json`;
    const blob = new Blob([JSON.stringify(recipe, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Receita "${filename}" salva!`);
  }

  async function copyJsonToClipboard() {
    if (!appState.scene) return;
    const jsonString = JSON.stringify(appState.scene.bbmodel, null, 2);
    try {
      await navigator.clipboard.writeText(jsonString);
      showToast('JSON .bbmodel completo copiado!');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = jsonString;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('JSON .bbmodel copiado!');
    }
  }

  /* ==========================================================================
     11. EVENTOS DA INTERFACE E DRAG & DROP GLOBAL
     ========================================================================== */

  function bindEvents() {
    // Alternância Meu .json / Presets
    dom.modeBtnImport.addEventListener('click', () => setSourceMode('import'));
    dom.modeBtnPreset.addEventListener('click', () => setSourceMode('preset'));

    // Clique / teclado na dropzone
    dom.dropzone.addEventListener('click', () => dom.fileInput.click());
    dom.dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.fileInput.click();
      }
    });
    dom.fileInput.addEventListener('change', () => {
      if (dom.fileInput.files?.[0]) handleFileUpload(dom.fileInput.files[0]);
      dom.fileInput.value = '';
    });

    // Drag & Drop local na dropzone e global na janela inteira
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      dom.globalDropOverlay.classList.add('is-active');
      dom.dropzone.classList.add('is-dragover');
    });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) {
        dom.globalDropOverlay.classList.remove('is-active');
        dom.dropzone.classList.remove('is-dragover');
      }
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      dom.globalDropOverlay.classList.remove('is-active');
      dom.dropzone.classList.remove('is-dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFileUpload(file);
    });

    // Colar JSON inline
    dom.btnOpenPaste.addEventListener('click', () => {
      dom.pasteDrawer.classList.toggle('is-hidden');
      if (!dom.pasteDrawer.classList.contains('is-hidden')) dom.pasteInput.focus();
    });
    dom.btnCancelPaste.addEventListener('click', () => dom.pasteDrawer.classList.add('is-hidden'));
    dom.btnApplyPaste.addEventListener('click', () => {
      const txt = dom.pasteInput.value.trim();
      if (!txt) { showToast('Cole o JSON primeiro.'); return; }
      ingestJsonText(txt, 'skin_colada.geo.json');
    });

    // Exemplo .geo.json de 1 clique
    dom.btnLoadSampleGeo.addEventListener('click', () => {
      const sample = createSampleBedrockGeoJson();
      ingestJsonText(JSON.stringify(sample), 'armor_aries_divina.geo.json');
    });

    dom.btnExportRecipe.addEventListener('click', exportRecipeJson);

    // Limpar arquivo importado
    dom.btnClearImport.addEventListener('click', () => {
      appState.imported.parsed = null;
      appState.imported.zoneRoleOverrides = {};
      appState.imported.boneToggles = {};
      updateImportUiState();
      rebuildAll();
      showToast('JSON removido — exibindo preset ativo.');
    });

    dom.importedGeoSelect.addEventListener('change', () => {
      appState.imported.selectedGeoId = dom.importedGeoSelect.value;
      rebuildAll();
    });
    dom.importUvMode.addEventListener('change', () => {
      appState.imported.uvMode = dom.importUvMode.value;
      rebuildAll();
    });
    dom.importResOverride.addEventListener('change', () => {
      appState.imported.resolutionOverride = dom.importResOverride.value;
      rebuildAll();
    });
    dom.btnAutoClassifyUv.addEventListener('click', () => {
      appState.imported.zoneRoleOverrides = {};
      rebuildAll();
      showToast('Regiões UV reclassificadas automaticamente.');
    });

    // Temas rápidos de paleta
    document.querySelectorAll('.palette-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const theme = QUICK_THEMES[chip.dataset.theme];
        if (!theme) return;
        const p = getActivePreset();
        p.palette = deepCloneStatic(theme.palette);
        p.skinStyle.finish = theme.finish;
        syncControlsFromPreset();
        rebuildAll();
        showToast(`Tema "${chip.textContent.trim()}" aplicado!`);
      });
    });

    // Controles de acabamento e detalhes da pintura da skin
    dom.skinFinish.addEventListener('change', () => {
      getActivePreset().skinStyle.finish = dom.skinFinish.value;
      rebuildAll();
    });
    dom.skinShine.addEventListener('input', () => {
      const v = Number(dom.skinShine.value);
      getActivePreset().skinStyle.shine = v;
      dom.valSkinShine.textContent = `${v}%`;
      rebuildAll();
    });
    dom.skinBorder.addEventListener('input', () => {
      const v = Number(dom.skinBorder.value);
      getActivePreset().skinStyle.border = v;
      dom.valSkinBorder.textContent = `${v} px`;
      rebuildAll();
    });
    dom.skinGrain.addEventListener('input', () => {
      const v = Number(dom.skinGrain.value);
      getActivePreset().skinStyle.grain = v;
      dom.valSkinGrain.textContent = `${v}%`;
      rebuildAll();
    });
    dom.optSkinGems.addEventListener('change', () => {
      getActivePreset().skinStyle.gems = dom.optSkinGems.checked;
      rebuildAll();
    });
    dom.optWingAlpha.addEventListener('change', () => {
      getActivePreset().skinStyle.wingAlpha = dom.optWingAlpha.checked;
      rebuildAll();
    });
    dom.optSkinRivets.addEventListener('change', () => {
      getActivePreset().skinStyle.rivets = dom.optSkinRivets.checked;
      rebuildAll();
    });
    dom.optHornRibs.addEventListener('change', () => {
      getActivePreset().skinStyle.hornRibs = dom.optHornRibs.checked;
      rebuildAll();
    });

    // Presets
    dom.presetSelect.addEventListener('change', () => {
      appState.activePresetId = dom.presetSelect.value;
      syncControlsFromPreset();
      rebuildAll();
    });
    dom.btnAddPreset.addEventListener('click', () => {
      const idx = appState.presets.length + 1;
      const np = deepCloneStatic(DEFAULT_PRESETS[2]);
      np.id = `custom_${Date.now()}`;
      np.builtin = false;
      np.name = `Nova Armadura #${idx}`;
      np.filename = `nova_armadura_${idx}.bbmodel`;
      np.modelIdentifier = `geometry.armor.nova_armadura_${idx}`;
      appState.presets.push(np);
      appState.activePresetId = np.id;
      renderPresetSelector();
      syncControlsFromPreset();
      rebuildAll();
      showToast(`Preset "${np.name}" criado!`);
    });
    dom.btnDuplicatePreset.addEventListener('click', () => {
      const active = getActivePreset();
      const copy = deepCloneStatic(active);
      copy.id = `dup_${Date.now()}`;
      copy.builtin = false;
      copy.name = `${active.name} (Cópia)`;
      copy.filename = `${slugify(copy.name)}.bbmodel`;
      copy.modelIdentifier = `geometry.armor.${slugify(copy.name)}`;
      appState.presets.push(copy);
      appState.activePresetId = copy.id;
      renderPresetSelector();
      syncControlsFromPreset();
      rebuildAll();
      showToast(`Preset duplicado como "${copy.name}".`);
    });
    dom.btnDeletePreset.addEventListener('click', () => {
      if (appState.presets.length <= 1) return;
      const active = getActivePreset();
      appState.presets = appState.presets.filter((p) => p.id !== active.id);
      appState.activePresetId = appState.presets[0].id;
      renderPresetSelector();
      syncControlsFromPreset();
      rebuildAll();
      showToast(`Preset "${active.name}" removido.`);
    });

    dom.presetNameInput.addEventListener('input', () => {
      const p = getActivePreset();
      p.name = dom.presetNameInput.value || 'Armadura sem nome';
      const opt = dom.presetSelect.querySelector(`option[value="${p.id}"]`);
      if (opt) opt.textContent = p.name;
      if (!isImportActive()) dom.hudPresetLabel.textContent = p.name;
      savePresets();
    });
    dom.outputFilename.addEventListener('input', () => {
      getActivePreset().filename = dom.outputFilename.value;
      rebuildAll();
    });
    dom.modelIdentifier.addEventListener('input', () => {
      getActivePreset().modelIdentifier = dom.modelIdentifier.value;
      rebuildAll();
    });
    dom.textureResolution.addEventListener('change', () => {
      getActivePreset().resolution = Number(dom.textureResolution.value);
      rebuildAll();
    });
    dom.backAccessoryMode.addEventListener('change', () => {
      getActivePreset().backMode = dom.backAccessoryMode.value;
      rebuildAll();
    });
    dom.hornStyle.addEventListener('change', () => {
      getActivePreset().hornStyle = dom.hornStyle.value;
      rebuildAll();
    });
    dom.pauldronStyle.addEventListener('change', () => {
      getActivePreset().pauldronStyle = dom.pauldronStyle.value;
      rebuildAll();
    });

    // Cores individuais
    Object.keys(dom.colors).forEach((key) => {
      dom.colors[key].addEventListener('input', () => {
        const val = dom.colors[key].value;
        getActivePreset().palette[key] = val;
        dom.hexLabels[key].textContent = val.toUpperCase();
        rebuildAll();
      });
    });
    dom.btnResetPalette.addEventListener('click', () => {
      const active = getActivePreset();
      const base = DEFAULT_PRESETS.find((d) => d.id === active.id) || DEFAULT_PRESETS[0];
      active.palette = deepCloneStatic(base.palette);
      active.skinStyle = deepCloneStatic(base.skinStyle);
      syncControlsFromPreset();
      rebuildAll();
      showToast('Paleta e estilo restaurados.');
    });

    // Sliders de escala
    Object.keys(dom.scales).forEach((key) => {
      dom.scales[key].addEventListener('input', () => {
        const val = Number(dom.scales[key].value);
        getActivePreset().scales[key] = val;
        dom.scaleVals[key].textContent = `${val.toFixed(2)}×`;
        rebuildAll();
      });
    });
    dom.btnResetScales.addEventListener('click', () => {
      const active = getActivePreset();
      const base = DEFAULT_PRESETS.find((d) => d.id === active.id) || DEFAULT_PRESETS[0];
      active.scales = deepCloneStatic(base.scales);
      syncControlsFromPreset();
      rebuildAll();
      showToast('Proporções restauradas.');
    });

    // Câmera e Viewport
    document.querySelectorAll('.cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        viewport.setCameraPreset(btn.dataset.cam);
      });
    });
    dom.optShowSteve.addEventListener('change', () => { viewport.showSteve = dom.optShowSteve.checked; viewport.render(); });
    dom.optShowWireframe.addEventListener('change', () => { viewport.showWireframe = dom.optShowWireframe.checked; viewport.render(); });
    dom.optShowBones.addEventListener('change', () => { viewport.showBones = dom.optShowBones.checked; viewport.render(); });
    dom.optAutorotate.addEventListener('change', () => { viewport.autoRotate = dom.optAutorotate.checked; });

    const updateZoomBtn = () => { dom.btnZoomReset.textContent = `${Math.round(viewport.zoom * 100)}%`; };
    viewport.onZoomChange = updateZoomBtn;
    dom.btnZoomIn.addEventListener('click', () => { viewport.zoom = clamp(viewport.zoom * 1.15, 0.55, 2.4); updateZoomBtn(); viewport.render(); });
    dom.btnZoomOut.addEventListener('click', () => { viewport.zoom = clamp(viewport.zoom * 0.87, 0.55, 2.4); updateZoomBtn(); viewport.render(); });
    dom.btnZoomReset.addEventListener('click', () => {
      viewport.zoom = 1.0;
      viewport.setCameraPreset('iso');
      document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.cam === 'iso'));
      updateZoomBtn();
    });

    // Abas do Inspetor
    document.querySelectorAll('.tab-btn').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          const active = b.dataset.tab === target;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('.tab-panel').forEach((panel) => {
          panel.classList.toggle('is-active', panel.id === `tab-panel-${target}`);
        });
      });
    });

    dom.validationBadge.addEventListener('click', () => document.getElementById('tab-btn-outliner').click());
    dom.btnClearSelection.addEventListener('click', () => {
      appState.selectedNodeId = null;
      viewport.selectedCubeIds = null;
      viewport.selectedPivot = null;
      dom.hudSelectionLabel.textContent = 'Arraste para girar • Solte um .json aqui';
      viewport.render();
      renderOutlinerTree();
    });

    dom.optFullBase64.addEventListener('change', renderJsonPreview);
    dom.optShowUvOverlay.addEventListener('change', () => {
      if (appState.scene) renderTexturePreview(getActivePreset(), appState.scene);
    });
    dom.btnCopyJson.addEventListener('click', copyJsonToClipboard);
    dom.btnDownloadBbmodel.addEventListener('click', downloadBbmodel);
    dom.btnDownloadSkinTop.addEventListener('click', downloadSkinPng);
    dom.btnDownloadPng.addEventListener('click', downloadSkinPng);
  }

  function startRenderLoop() {
    let lastTime = performance.now();
    const tick = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      if (viewport.autoRotate && !viewport.dragging) {
        viewport.yaw += dt * 0.65;
        viewport.render();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ==========================================================================
     INICIALIZAÇÃO
     ========================================================================== */
  loadPresets();
  renderPresetSelector();
  syncControlsFromPreset();
  updateImportUiState();
  bindEvents();
  rebuildAll();
  startRenderLoop();
})();

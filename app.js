/**
 * ============================================================================
 * SaintForge Studio — Gerador de .bbmodel para Armaduras Minecraft Bedrock
 * ============================================================================
 * Arquitetura em JavaScript puro (sem dependências externas):
 *   1. Constantes e Presets iniciais (Áries Divina, Áries Ouro, Base Editável)
 *   2. Utilitários matemáticos, de cores e UUID v4
 *   3. Gerador procedural de Textura PNG (64x64 / NxN) em Base64 via <canvas>
 *   4. Construtor de geometria hierárquica compatível com Blockbench (.bbmodel)
 *   5. Validador estrutural da especificação Bedrock + Box UV
 *   6. Renderizador 3D interativo em Canvas 2D (projeção ortogonal/isométrica)
 *   7. Controlador de interface, Outliner, Prévia JSON e Exportação via Blob
 *
 * Convenção de coordenadas internas do Blockbench (formato "bedrock"):
 *   - Frente do modelo (Norte) = -Z | Costas (Sul) = +Z | Cima = +Y
 *   - rightArm fica em +X (origin [5, 22, 0]) | leftArm fica em -X (origin [-5, 22, 0])
 *   - Ao exportar para .geo.json no Blockbench, o próprio Blockbench inverte o eixo X.
 * ============================================================================
 */

(() => {
  'use strict';

  /* ==========================================================================
     1. PRESETS INICIAIS E CONFIGURAÇÕES PADRÃO
     (Fácil de estender: adicione novos objetos em DEFAULT_PRESETS)
     ========================================================================== */

  const STORAGE_KEY = 'saintforge_bbmodel_presets_v1';

  /**
   * Presets embutidos de armaduras de Saint Seiya / Bedrock.
   * Cada preset contém parâmetros completos de aparência, proporções e ossos.
   */
  const DEFAULT_PRESETS = [
    {
      id: 'aries_divina',
      builtin: true,
      name: 'Áries — Armadura Divina',
      filename: 'aries_armadura_divina.bbmodel',
      modelIdentifier: 'geometry.armor.aries_divina',
      resolution: 64,
      backMode: 'wings', // 'wings' | 'cape' | 'both' | 'none'
      hornStyle: 'aries_spiral', // 'aries_spiral' | 'royal_swept' | 'minimal_crest'
      pauldronStyle: 'divine_layered', // 'divine_layered' | 'classic_gold' | 'sleek_plate'
      palette: {
        goldPrimary: '#f0c451',
        goldShade: '#a6741e',
        secondary: '#45c8d6',
        underSuit: '#252b3d',
        backPrimary: '#f7e9b7',
        backAccent: '#d69c32',
      },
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
      palette: {
        goldPrimary: '#e2ae3b',
        goldShade: '#8f5f14',
        secondary: '#c9433b',
        underSuit: '#1f232e',
        backPrimary: '#f2f4f8',
        backAccent: '#c4cbd8',
      },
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
      palette: {
        goldPrimary: '#c6cdd8',
        goldShade: '#707989',
        secondary: '#4c88e0',
        underSuit: '#20242c',
        backPrimary: '#e5e9f0',
        backAccent: '#9aa4b5',
      },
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

  /**
   * Pivôs oficiais do esqueleto humanoide de armadura no Blockbench (Bedrock).
   */
  const BEDROCK_BONE_PIVOTS = {
    head: [0, 24, 0],
    body: [0, 24, 0],
    rightArm: [5, 22, 0],
    leftArm: [-5, 22, 0],
    rightLeg: [1.9, 12, 0],
    leftLeg: [-1.9, 12, 0],
  };

  /**
   * Silhueta de referência do jogador padrão (Steve) usada apenas na prévia 3D.
   */
  const STEVE_REFERENCE_CUBES = [
    { name: 'steve_head', from: [-4, 24, -4], to: [4, 32, 4] },
    { name: 'steve_body', from: [-4, 12, -2], to: [4, 24, 2] },
    { name: 'steve_rightArm', from: [4, 12, -2], to: [8, 24, 2] },
    { name: 'steve_leftArm', from: [-8, 12, -2], to: [-4, 24, 2] },
    { name: 'steve_rightLeg', from: [0, 0, -2], to: [4, 12, 2] },
    { name: 'steve_leftLeg', from: [-4, 0, -2], to: [0, 12, 2] },
  ];

  /* ==========================================================================
     2. UTILITÁRIOS (UUID, MATEMÁTICA, CORES E SANITIZAÇÃO)
     ========================================================================== */

  /** Gera um UUID v4 válido exigido pelo formato .bbmodel do Blockbench. */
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

  /** Arredonda valores numéricos para 2 casas decimais evitando ruído de ponto flutuante. */
  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /** Garante que um valor fique dentro de [min, max]. */
  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  /** Faz cópia profunda segura de objetos simples de preset. */
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /** Converte cor hexadecimal (#RRGGBB) para { r, g, b }. */
  function hexToRgb(hex) {
    const clean = (hex || '#d8a548').replace('#', '').trim();
    const num = parseInt(clean.length === 3
      ? clean.split('').map((ch) => ch + ch).join('')
      : clean.padEnd(6, '0').slice(0, 6), 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  /** Ajusta brilho de uma cor RGB por fator (ex.: 1.2 clareia, 0.75 escurece). */
  function shadeRgb(rgb, factor) {
    return {
      r: clamp(Math.round(rgb.r * factor), 0, 255),
      g: clamp(Math.round(rgb.g * factor), 0, 255),
      b: clamp(Math.round(rgb.b * factor), 0, 255),
    };
  }

  /** Converte { r, g, b } para string CSS rgb(). */
  function rgbCss(rgb, alpha = 1) {
    if (alpha < 1) {
      return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
    }
    return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  }

  /** Gera slug seguro para nomes de arquivo e identificadores Bedrock. */
  function slugify(str) {
    return (str || 'armadura')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'armadura';
  }

  /** Garante extensão .bbmodel no nome do arquivo de saída. */
  function normalizeFilename(name) {
    const trimmed = (name || 'armadura.bbmodel').trim().replace(/[\\/:*?"<>|]+/g, '_');
    return trimmed.toLowerCase().endsWith('.bbmodel') ? trimmed : `${trimmed}.bbmodel`;
  }

  /* ==========================================================================
     3. GERADOR PROCEDURAL DE TEXTURA PNG EM BASE64 (<canvas>)
     ========================================================================== */

  /**
   * Mapeamento das 5 zonas de material no atlas (referência base 64x64).
   * Ao aumentar para 128x128 ou reduzir para 32x32, todas as coordenadas escalam.
   */
  const TEXTURE_ZONES_64 = {
    gold: { x: 0, y: 0, w: 32, h: 32 },
    shade: { x: 32, y: 0, w: 32, h: 32 },
    secondary: { x: 0, y: 32, w: 32, h: 16 },
    undersuit: { x: 32, y: 32, w: 32, h: 16 },
    backPrimary: { x: 0, y: 48, w: 32, h: 16 },
    backAccent: { x: 32, y: 48, w: 32, h: 16 },
  };

  /**
   * Gera a textura PNG em um <canvas> offscreen com texturização metálica,
   * bordas gravadas, sulcos de chifre, malha interna e dobras/penas de capa/asas.
   *
   * @param {Object} config Configuração do preset ativo.
   * @returns {{ canvas: HTMLCanvasElement, dataUrl: string, width: number, height: number }}
   */
  function generateTextureAtlas(config) {
    const res = Number(config.resolution) || 64;
    const scale = res / 64;
    const canvas = document.createElement('canvas');
    canvas.width = res;
    canvas.height = res;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const pal = config.palette;
    const cGold = hexToRgb(pal.goldPrimary);
    const cShade = hexToRgb(pal.goldShade);
    const cSec = hexToRgb(pal.secondary);
    const cUnder = hexToRgb(pal.underSuit);
    const cBack = hexToRgb(pal.backPrimary);
    const cBackAcc = hexToRgb(pal.backAccent);

    // Helper para pintar pixel em coordenadas da grade base 64x64
    const px = (x, y, w, h, rgb) => {
      ctx.fillStyle = rgbCss(rgb);
      ctx.fillRect(
        Math.round(x * scale),
        Math.round(y * scale),
        Math.max(1, Math.round(w * scale)),
        Math.max(1, Math.round(h * scale))
      );
    };

    // --- ZONA 1: Ouro Principal (0,0 .. 32,32) com brilho metálico e frisos ---
    px(0, 0, 32, 32, cGold);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        // Gradiente metálico diagonal suave + microvariação pixel-art
        const band = Math.sin((x * 0.35 + y * 0.45)) * 0.08;
        const grain = (((x * 17 + y * 31) % 7) - 3) * 0.015;
        let factor = 1 + band + grain;

        // Reflexos especulares horizontais característicos de metal polido
        if (y % 8 === 1 || y % 8 === 2) factor += 0.12;
        if (y % 8 === 7) factor -= 0.14;
        // Moldura e rebites sutis nas placas
        if (x === 0 || y === 0 || x === 31 || y === 31) factor -= 0.22;
        else if (x === 1 || y === 1) factor += 0.18;

        px(x, y, 1, 1, shadeRgb(cGold, factor));
      }
    }

    // --- ZONA 2: Ouro Sombra / Chifres / Bordas (32,0 .. 64,32) ---
    px(32, 0, 32, 32, cShade);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        // Estrias aneladas para dar relevo realista nos chifres e molduras
        const rib = y % 3 === 0 ? 1.18 : y % 3 === 2 ? 0.8 : 1.0;
        const sideBevel = (x === 0 || x === 31) ? 0.78 : (x === 2 ? 1.14 : 1.0);
        px(32 + x, y, 1, 1, shadeRgb(cShade, rib * sideBevel));
      }
    }

    // --- ZONA 3: Detalhes Secundários e Gemas (0,32 .. 32,48) ---
    px(0, 32, 32, 16, cSec);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 32; x++) {
        const facet = ((x + y) % 5 === 0) ? 1.24 : ((x - y + 32) % 4 === 0 ? 0.86 : 1.0);
        const edge = (x === 0 || y === 0 || x === 31 || y === 15) ? 0.72 : 1.0;
        px(x, 32 + y, 1, 1, shadeRgb(cSec, facet * edge));
      }
    }

    // --- ZONA 4: Sub-traje / Articulações (32,32 .. 64,48) ---
    px(32, 32, 32, 16, cUnder);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 32; x++) {
        // Textura entrelaçada tipo cota de malha / tecido tático
        const weave = (x + y) % 2 === 0 ? 1.12 : 0.86;
        const seam = y % 4 === 0 ? 0.92 : 1.0;
        px(32 + x, 32 + y, 1, 1, shadeRgb(cUnder, weave * seam));
      }
    }

    // --- ZONA 5A: Capa Branca ou Plumas Principais das Asas (0,48 .. 32,64) ---
    px(0, 48, 32, 16, cBack);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 32; x++) {
        // Dobras verticais de tecido (capa) / filamentos luminosos (asas)
        const fold = Math.sin(x * 0.75) * 0.08;
        const featherLine = (x % 4 === 0) ? -0.06 : 0.03;
        const hem = y >= 14 ? -0.14 : 0;
        px(x, 48 + y, 1, 1, shadeRgb(cBack, 1 + fold + featherLine + hem));
      }
    }

    // --- ZONA 5B: Detalhes/Nervuras das Asas ou Borda da Capa (32,48 .. 64,64) ---
    px(32, 48, 32, 16, cBackAcc);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 32; x++) {
        const sheen = (y % 4 === 1) ? 1.15 : (y % 4 === 3 ? 0.85 : 1.0);
        const ridge = (x % 3 === 0) ? 1.08 : 0.95;
        px(32 + x, 48 + y, 1, 1, shadeRgb(cBackAcc, sheen * ridge));
      }
    }

    return {
      canvas,
      dataUrl: canvas.toDataURL('image/png'),
      width: res,
      height: res,
    };
  }

  /* ==========================================================================
     4. CONSTRUTOR DO MODELO .BBMODEL (BEDROCK + BOX UV + OUTLINER HIERÁRQUICO)
     ========================================================================== */

  /**
   * Calcula as coordenadas UV de cada face no padrão Box UV do Blockbench/Bedrock.
   *
   * @param {number[]} uvOffset [u, v] na textura
   * @param {number} w Largura do cubo (X)
   * @param {number} h Altura do cubo (Y)
   * @param {number} d Profundidade do cubo (Z)
   * @returns {Object} Objeto faces compatível com Blockbench .bbmodel
   */
  function computeBoxUvFaces(uvOffset, w, h, d) {
    const [u, v] = uvOffset;
    const iw = Math.max(1, Math.floor(w));
    const ih = Math.max(1, Math.floor(h));
    const id = Math.max(1, Math.floor(d));

    return {
      north: { uv: [u + id, v + id, u + id + iw, v + id + ih], texture: 0 },
      east:  { uv: [u, v + id, u + id, v + id + ih], texture: 0 },
      south: { uv: [u + id + iw + id, v + id, u + id + iw + id + iw, v + id + ih], texture: 0 },
      west:  { uv: [u + id + iw, v + id, u + id + iw + id, v + id + ih], texture: 0 },
      up:    { uv: [u + id + iw, v + id, u + id, v], texture: 0 },
      down:  { uv: [u + id + iw + iw, v, u + id + iw, v + id], texture: 0 },
    };
  }

  /**
   * Seleciona um uv_offset seguro dentro da zona de material da textura.
   * Garante que mesmo cubos grandes nunca ultrapassem os limites da resolução.
   */
  function pickMaterialUvOffset(materialKey, w, h, d, resolution) {
    const scale = resolution / 64;
    const zone = TEXTURE_ZONES_64[materialKey] || TEXTURE_ZONES_64.gold;
    const zx = Math.round(zone.x * scale);
    const zy = Math.round(zone.y * scale);
    const zw = Math.round(zone.w * scale);
    const zh = Math.round(zone.h * scale);

    const iw = Math.max(1, Math.floor(w));
    const ih = Math.max(1, Math.floor(h));
    const id = Math.max(1, Math.floor(d));
    const uvBoxW = 2 * (iw + id);
    const uvBoxH = id + ih;

    // Mantém dentro da zona quando cabe; caso contrário ajusta com segurança dentro do atlas
    const maxU = Math.max(0, resolution - uvBoxW);
    const maxV = Math.max(0, resolution - uvBoxH);
    const u = clamp(zx + (uvBoxW < zw ? Math.floor((zw - uvBoxW) * 0.2) : 0), 0, maxU);
    const v = clamp(zy + (uvBoxH < zh ? Math.floor((zh - uvBoxH) * 0.2) : 0), 0, maxV);
    return [u, v];
  }

  /**
   * Constrói o objeto JSON completo no formato oficial .bbmodel do Blockbench,
   * junto com metadados auxiliares para o renderizador 3D do navegador.
   *
   * @param {Object} config Configuração atual do preset editável
   * @returns {{ bbmodel: Object, texture: Object, previewMeta: Map<string, Object>, boneElementMap: Map<string, Set<string>> }}
   */
  function buildArmorBbmodel(config) {
    const resolution = Number(config.resolution) || 64;
    const texture = generateTextureAtlas(config);
    const elements = [];
    const outliner = [];
    const previewMeta = new Map(); // uuid -> { material, boneRoot, groupId }

    const sGlobal = Number(config.scales.global) || 1;
    const sHelmHorns = Number(config.scales.helmHorns) || 1;
    const sChest = Number(config.scales.chestDepth) || 1;
    const sPauldrons = Number(config.scales.pauldrons) || 1;
    const sPauldronHorns = Number(config.scales.pauldronHorns);
    const sBack = Number(config.scales.back) || 1;
    const sLimbs = Number(config.scales.limbs) || 1;

    // Mapeia material -> cor de exibição no Blockbench (índices 0..7)
    const MATERIAL_BB_COLOR = {
      gold: 1,        // Amarelo / Ouro
      shade: 2,       // Laranja / Bronze
      secondary: 4,   // Ciano / Gema
      undersuit: 6,   // Azul escuro
      backPrimary: 0, // Claro / Branco
      backAccent: 1,  // Ouro
    };

    /**
     * Cria um cubo padronizado do Blockbench e o registra em `elements`.
     * A escala global é aplicada em torno de `anchorPivot` para manter as
     * articulações perfeitamente alinhadas ao corpo do jogador Bedrock.
     */
    function addCube({
      name,
      from,
      to,
      origin,
      rotation = [0, 0, 0],
      material = 'gold',
      inflate = 0,
      anchorPivot = [0, 16, 0],
      boneRoot = 'body',
      groupId = '',
    }) {
      // Escala proporcional mantendo o cubo ancorado no pivô do osso
      const scalePt = (pt) => [
        round2(anchorPivot[0] + (pt[0] - anchorPivot[0]) * sGlobal),
        round2(anchorPivot[1] + (pt[1] - anchorPivot[1]) * sGlobal),
        round2(anchorPivot[2] + (pt[2] - anchorPivot[2]) * sGlobal),
      ];

      const f = scalePt(from);
      const t = scalePt(to);
      // Garante from < to em todos os eixos (requisito rígido do Blockbench)
      const normFrom = [Math.min(f[0], t[0]), Math.min(f[1], t[1]), Math.min(f[2], t[2])];
      const normTo = [
        Math.max(f[0], t[0], normFrom[0] + 0.1),
        Math.max(f[1], t[1], normFrom[1] + 0.1),
        Math.max(f[2], t[2], normFrom[2] + 0.1),
      ];

      const pivot = origin
        ? scalePt(origin)
        : [
            round2((normFrom[0] + normTo[0]) / 2),
            round2((normFrom[1] + normTo[1]) / 2),
            round2((normFrom[2] + normTo[2]) / 2),
          ];

      const w = round2(normTo[0] - normFrom[0]);
      const h = round2(normTo[1] - normFrom[1]);
      const d = round2(normTo[2] - normFrom[2]);
      const uvOffset = pickMaterialUvOffset(material, w, h, d, resolution);
      const uuid = generateUUID();

      const cube = {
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
      };

      elements.push(cube);
      previewMeta.set(uuid, { material, boneRoot, groupId });
      return uuid;
    }

    /**
     * Cria um grupo/osso do Outliner compatível com Blockbench (.bbmodel).
     */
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

    /* ------------------------------------------------------------------------
       OSSO 1: HEAD (Elmo + Subgrupos simétricos de chifres em arco)
       ------------------------------------------------------------------------ */
    if (config.bones.head) {
      const pHead = BEDROCK_BONE_PIVOTS.head;
      const headChildren = [];

      // Faixa frontal do diadema / elmo
      headChildren.push(
        addCube({
          name: 'helm_brow_front',
          from: [-4.5, 29.8, -4.7],
          to: [4.5, 31.8, -3.7],
          origin: pHead,
          material: 'gold',
          anchorPivot: pHead,
          boneRoot: 'head',
          groupId: 'head',
        }),
        addCube({
          name: 'helm_crown_cap',
          from: [-4.4, 31.4, -4.3],
          to: [4.4, 32.6, 4.4],
          origin: pHead,
          material: 'gold',
          anchorPivot: pHead,
          boneRoot: 'head',
          groupId: 'head',
        }),
        addCube({
          name: 'helm_back_guard',
          from: [-4.4, 26.8, 3.6],
          to: [4.4, 31.6, 4.6],
          origin: pHead,
          material: 'shade',
          anchorPivot: pHead,
          boneRoot: 'head',
          groupId: 'head',
        }),
        addCube({
          name: 'helm_forehead_crest',
          from: [-1.1, 30.2, -5.2],
          to: [1.1, 33.4, -4.2],
          origin: [0, 31.2, -4.6],
          rotation: [-10, 0, 0],
          material: 'gold',
          anchorPivot: pHead,
          boneRoot: 'head',
          groupId: 'head',
        }),
        addCube({
          name: 'helm_forehead_gem',
          from: [-0.6, 30.6, -5.45],
          to: [0.6, 31.8, -4.7],
          origin: [0, 31.2, -5.0],
          material: 'secondary',
          anchorPivot: pHead,
          boneRoot: 'head',
          groupId: 'head',
        }),
        // Protetores laterais de têmpora/bochecha
        addCube({
          name: 'helm_cheek_left',
          from: [-4.7, 26.2, -4.4],
          to: [-3.8, 30.6, 3.8],
          origin: pHead,
          material: 'gold',
          anchorPivot: pHead,
          boneRoot: 'head',
          groupId: 'head',
        }),
        addCube({
          name: 'helm_cheek_right',
          from: [3.8, 26.2, -4.4],
          to: [4.7, 30.6, 3.8],
          origin: pHead,
          material: 'gold',
          anchorPivot: pHead,
          boneRoot: 'head',
          groupId: 'head',
        })
      );

      // Crista superior extra para estilos mais ornamentados
      if (config.hornStyle !== 'minimal_crest') {
        headChildren.push(
          addCube({
            name: 'helm_dorsal_ridge',
            from: [-0.7, 32.4, -3.5],
            to: [0.7, 33.5, 4.2],
            origin: [0, 32.8, 0],
            material: 'shade',
            anchorPivot: pHead,
            boneRoot: 'head',
            groupId: 'head',
          })
        );
      }

      /**
       * Construtor de chifre em arco simétrico (esquerdo = -1 em X, direito = +1 em X).
       * Usa 5 segmentos curvos rotacionados em cadeia para formar o arco de Áries.
       */
      function buildHelmHornSubgroup(sideSign, sideName) {
        const hornGroupName = `helm_horn_${sideName}`;
        const pivot = [sideSign * 4.4, 29.8, -1.2];
        const segs = [];
        const hs = sHelmHorns;

        if (config.hornStyle === 'aries_spiral') {
          // 5 segmentos em espiral clássica de Áries (sai lateralmente, arqueia p/ trás, desce e curva p/ frente)
          const spiralDefs = [
            { name: 'base',  x: 4.3,           y: 29.6,            z: -1.6,          sx: 1.9 * hs, sy: 1.9 * hs, sz: 1.9 * hs, rot: [-14, sideSign * -18, sideSign * 18], mat: 'gold' },
            { name: 'arch1', x: 5.2 + 0.9 * hs, y: 30.2 + 0.9 * hs, z: -0.2 + 0.5 * hs, sx: 1.7 * hs, sy: 1.7 * hs, sz: 2.3 * hs, rot: [-26, sideSign * -22, sideSign * 34], mat: 'shade' },
            { name: 'arch2', x: 5.9 + 1.5 * hs, y: 29.5 + 1.2 * hs, z: 1.6 + 1.1 * hs,  sx: 1.5 * hs, sy: 1.6 * hs, sz: 2.4 * hs, rot: [-58, sideSign * -12, sideSign * 20], mat: 'gold' },
            { name: 'curve', x: 6.1 + 1.6 * hs, y: 27.6 + 0.4 * hs, z: 2.2 + 1.2 * hs,  sx: 1.3 * hs, sy: 2.1 * hs, sz: 1.4 * hs, rot: [22, sideSign * 14, sideSign * -12], mat: 'shade' },
            { name: 'tip',   x: 5.6 + 1.3 * hs, y: 26.3 - 0.1 * hs, z: 0.7 + 0.5 * hs,  sx: 1.0 * hs, sy: 1.1 * hs, sz: 2.1 * hs, rot: [16, sideSign * 26, sideSign * -18], mat: 'gold' },
          ];

          spiralDefs.forEach((seg) => {
            const cx = sideSign * seg.x;
            const cy = seg.y;
            const cz = seg.z;
            segs.push(
              addCube({
                name: `horn_${sideName}_${seg.name}`,
                from: [cx - seg.sx / 2, cy - seg.sy / 2, cz - seg.sz / 2],
                to: [cx + seg.sx / 2, cy + seg.sy / 2, cz + seg.sz / 2],
                origin: [cx, cy, cz],
                rotation: seg.rot,
                material: seg.mat,
                anchorPivot: pHead,
                boneRoot: 'head',
                groupId: hornGroupName,
              })
            );
          });
        } else if (config.hornStyle === 'royal_swept') {
          // Chifres reais elevados varrendo para cima e para trás
          const sweptDefs = [
            { name: 'root', x: 4.3,            y: 30.2,            z: -2.0, sx: 1.5 * hs, sy: 1.6 * hs, sz: 1.7 * hs, rot: [20, sideSign * -16, sideSign * 24], mat: 'gold' },
            { name: 'mid',  x: 5.0 + 0.8 * hs, y: 31.8 + 1.2 * hs, z: -0.6, sx: 1.3 * hs, sy: 2.4 * hs, sz: 1.4 * hs, rot: [36, sideSign * -12, sideSign * 28], mat: 'shade' },
            { name: 'tip',  x: 5.6 + 1.4 * hs, y: 33.4 + 2.3 * hs, z: 1.0,  sx: 0.9 * hs, sy: 2.3 * hs, sz: 1.0 * hs, rot: [48, sideSign * -8, sideSign * 22],  mat: 'gold' },
          ];
          sweptDefs.forEach((seg) => {
            const cx = sideSign * seg.x;
            segs.push(
              addCube({
                name: `horn_${sideName}_${seg.name}`,
                from: [cx - seg.sx / 2, seg.y - seg.sy / 2, seg.z - seg.sz / 2],
                to: [cx + seg.sx / 2, seg.y + seg.sy / 2, seg.z + seg.sz / 2],
                origin: [cx, seg.y, seg.z],
                rotation: seg.rot,
                material: seg.mat,
                anchorPivot: pHead,
                boneRoot: 'head',
                groupId: hornGroupName,
              })
            );
          });
        } else {
          // Diadema compacto com aletas laterais simétricas
          const wingDefs = [
            { name: 'fin_base', x: 4.4,            y: 30.2,            z: -2.2, sx: 1.1 * hs, sy: 1.4 * hs, sz: 2.2 * hs, rot: [12, sideSign * -14, sideSign * 16], mat: 'gold' },
            { name: 'fin_tip',  x: 4.9 + 0.5 * hs, y: 31.2 + 0.7 * hs, z: -0.4, sx: 0.8 * hs, sy: 1.1 * hs, sz: 2.4 * hs, rot: [22, sideSign * -10, sideSign * 18], mat: 'secondary' },
          ];
          wingDefs.forEach((seg) => {
            const cx = sideSign * seg.x;
            segs.push(
              addCube({
                name: `horn_${sideName}_${seg.name}`,
                from: [cx - seg.sx / 2, seg.y - seg.sy / 2, seg.z - seg.sz / 2],
                to: [cx + seg.sx / 2, seg.y + seg.sy / 2, seg.z + seg.sz / 2],
                origin: [cx, seg.y, seg.z],
                rotation: seg.rot,
                material: seg.mat,
                anchorPivot: pHead,
                boneRoot: 'head',
                groupId: hornGroupName,
              })
            );
          });
        }

        return createGroup(hornGroupName, pivot, 2, segs);
      }

      headChildren.push(
        buildHelmHornSubgroup(-1, 'left'),
        buildHelmHornSubgroup(1, 'right')
      );

      outliner.push(createGroup('head', pHead, 1, headChildren));
    }

    /* ------------------------------------------------------------------------
       OSSO 2: BODY (Peitoral em camadas, cintura, abas + Asas ou Capa)
       ------------------------------------------------------------------------ */
    if (config.bones.body) {
      const pBody = BEDROCK_BONE_PIVOTS.body;
      const bodyChildren = [];
      const cd = sChest;

      // Subgrupo 2.1: Peitoral em camadas
      const chestCubes = [
        // Couraça base envolvendo o tronco
        addCube({
          name: 'chest_core_cuirass',
          from: [-4.4, 15.2, -2.5 * cd],
          to: [4.4, 23.8, 2.5 * cd],
          origin: pBody,
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
        // Placas peitorais esculpidas (esquerda e direita)
        addCube({
          name: 'chest_pectoral_left',
          from: [-4.0, 18.4, -3.25 * cd],
          to: [-0.3, 22.9, -2.0 * cd],
          origin: [-2.1, 20.6, -2.6 * cd],
          rotation: [-6, 7, 0],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
        addCube({
          name: 'chest_pectoral_right',
          from: [0.3, 18.4, -3.25 * cd],
          to: [4.0, 22.9, -2.0 * cd],
          origin: [2.1, 20.6, -2.6 * cd],
          rotation: [-6, -7, 0],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
        // Emblema central do esterno + gema
        addCube({
          name: 'chest_sternum_frame',
          from: [-1.2, 18.0, -3.45 * cd],
          to: [1.2, 22.2, -2.4 * cd],
          origin: [0, 20.1, -2.9 * cd],
          material: 'shade',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
        addCube({
          name: 'chest_sternum_gem',
          from: [-0.7, 19.3, -3.7 * cd],
          to: [0.7, 21.1, -2.9 * cd],
          origin: [0, 20.2, -3.3 * cd],
          material: 'secondary',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
        // Gola / gorjal frontal e traseiro
        addCube({
          name: 'chest_gorget_front',
          from: [-3.6, 23.0, -3.0 * cd],
          to: [3.6, 24.5, -1.7 * cd],
          origin: [0, 23.6, -2.4 * cd],
          rotation: [12, 0, 0],
          material: 'shade',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
        addCube({
          name: 'chest_gorget_back',
          from: [-3.8, 23.0, 1.7 * cd],
          to: [3.8, 24.8, 2.9 * cd],
          origin: [0, 23.8, 2.3 * cd],
          rotation: [-10, 0, 0],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
        // Placa dorsal em relevo
        addCube({
          name: 'chest_back_plate',
          from: [-3.5, 16.4, 2.1 * cd],
          to: [3.5, 23.0, 3.0 * cd],
          origin: [0, 19.7, 2.5 * cd],
          material: 'shade',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'chest_layered',
        }),
      ];
      bodyChildren.push(createGroup('chest_layered', [0, 20, 0], 1, chestCubes));

      // Subgrupo 2.2: Cintura e abdômen articulado
      const waistCubes = [
        addCube({
          name: 'abdomen_undersuit',
          from: [-4.15, 12.2, -2.25 * cd],
          to: [4.15, 15.5, 2.25 * cd],
          origin: [0, 13.8, 0],
          material: 'undersuit',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_belt',
        }),
        addCube({
          name: 'abdomen_plate_front',
          from: [-3.3, 13.6, -2.75 * cd],
          to: [3.3, 16.0, -1.8 * cd],
          origin: [0, 14.8, -2.2 * cd],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_belt',
        }),
        addCube({
          name: 'waist_belt_band',
          from: [-4.55, 11.8, -2.7 * cd],
          to: [4.55, 13.8, 2.7 * cd],
          origin: [0, 12.8, 0],
          material: 'shade',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_belt',
        }),
        addCube({
          name: 'waist_belt_buckle',
          from: [-1.5, 11.5, -3.15 * cd],
          to: [1.5, 14.1, -2.2 * cd],
          origin: [0, 12.8, -2.7 * cd],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_belt',
        }),
        addCube({
          name: 'waist_buckle_gem',
          from: [-0.65, 12.2, -3.35 * cd],
          to: [0.65, 13.4, -2.7 * cd],
          origin: [0, 12.8, -3.0 * cd],
          material: 'secondary',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_belt',
        }),
      ];
      bodyChildren.push(createGroup('waist_belt', [0, 13, 0], 2, waistCubes));

      // Subgrupo 2.3: Faixas e abas laterais/frontais da cintura (tassets)
      const tassetCubes = [
        addCube({
          name: 'tasset_front_center',
          from: [-1.45, 7.8, -3.0 * cd],
          to: [1.45, 12.0, -2.2 * cd],
          origin: [0, 12.0, -2.6 * cd],
          rotation: [-9, 0, 0],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_tassets',
        }),
        addCube({
          name: 'tasset_front_trim',
          from: [-0.8, 7.2, -3.2 * cd],
          to: [0.8, 10.6, -2.5 * cd],
          origin: [0, 12.0, -2.6 * cd],
          rotation: [-9, 0, 0],
          material: 'shade',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_tassets',
        }),
        addCube({
          name: 'tasset_flap_left',
          from: [-4.95, 8.2, -2.5 * cd],
          to: [-3.95, 12.2, 2.5 * cd],
          origin: [-4.4, 12.2, 0],
          rotation: [0, 0, 14],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_tassets',
        }),
        addCube({
          name: 'tasset_flap_right',
          from: [3.95, 8.2, -2.5 * cd],
          to: [4.95, 12.2, 2.5 * cd],
          origin: [4.4, 12.2, 0],
          rotation: [0, 0, -14],
          material: 'gold',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_tassets',
        }),
        addCube({
          name: 'tasset_back_plate',
          from: [-3.8, 8.6, 2.15 * cd],
          to: [3.8, 12.1, 2.95 * cd],
          origin: [0, 12.1, 2.5 * cd],
          rotation: [10, 0, 0],
          material: 'shade',
          anchorPivot: pBody,
          boneRoot: 'body',
          groupId: 'waist_tassets',
        }),
      ];
      bodyChildren.push(createGroup('waist_tassets', [0, 12, 0], 1, tassetCubes));

      // Subgrupo 2.4A: Asas Divinas nas costas (independente para animação)
      if (config.backMode === 'wings' || config.backMode === 'both') {
        const wingsRootPivot = [0, 21.5, 2.8 * cd];
        const buildWingSide = (sideSign, sideName) => {
          const wGroup = `back_wing_${sideName}`;
          const wPivot = [sideSign * 1.6, 21.5, 2.9 * cd];
          const ws = sBack;
          const zBase = 3.0 * cd;

          const blades = [
            // Base articulada da asa ancorada na placa dorsal
            {
              name: `wing_${sideName}_mount`,
              x: 2.1, y: 20.6, z: zBase + 0.55,
              sx: 2.8, sy: 4.4, sz: 1.2,
              rot: [8, sideSign * -14, sideSign * -10],
              mat: 'gold',
            },
            // Pluma/asa superior principal (envergadura conectada à base)
            {
              name: `wing_${sideName}_blade_top`,
              x: 2.4 + 5.6 * ws, y: 22.8 + 2.5 * ws, z: zBase + 1.55 * ws,
              sx: 12.6 * ws, sy: 4.2 * ws, sz: 0.72,
              rot: [8, sideSign * -18, sideSign * -22],
              mat: 'backPrimary',
            },
            // Nervura dourada superior acompanhando o bordo de ataque
            {
              name: `wing_${sideName}_rib_top`,
              x: 2.2 + 5.2 * ws, y: 24.1 + 3.0 * ws, z: zBase + 1.35 * ws,
              sx: 12.0 * ws, sy: 1.15 * ws, sz: 0.92,
              rot: [8, sideSign * -18, sideSign * -22],
              mat: 'backAccent',
            },
            // Camada intermediária larga sobreposta à superior
            {
              name: `wing_${sideName}_blade_mid`,
              x: 2.2 + 4.7 * ws, y: 19.6 + 0.9 * ws, z: zBase + 1.85 * ws,
              sx: 10.8 * ws, sy: 4.1 * ws, sz: 0.68,
              rot: [11, sideSign * -20, sideSign * -10],
              mat: 'backPrimary',
            },
            // Pluma secundária inferior encaixada na intermediária
            {
              name: `wing_${sideName}_blade_low`,
              x: 2.0 + 3.3 * ws, y: 16.4 - 0.3 * ws, z: zBase + 2.05 * ws,
              sx: 8.2 * ws, sy: 3.8 * ws, sz: 0.62,
              rot: [13, sideSign * -18, sideSign * 8],
              mat: 'backAccent',
            },
            // Cauda de pluma longa descendente (silhueta Armadura Divina)
            {
              name: `wing_${sideName}_plume_tail`,
              x: 1.9 + 2.0 * ws, y: 12.5 - 1.2 * ws, z: zBase + 2.2 * ws,
              sx: 5.0 * ws, sy: 6.2 * ws, sz: 0.56,
              rot: [15, sideSign * -15, sideSign * 20],
              mat: 'backPrimary',
            },
          ];

          const wingCubes = blades.map((b) => {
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

          return createGroup(wGroup, wPivot, 4, wingCubes);
        };

        const wingsGroup = createGroup('back_wings', wingsRootPivot, 4, [
          buildWingSide(-1, 'left'),
          buildWingSide(1, 'right'),
        ]);
        bodyChildren.push(wingsGroup);
      }

      // Subgrupo 2.4B: Capa Traseira Branca em camadas (independente para animação)
      if (config.backMode === 'cape' || config.backMode === 'both') {
        const cs = sBack;
        const capePivot = [0, 23.2, 2.7 * cd];
        const zOff = config.backMode === 'both' ? 1.0 : 0.0;

        const capeCubes = [
          // Fechos dourados nos ombros
          addCube({
            name: 'cape_clasp_left',
            from: [-4.4, 22.6, 2.2 * cd + zOff],
            to: [-2.6, 24.0, 3.2 * cd + zOff],
            origin: [-3.5, 23.3, 2.7 * cd + zOff],
            material: 'gold',
            anchorPivot: pBody,
            boneRoot: 'body',
            groupId: 'back_cape',
          }),
          addCube({
            name: 'cape_clasp_right',
            from: [2.6, 22.6, 2.2 * cd + zOff],
            to: [4.4, 24.0, 3.2 * cd + zOff],
            origin: [3.5, 23.3, 2.7 * cd + zOff],
            material: 'gold',
            anchorPivot: pBody,
            boneRoot: 'body',
            groupId: 'back_cape',
          }),
          // Manto superior da capa (posicionado logo atrás da placa dorsal)
          addCube({
            name: 'cape_upper_drape',
            from: [-4.6 * Math.min(1.15, cs), 16.5, 3.15 * cd + zOff],
            to: [4.6 * Math.min(1.15, cs), 23.4, 3.8 * cd + zOff],
            origin: [0, 23.2, 3.45 * cd + zOff],
            rotation: [8, 0, 0],
            material: 'backPrimary',
            anchorPivot: pBody,
            boneRoot: 'body',
            groupId: 'back_cape',
          }),
          // Painel médio fluido da capa
          addCube({
            name: 'cape_mid_drape',
            from: [-5.1 * Math.min(1.2, cs), 10.0 - 1.5 * (cs - 1), 4.0 * cd + zOff],
            to: [5.1 * Math.min(1.2, cs), 17.0, 4.65 * cd + zOff],
            origin: [0, 17.0, 4.3 * cd + zOff],
            rotation: [12, 0, 0],
            material: 'backPrimary',
            anchorPivot: pBody,
            boneRoot: 'body',
            groupId: 'back_cape',
          }),
          // Painel inferior esvoaçante + barra ornamental
          addCube({
            name: 'cape_lower_drape',
            from: [-5.6 * Math.min(1.25, cs), Math.max(1.2, 4.0 - 3.0 * (cs - 1)), 5.3 * cd + zOff],
            to: [5.6 * Math.min(1.25, cs), 10.6, 5.95 * cd + zOff],
            origin: [0, 10.6, 5.6 * cd + zOff],
            rotation: [16, 0, 0],
            material: 'backAccent',
            anchorPivot: pBody,
            boneRoot: 'body',
            groupId: 'back_cape',
          }),
          addCube({
            name: 'cape_hem_border',
            from: [-5.7 * Math.min(1.25, cs), Math.max(0.6, 3.0 - 3.0 * (cs - 1)), 6.2 * cd + zOff],
            to: [5.7 * Math.min(1.25, cs), Math.max(1.7, 4.2 - 3.0 * (cs - 1)), 6.85 * cd + zOff],
            origin: [0, 10.6, 5.6 * cd + zOff],
            rotation: [16, 0, 0],
            material: 'gold',
            anchorPivot: pBody,
            boneRoot: 'body',
            groupId: 'back_cape',
          }),
        ];

        bodyChildren.push(createGroup('back_cape', capePivot, 0, capeCubes));
      }

      outliner.push(createGroup('body', pBody, 1, bodyChildren));
    }

    /* ------------------------------------------------------------------------
       OSSOS 3 & 4: LEFTARM & RIGHTARM
       (Ombreiras em camadas, Chifre/Espinho em subgrupo separado e Manopla)
       ------------------------------------------------------------------------ */
    function buildArmBone(sideName, sideSign) {
      const boneName = sideName === 'left' ? 'leftArm' : 'rightArm';
      if (!config.bones[boneName]) return;

      const pArm = BEDROCK_BONE_PIVOTS[boneName];
      const armCenterX = sideSign * 6.0;
      const ps = sPauldrons;
      const phs = sPauldronHorns;
      const ls = sLimbs;

      // Subgrupo A: Ombreira em camadas
      const pauldronGroupId = `${sideName}_pauldron`;
      const pauldronPivot = [sideSign * 5.8, 23.0, 0];
      const pauldronCubes = [];

      const pWidth = 5.2 * ps;
      const pDepth = 5.2 * ps;
      const pOuterX = armCenterX + sideSign * (0.75 * ps);

      // Camada interna da ombreira
      pauldronCubes.push(
        addCube({
          name: `${sideName}_pauldron_base`,
          from: [pOuterX - pWidth / 2, 20.6, -pDepth / 2],
          to: [pOuterX + pWidth / 2, 24.0 + 0.4 * ps, pDepth / 2],
          origin: [armCenterX, 22.8, 0],
          rotation: [0, 0, sideSign * -8],
          material: 'gold',
          anchorPivot: pArm,
          boneRoot: boneName,
          groupId: pauldronGroupId,
        })
      );

      // Camada superior escalonada + relevo
      if (config.pauldronStyle !== 'sleek_plate') {
        pauldronCubes.push(
          addCube({
            name: `${sideName}_pauldron_upper_shell`,
            from: [pOuterX - (pWidth * 0.52), 22.4, -(pDepth * 0.52)],
            to: [pOuterX + (pWidth * 0.52), 24.6 + 0.6 * ps, pDepth * 0.52],
            origin: [pOuterX, 23.4, 0],
            rotation: [0, 0, sideSign * -14],
            material: 'gold',
            anchorPivot: pArm,
            boneRoot: boneName,
            groupId: pauldronGroupId,
          }),
          addCube({
            name: `${sideName}_pauldron_lower_tier`,
            from: [pOuterX - (pWidth * 0.48), 19.0, -(pDepth * 0.48)],
            to: [pOuterX + (pWidth * 0.48), 21.1, pDepth * 0.48],
            origin: [pOuterX, 20.2, 0],
            rotation: [0, 0, sideSign * -10],
            material: 'shade',
            anchorPivot: pArm,
            boneRoot: boneName,
            groupId: pauldronGroupId,
          })
        );
      }

      // Crista/gema ornamental sobre a ombreira (especialmente marcante na Armadura Divina)
      pauldronCubes.push(
        addCube({
          name: `${sideName}_pauldron_ridge`,
          from: [pOuterX - 0.75, 24.1 + 0.5 * ps, -(pDepth * 0.42)],
          to: [pOuterX + 0.75, 25.1 + 0.75 * ps, pDepth * 0.42],
          origin: [pOuterX, 24.4, 0],
          rotation: [0, 0, sideSign * -12],
          material: config.pauldronStyle === 'divine_layered' ? 'secondary' : 'shade',
          anchorPivot: pArm,
          boneRoot: boneName,
          groupId: pauldronGroupId,
        })
      );

      const armChildren = [createGroup(pauldronGroupId, pauldronPivot, 1, pauldronCubes)];

      // Subgrupo B (separado conforme requisito): Chifre / Espinho da Ombreira
      if (phs > 0.01) {
        const hornGroupId = `${sideName}_pauldron_horn`;
        const hornOrigin = [armCenterX + sideSign * (2.8 * ps), 23.8 + 0.4 * ps, -0.2];
        const hornCubes = [];

        if (config.pauldronStyle === 'divine_layered') {
          // Chifre de Áries robusto em 4 segmentos arqueados para cima e para frente
          const segs = [
            { name: 'root', dx: 2.8 * ps,              dy: 23.8 + 0.3 * ps, dz: -0.2, sx: 1.9 * phs, sy: 1.9 * phs, sz: 2.0 * phs, rot: [8, 0, sideSign * -28], mat: 'gold' },
            { name: 'mid1', dx: 3.0 * ps + 1.4 * phs,  dy: 24.8 + 1.2 * phs, dz: 0.35, sx: 1.6 * phs, sy: 2.2 * phs, sz: 1.7 * phs, rot: [18, sideSign * -10, sideSign * -36], mat: 'shade' },
            { name: 'mid2', dx: 3.1 * ps + 2.3 * phs,  dy: 26.3 + 2.2 * phs, dz: 0.8, sx: 1.25 * phs, sy: 2.3 * phs, sz: 1.35 * phs, rot: [28, sideSign * -16, sideSign * -18], mat: 'gold' },
            { name: 'tip',  dx: 2.8 * ps + 2.0 * phs,  dy: 27.8 + 3.0 * phs, dz: -0.1, sx: 0.9 * phs, sy: 1.9 * phs, sz: 0.95 * phs, rot: [-18, sideSign * -12, sideSign * 14], mat: 'shade' },
          ];
          segs.forEach((seg) => {
            const cx = armCenterX + sideSign * seg.dx;
            hornCubes.push(
              addCube({
                name: `${sideName}_shoulder_horn_${seg.name}`,
                from: [cx - seg.sx / 2, seg.dy - seg.sy / 2, seg.dz - seg.sz / 2],
                to: [cx + seg.sx / 2, seg.dy + seg.sy / 2, seg.dz + seg.sz / 2],
                origin: [cx, seg.dy, seg.dz],
                rotation: seg.rot,
                material: seg.mat,
                anchorPivot: pArm,
                boneRoot: boneName,
                groupId: hornGroupId,
              })
            );
          });
        } else {
          // Chifre / Espinho curvo clássico em 3 segmentos
          const segs = [
            { name: 'base', dx: 2.6 * ps,             dy: 23.4 + 0.25 * ps, dz: 0.0, sx: 1.6 * phs, sy: 1.7 * phs, sz: 1.7 * phs, rot: [0, 0, sideSign * -24], mat: 'shade' },
            { name: 'mid',  dx: 2.7 * ps + 1.2 * phs, dy: 24.6 + 1.1 * phs, dz: 0.25, sx: 1.25 * phs, sy: 2.0 * phs, sz: 1.25 * phs, rot: [12, sideSign * -8, sideSign * -32], mat: 'gold' },
            { name: 'tip',  dx: 2.6 * ps + 1.9 * phs, dy: 26.0 + 2.0 * phs, dz: 0.35, sx: 0.85 * phs, sy: 1.8 * phs, sz: 0.85 * phs, rot: [16, sideSign * -10, sideSign * -14], mat: 'gold' },
          ];
          segs.forEach((seg) => {
            const cx = armCenterX + sideSign * seg.dx;
            hornCubes.push(
              addCube({
                name: `${sideName}_shoulder_horn_${seg.name}`,
                from: [cx - seg.sx / 2, seg.dy - seg.sy / 2, seg.dz - seg.sz / 2],
                to: [cx + seg.sx / 2, seg.dy + seg.sy / 2, seg.dz + seg.sz / 2],
                origin: [cx, seg.dy, seg.dz],
                rotation: seg.rot,
                material: seg.mat,
                anchorPivot: pArm,
                boneRoot: boneName,
                groupId: hornGroupId,
              })
            );
          });
        }

        armChildren.push(createGroup(hornGroupId, hornOrigin, 2, hornCubes));
      }

      // Subgrupo C: Manopla e braçadeira (bicep + antebraço + punho)
      const gauntletGroupId = `${sideName}_gauntlet`;
      const halfLimb = 2.3 * ls;
      const elbowFinCenterX = armCenterX + sideSign * (halfLimb + 0.28);
      const gauntletCubes = [
        addCube({
          name: `${sideName}_arm_undersuit`,
          from: [armCenterX - 2.1, 16.5, -2.1],
          to: [armCenterX + 2.1, 20.8, 2.1],
          origin: pArm,
          material: 'undersuit',
          anchorPivot: pArm,
          boneRoot: boneName,
          groupId: gauntletGroupId,
        }),
        addCube({
          name: `${sideName}_arm_bicep_ring`,
          from: [armCenterX - halfLimb, 17.6, -halfLimb],
          to: [armCenterX + halfLimb, 19.3, halfLimb],
          origin: [armCenterX, 18.4, 0],
          material: 'shade',
          anchorPivot: pArm,
          boneRoot: boneName,
          groupId: gauntletGroupId,
        }),
        addCube({
          name: `${sideName}_gauntlet_forearm`,
          from: [armCenterX - (halfLimb + 0.15), 12.6, -(halfLimb + 0.15)],
          to: [armCenterX + (halfLimb + 0.15), 17.5, halfLimb + 0.15],
          origin: [armCenterX, 15.0, 0],
          material: 'gold',
          anchorPivot: pArm,
          boneRoot: boneName,
          groupId: gauntletGroupId,
        }),
        // Aleta protetora do cotovelo/antebraço (simétrica em ambos os braços)
        addCube({
          name: `${sideName}_gauntlet_elbow_fin`,
          from: [elbowFinCenterX - 0.45, 15.4, -1.2],
          to: [elbowFinCenterX + 0.45, 18.2, 1.2],
          origin: [elbowFinCenterX, 16.6, 0],
          rotation: [0, 0, sideSign * -14],
          material: 'shade',
          anchorPivot: pArm,
          boneRoot: boneName,
          groupId: gauntletGroupId,
        }),
        // Proteção da mão / punho
        addCube({
          name: `${sideName}_gauntlet_hand`,
          from: [armCenterX - (halfLimb + 0.1), 11.4, -(halfLimb + 0.1)],
          to: [armCenterX + (halfLimb + 0.1), 13.0, halfLimb + 0.1],
          origin: [armCenterX, 12.2, 0],
          material: 'shade',
          anchorPivot: pArm,
          boneRoot: boneName,
          groupId: gauntletGroupId,
        }),
      ];
      armChildren.push(createGroup(gauntletGroupId, [armCenterX, 15.5, 0], 1, gauntletCubes));

      outliner.push(createGroup(boneName, pArm, 3, armChildren));
    }

    buildArmBone('left', -1);
    buildArmBone('right', 1);

    /* ------------------------------------------------------------------------
       OSSOS 5 & 6: LEFTLEG & RIGHTLEG
       (Coxas, Joelheiras, Grevas e Botas — separação limpa no eixo X=0)
       ------------------------------------------------------------------------ */
    function buildLegBone(sideName, sideSign) {
      const boneName = sideName === 'left' ? 'leftLeg' : 'rightLeg';
      if (!config.bones[boneName]) return;

      const pLeg = BEDROCK_BONE_PIVOTS[boneName];
      const ls = sLimbs;
      const hz = 2.2 * ls;

      // Helper para intervalos X sem colisão em X=0 (folga central de 0.14 de cada lado)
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

      // Subgrupo A: Coxas
      const thighId = `${sideName}_thigh`;
      const thighCubes = [
        addCube({
          name: `${sideName}_thigh_plate`,
          from: [tx0, 7.2, -hz],
          to: [tx1, 12.0, hz],
          origin: pLeg,
          material: 'gold',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: thighId,
        }),
        addCube({
          name: `${sideName}_thigh_trim`,
          from: [thighTrimCenterX - 0.35, 7.6, -1.4],
          to: [thighTrimCenterX + 0.35, 11.4, 1.4],
          origin: [thighTrimCenterX, 9.5, 0],
          material: 'shade',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: thighId,
        }),
      ];

      // Subgrupo B: Joelheira esculpida
      const kneeId = `${sideName}_knee`;
      const kneeCubes = [
        addCube({
          name: `${sideName}_knee_guard`,
          from: [legCenterX - 1.45, 5.8, -(hz + 0.72)],
          to: [legCenterX + 1.45, 8.2, -(hz - 0.35)],
          origin: [legCenterX, 7.0, -hz],
          rotation: [-10, 0, 0],
          material: 'gold',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: kneeId,
        }),
        addCube({
          name: `${sideName}_knee_crest`,
          from: [legCenterX - 0.6, 6.4, -(hz + 1.0)],
          to: [legCenterX + 0.6, 8.8, -(hz + 0.18)],
          origin: [legCenterX, 7.4, -(hz + 0.48)],
          rotation: [-16, 0, 0],
          material: 'secondary',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: kneeId,
        }),
      ];

      // Subgrupo C: Greva (canela)
      const greaveId = `${sideName}_greave`;
      const greaveCubes = [
        addCube({
          name: `${sideName}_greave_main`,
          from: [gx0, 2.4, -(hz + 0.12)],
          to: [gx1, 6.6, hz + 0.12],
          origin: [legCenterX, 4.5, 0],
          material: 'gold',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: greaveId,
        }),
        addCube({
          name: `${sideName}_greave_shin_ridge`,
          from: [legCenterX - 0.7, 2.7, -(hz + 0.55)],
          to: [legCenterX + 0.7, 6.2, -(hz - 0.18)],
          origin: [legCenterX, 4.4, -hz],
          material: 'shade',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: greaveId,
        }),
      ];

      // Subgrupo D: Bota blindada (sabaton)
      const bootId = `${sideName}_boot`;
      const bootCubes = [
        addCube({
          name: `${sideName}_boot_ankle`,
          from: [bx0, 0.8, -(hz + 0.2)],
          to: [bx1, 2.7, hz + 0.25],
          origin: [legCenterX, 1.8, 0],
          material: 'shade',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: bootId,
        }),
        addCube({
          name: `${sideName}_boot_sole`,
          from: [bx0, 0.0, -(hz + 1.05)],
          to: [bx1, 1.35, hz + 0.42],
          origin: [legCenterX, 0.7, 0],
          material: 'gold',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: bootId,
        }),
        addCube({
          name: `${sideName}_boot_toe_cap`,
          from: [legCenterX - 1.65, 0.35, -(hz + 1.42)],
          to: [legCenterX + 1.65, 1.85, -(hz - 0.1)],
          origin: [legCenterX, 1.1, -(hz + 0.78)],
          rotation: [12, 0, 0],
          material: 'shade',
          anchorPivot: pLeg,
          boneRoot: boneName,
          groupId: bootId,
        }),
      ];

      const legChildren = [
        createGroup(thighId, [legCenterX, 9.8, 0], 1, thighCubes),
        createGroup(kneeId, [legCenterX, 7.0, -hz], 2, kneeCubes),
        createGroup(greaveId, [legCenterX, 4.5, 0], 1, greaveCubes),
        createGroup(bootId, [legCenterX, 1.2, 0], 2, bootCubes),
      ];

      outliner.push(createGroup(boneName, pLeg, 5, legChildren));
    }

    buildLegBone('left', -1);
    buildLegBone('right', 1);

    /* ------------------------------------------------------------------------
       MONTAGEM FINAL DO DOCUMENTO .BBMODEL (PADRÃO BLOCKBENCH 4.x BEDROCK)
       ------------------------------------------------------------------------ */
    const cleanFilename = normalizeFilename(config.filename);
    const modelBaseName = cleanFilename.replace(/\.bbmodel$/i, '');
    const textureName = `${slugify(modelBaseName)}.png`;

    const bbmodel = {
      meta: {
        format_version: '4.10',
        model_format: 'bedrock',
        box_uv: true,
      },
      name: modelBaseName,
      model_identifier: (config.modelIdentifier || `geometry.armor.${slugify(modelBaseName)}`).trim(),
      visible_box: [4, 4, 0],
      variable_placeholders: '',
      variable_placeholder_buttons: [],
      timeline_setups: [],
      unhandled_root_fields: {},
      resolution: {
        width: resolution,
        height: resolution,
      },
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

    // Indexa quais UUIDs de cubos pertencem a cada grupo do outliner (para destaque no 3D)
    const groupElementMap = new Map();
    function collectGroupElements(node) {
      const ids = new Set();
      (node.children || []).forEach((child) => {
        if (typeof child === 'string') {
          ids.add(child);
        } else if (child && typeof child === 'object') {
          const nested = collectGroupElements(child);
          nested.forEach((id) => ids.add(id));
        }
      });
      groupElementMap.set(node.uuid, ids);
      return ids;
    }
    outliner.forEach((rootGroup) => collectGroupElements(rootGroup));

    return { bbmodel, texture, previewMeta, groupElementMap };
  }

  /* ==========================================================================
     5. VALIDADOR ESTRUTURAL DO ARQUIVO .BBMODEL
     ========================================================================== */

  /**
   * Valida minuciosamente o objeto .bbmodel antes de copiar/baixar.
   * Retorna lista de verificações aprovadas, avisos e erros bloqueantes.
   */
  function validateBbmodel(bbmodel) {
    const checks = [];
    const errors = [];
    const warnings = [];

    // 1. Meta Bedrock + Box UV
    if (bbmodel?.meta?.model_format === 'bedrock' && bbmodel?.meta?.box_uv === true) {
      checks.push('Meta válida: model_format="bedrock" e box_uv=true.');
    } else {
      errors.push('Campo meta inválido (esperado model_format="bedrock" e box_uv=true).');
    }

    // 2. Resolução da textura
    const rw = bbmodel?.resolution?.width;
    const rh = bbmodel?.resolution?.height;
    if (Number.isInteger(rw) && Number.isInteger(rh) && rw >= 16 && rh >= 16) {
      checks.push(`Resolução configurada: ${rw}×${rh}px.`);
    } else {
      errors.push('Resolução da textura inválida.');
    }

    // 3. Integridade dos elementos (cubos)
    const elementIds = new Set();
    let invalidCubes = 0;
    const requiredFaces = ['north', 'east', 'south', 'west', 'up', 'down'];

    (bbmodel.elements || []).forEach((el) => {
      if (!el.uuid || elementIds.has(el.uuid)) invalidCubes++;
      elementIds.add(el.uuid);

      const dimsOk = Array.isArray(el.from) && Array.isArray(el.to)
        && el.from.length === 3 && el.to.length === 3
        && el.to[0] > el.from[0] && el.to[1] > el.from[1] && el.to[2] > el.from[2];
      const uvOk = Array.isArray(el.uv_offset) && el.uv_offset.length === 2;
      const facesOk = el.faces && requiredFaces.every((f) => el.faces[f] && Array.isArray(el.faces[f].uv));

      if (!dimsOk || !uvOk || !facesOk) invalidCubes++;
    });

    if (elementIds.size === 0) {
      errors.push('Nenhum cubo gerado: ative ao menos um osso da armadura.');
    } else if (invalidCubes > 0) {
      errors.push(`${invalidCubes} cubo(s) com geometria, UUID ou faces UV inválidos.`);
    } else {
      checks.push(`${elementIds.size} cubos validados (UUID, from/to, origin, rotation, faces).`);
    }

    // 4. Integridade do Outliner (grupos, referências e órfãos)
    const referencedIds = new Set();
    const groupIds = new Set();
    let missingRefs = 0;
    let totalGroups = 0;

    function walkOutliner(nodes) {
      (nodes || []).forEach((node) => {
        if (typeof node === 'string') {
          if (!elementIds.has(node)) missingRefs++;
          referencedIds.add(node);
        } else if (node && typeof node === 'object') {
          totalGroups++;
          if (!node.uuid || groupIds.has(node.uuid)) {
            errors.push(`UUID duplicado ou ausente no grupo "${node.name}".`);
          }
          groupIds.add(node.uuid);
          walkOutliner(node.children);
        }
      });
    }
    walkOutliner(bbmodel.outliner);

    const orphans = [...elementIds].filter((id) => !referencedIds.has(id)).length;
    if (missingRefs > 0 || orphans > 0) {
      errors.push(`Inconsistência no outliner (${missingRefs} refs ausentes, ${orphans} órfãos).`);
    } else {
      checks.push(`Outliner consistente: ${totalGroups} grupos/ossos, 0 referências quebradas.`);
    }

    // 5. Presença dos 6 ossos principais de armadura Bedrock
    const rootBoneNames = new Set((bbmodel.outliner || []).map((g) => g.name));
    const expectedBones = ['head', 'body', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];
    const missingBones = expectedBones.filter((b) => !rootBoneNames.has(b));
    if (missingBones.length === 0) {
      checks.push('Todos os 6 ossos principais Bedrock presentes (head, body, arms, legs).');
    } else if (rootBoneNames.size > 0) {
      warnings.push(`Exportação parcial (ossos desativados: ${missingBones.join(', ')}).`);
    }

    // 6. Textura PNG Base64
    const tex = (bbmodel.textures || [])[0];
    if (tex && typeof tex.source === 'string' && tex.source.startsWith('data:image/png;base64,')) {
      checks.push(`Textura PNG Base64 embutida (${tex.width}×${tex.height}px).`);
    } else {
      errors.push('Textura PNG Base64 ausente ou malformada.');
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
     6. RENDERIZADOR 3D EM CANVAS 2D (PROJEÇÃO ORTOGONAL / ISOMÉTRICA)
     ========================================================================== */

  class ArmorViewport3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');

      // Estado da câmera (yaw=0 olha diretamente para a frente -Z do modelo)
      this.yaw = 0.56;     // ~32° (isométrica frontal)
      this.pitch = 0.24;   // ~14° de elevação
      this.zoom = 1.0;
      this.autoRotate = false;

      // Opções visuais
      this.showSteve = true;
      this.showWireframe = true;
      this.showBones = false;

      // Dados da cena atual
      this.scene = null;
      this.palette = null;
      this.selectedCubeIds = null; // Set<string> | null
      this.selectedPivot = null;   // [x, y, z] | null

      // Controle de arraste
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;

      this._bindInteraction();
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.canvas.parentElement);
      this.resize();
    }

    /** Ajusta resolução física do canvas com suporte a telas HiDPI / Retina. */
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

    /** Atualiza os dados do modelo gerado e redesenha imediatamente. */
    setModel(scene, palette) {
      this.scene = scene;
      this.palette = palette;
      this.render();
    }

    /** Define um ângulo de câmera pré-definido. */
    setCameraPreset(preset) {
      if (preset === 'iso') {
        this.yaw = 0.56;
        this.pitch = 0.24;
      } else if (preset === 'front') {
        this.yaw = 0;
        this.pitch = 0.06;
      } else if (preset === 'back') {
        this.yaw = Math.PI;
        this.pitch = 0.1;
      } else if (preset === 'side') {
        this.yaw = Math.PI / 2;
        this.pitch = 0.08;
      }
      this.render();
    }

    /** Registra eventos de mouse, toque e scroll para rotação orbital e zoom. */
    _bindInteraction() {
      const stage = this.canvas.parentElement;

      const onPointerDown = (e) => {
        if (e.target.closest('button')) return;
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      };

      const onPointerMove = (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;

        this.yaw += dx * 0.01;
        this.pitch = clamp(this.pitch + dy * 0.009, -1.25, 1.25);
        this.render();
      };

      const onPointerUp = () => {
        this.dragging = false;
      };

      stage.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      stage.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.09 : 0.92;
          this.zoom = clamp(this.zoom * factor, 0.55, 2.4);
          this.render();
          if (typeof this.onZoomChange === 'function') {
            this.onZoomChange(this.zoom);
          }
        },
        { passive: false }
      );
    }

    /**
     * Aplica rotação local do cubo no padrão ZYX do Blockbench (em graus)
     * em torno do seu próprio pivô `origin`.
     */
    _rotatePointZYX(pt, origin, rotDeg) {
      let x = pt[0] - origin[0];
      let y = pt[1] - origin[1];
      let z = pt[2] - origin[2];

      const rx = (rotDeg[0] || 0) * (Math.PI / 180);
      const ry = (rotDeg[1] || 0) * (Math.PI / 180);
      const rz = (rotDeg[2] || 0) * (Math.PI / 180);

      // 1. Eixo X
      if (rx !== 0) {
        const cx = Math.cos(rx);
        const sx = Math.sin(rx);
        const ny = y * cx - z * sx;
        const nz = y * sx + z * cx;
        y = ny;
        z = nz;
      }
      // 2. Eixo Y
      if (ry !== 0) {
        const cy = Math.cos(ry);
        const sy = Math.sin(ry);
        const nx = x * cy + z * sy;
        const nz = -x * sy + z * cy;
        x = nx;
        z = nz;
      }
      // 3. Eixo Z
      if (rz !== 0) {
        const cz = Math.cos(rz);
        const sz = Math.sin(rz);
        const nx = x * cz - y * sz;
        const ny = x * sz + y * cz;
        x = nx;
        y = ny;
      }

      return [x + origin[0], y + origin[1], z + origin[2]];
    }

    /**
     * Projeta um ponto 3D do modelo para espaço de câmera + tela 2D.
     * Em yaw=0, -Z (frente) fica voltado para a câmera e -X (leftArm) fica à direita da tela,
     * reproduzindo fielmente o viewport do Blockbench.
     */
    _projectPoint(pt) {
      const cx = pt[0];
      const cy = pt[1] - 16.5; // Centraliza na altura média do personagem
      const cz = pt[2];

      const cosY = Math.cos(this.yaw);
      const sinY = Math.sin(this.yaw);
      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);

      // Rotação orbital horizontal (yaw com frente em -Z)
      const camX = -cx * cosY + cz * sinY;
      const camZ0 = -cx * sinY - cz * cosY;

      // Inclinação vertical (pitch)
      const camY = cy * cosP - camZ0 * sinP;
      const camZ = cy * sinP + camZ0 * cosP;

      const baseScale = Math.min(this.viewW, this.viewH) * 0.0215 * this.zoom;
      return {
        sx: this.viewW * 0.5 + camX * baseScale,
        sy: this.viewH * 0.52 - camY * baseScale,
        x: camX,
        y: camY,
        z: camZ,
      };
    }

    /** Constrói os 6 polígonos de um cubo em espaço de câmera para ordenação Z (Painter's). */
    _buildCubeFaces(from, to, origin, rotation, baseRgb, options = {}) {
      const [x0, y0, z0] = from;
      const [x1, y1, z1] = to;
      const rawVerts = [
        [x0, y0, z0], // 0: minX, minY, minZ
        [x1, y0, z0], // 1: maxX, minY, minZ
        [x1, y1, z0], // 2: maxX, maxY, minZ
        [x0, y1, z0], // 3: minX, maxY, minZ
        [x0, y0, z1], // 4: minX, minY, maxZ
        [x1, y0, z1], // 5: maxX, minY, maxZ
        [x1, y1, z1], // 6: maxX, maxY, maxZ
        [x0, y1, z1], // 7: minX, maxY, maxZ
      ];

      const proj = rawVerts.map((v) => {
        const rv = rotation && (rotation[0] || rotation[1] || rotation[2])
          ? this._rotatePointZYX(v, origin, rotation)
          : v;
        return this._projectPoint(rv);
      });

      // Índices das 6 faces do cubo (winding anti-horário externo: normal aponta para FORA)
      const faceDefs = [
        [1, 0, 3, 2], // north (-Z)
        [4, 5, 6, 7], // south (+Z)
        [5, 1, 2, 6], // east (+X)
        [0, 4, 7, 3], // west (-X)
        [3, 7, 6, 2], // up (+Y)
        [4, 0, 1, 5], // down (-Y)
      ];

      // Direção da luz principal no espaço de câmera
      const light = { x: 0.36, y: 0.68, z: 0.64 };
      const faces = [];

      for (const idxs of faceDefs) {
        const p0 = proj[idxs[0]];
        const p1 = proj[idxs[1]];
        const p2 = proj[idxs[2]];
        const p3 = proj[idxs[3]];

        // Normal no espaço de câmera para backface culling e iluminação difusa
        const ux = p1.x - p0.x;
        const uy = p1.y - p0.y;
        const uz = p1.z - p0.z;
        const vx = p3.x - p0.x;
        const vy = p3.y - p0.y;
        const vz = p3.z - p0.z;

        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;

        // Se a normal aponta para longe da câmera (nz <= 0), descarta face traseira
        if (nz <= 0 && !options.doubleSided) continue;

        const len = Math.hypot(nx, ny, nz) || 1;
        const dot = (nx / len) * light.x + (ny / len) * light.y + (nz / len) * light.z;
        const shade = clamp(0.50 + Math.max(0, dot) * 0.62, 0.45, 1.18);

        const avgZ = (p0.z + p1.z + p2.z + p3.z) * 0.25;
        faces.push({
          pts: [p0, p1, p2, p3],
          depth: avgZ,
          color: shadeRgb(baseRgb, shade),
          alpha: options.alpha ?? 1,
          stroke: options.stroke || null,
          highlight: !!options.highlight,
        });
      }

      return faces;
    }

    /** Desenha o pedestal circular e os eixos discretos no chão (Y = 0). */
    _drawGroundPedestal(ctx) {
      const radius = 14;
      const steps = 40;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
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

      // Indicador frontal ("N / Frente -Z") no chão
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

    /** Desenha pivôs e linhas hierárquicas dos ossos sobre o modelo quando ativado. */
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
          if (ch && typeof ch === 'object') {
            drawNode(ch, node.origin);
          }
        });
      };

      this.scene.bbmodel.outliner.forEach((rootBone) => drawNode(rootBone, null));
      ctx.restore();
    }

    /** Renderiza um quadro completo da cena 3D. */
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

      // 1. Silhueta base do Steve (opcional)
      if (this.showSteve) {
        const steveRgb = { r: 78, g: 88, b: 106 };
        STEVE_REFERENCE_CUBES.forEach((sc) => {
          const faces = this._buildCubeFaces(sc.from, sc.to, [0, 0, 0], [0, 0, 0], steveRgb, {
            alpha: 0.34,
            stroke: 'rgba(160, 175, 200, 0.20)',
          });
          allFaces.push(...faces);
        });
      }

      // 2. Cubos reais do .bbmodel gerado
      const hasSelection = this.selectedCubeIds && this.selectedCubeIds.size > 0;

      for (const el of this.scene.bbmodel.elements) {
        const meta = this.scene.previewMeta.get(el.uuid) || { material: 'gold' };
        const isSelected = hasSelection && this.selectedCubeIds.has(el.uuid);
        const baseRgb = materialRgb[meta.material] || materialRgb.gold;

        const faces = this._buildCubeFaces(
          el.from,
          el.to,
          el.origin,
          el.rotation,
          isSelected ? shadeRgb(baseRgb, 1.22) : baseRgb,
          {
            alpha: hasSelection && !isSelected ? 0.25 : 1.0,
            highlight: isSelected,
            stroke: isSelected
              ? 'rgba(255, 232, 160, 0.94)'
              : this.showWireframe
                ? 'rgba(12, 14, 18, 0.44)'
                : null,
          }
        );
        allFaces.push(...faces);
      }

      // 3. Ordenação por profundidade (Painter's Algorithm: fundo -> frente)
      allFaces.sort((a, b) => a.depth - b.depth);

      // 4. Rasterização dos polígonos ordenados
      for (const face of allFaces) {
        ctx.beginPath();
        ctx.moveTo(face.pts[0].sx, face.pts[0].sy);
        ctx.lineTo(face.pts[1].sx, face.pts[1].sy);
        ctx.lineTo(face.pts[2].sx, face.pts[2].sy);
        ctx.lineTo(face.pts[3].sx, face.pts[3].sy);
        ctx.closePath();

        ctx.fillStyle = rgbCss(face.color, face.alpha);
        ctx.fill();

        if (face.stroke) {
          ctx.strokeStyle = face.stroke;
          ctx.lineWidth = face.highlight ? 1.35 : 0.75;
          ctx.stroke();
        }
      }

      // 5. Pivô do grupo/cubo selecionado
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

      // 6. Overlay de pivôs e esqueleto (opcional)
      if (this.showBones) {
        this._drawBonePivots(ctx);
      }
    }
  }

  /* ==========================================================================
     7. CONTROLADOR DA APLICAÇÃO (ESTADO, UI, OUTLINER, JSON E EXPORTAÇÃO)
     ========================================================================== */

  const appState = {
    presets: [],
    activePresetId: 'aries_divina',
    scene: null,
    validation: null,
    selectedNodeId: null, // UUID de grupo ou cubo selecionado no Outliner
    collapsedGroups: new Set(),
    toastTimer: null,
  };

  // Referências dos elementos DOM
  const dom = {
    presetSelect: document.getElementById('preset-select'),
    presetNameInput: document.getElementById('preset-name-input'),
    outputFilename: document.getElementById('output-filename'),
    modelIdentifier: document.getElementById('model-identifier'),
    textureResolution: document.getElementById('texture-resolution'),
    backAccessoryMode: document.getElementById('back-accessory-mode'),
    hornStyle: document.getElementById('horn-style'),
    pauldronStyle: document.getElementById('pauldron-style'),

    btnAddPreset: document.getElementById('btn-add-preset'),
    btnDuplicatePreset: document.getElementById('btn-duplicate-preset'),
    btnDeletePreset: document.getElementById('btn-delete-preset'),
    btnResetPalette: document.getElementById('btn-reset-palette'),
    btnResetScales: document.getElementById('btn-reset-scales'),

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

    bones: {
      head: document.getElementById('toggle-head'),
      body: document.getElementById('toggle-body'),
      leftArm: document.getElementById('toggle-leftArm'),
      rightArm: document.getElementById('toggle-rightArm'),
      leftLeg: document.getElementById('toggle-leftLeg'),
      rightLeg: document.getElementById('toggle-rightLeg'),
    },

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
    texturePreviewCanvas: document.getElementById('texture-preview-canvas'),
    btnClearSelection: document.getElementById('btn-clear-selection'),
    btnCopyJson: document.getElementById('btn-copy-json'),
    btnDownloadBbmodel: document.getElementById('btn-download-bbmodel'),
    btnDownloadPng: document.getElementById('btn-download-png'),
    toast: document.getElementById('toast'),

    swatches: {
      gold: document.getElementById('swatch-gold'),
      shade: document.getElementById('swatch-shade'),
      secondary: document.getElementById('swatch-secondary'),
      undersuit: document.getElementById('swatch-undersuit'),
      back: document.getElementById('swatch-back'),
      backAccent: document.getElementById('swatch-back-accent'),
    },
  };

  const viewport = new ArmorViewport3D(dom.previewCanvas);

  /** Retorna o objeto do preset atualmente selecionado. */
  function getActivePreset() {
    return appState.presets.find((p) => p.id === appState.activePresetId) || appState.presets[0];
  }

  /** Carrega presets salvos no localStorage ou inicializa com DEFAULT_PRESETS. */
  function loadPresets() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          appState.presets = parsed;
          appState.activePresetId = parsed[0].id;
          return;
        }
      }
    } catch (_) {
      // Ignora erro caso storage esteja indisponível em modo restrito
    }
    appState.presets = deepClone(DEFAULT_PRESETS);
    appState.activePresetId = appState.presets[0].id;
  }

  /** Persiste os presets editados no navegador. */
  function savePresets() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.presets));
    } catch (_) {
      // Sem impacto funcional se localStorage estiver bloqueado
    }
  }

  /** Exibe notificação temporária no canto inferior direito. */
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add('is-visible');
    clearTimeout(appState.toastTimer);
    appState.toastTimer = setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, 2600);
  }

  /** Atualiza o <select> de presets e estado do botão Excluir. */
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

  /** Sincroniza todos os controles da barra esquerda com os dados do preset ativo. */
  function syncControlsFromPreset() {
    const p = getActivePreset();
    dom.presetNameInput.value = p.name;
    dom.outputFilename.value = p.filename;
    dom.modelIdentifier.value = p.modelIdentifier;
    dom.textureResolution.value = String(p.resolution);
    dom.backAccessoryMode.value = p.backMode;
    dom.hornStyle.value = p.hornStyle;
    dom.pauldronStyle.value = p.pauldronStyle;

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

    Object.keys(dom.bones).forEach((key) => {
      dom.bones[key].checked = Boolean(p.bones[key]);
    });
  }

  /** Renderiza a árvore hierárquica do Outliner compatível com o Blockbench. */
  function renderOutlinerTree() {
    const container = dom.outlinerTree;
    container.innerHTML = '';

    if (!appState.scene) return;
    const { bbmodel, groupElementMap } = appState.scene;
    const elementById = new Map(bbmodel.elements.map((el) => [el.uuid, el]));

    const buildNodeEl = (node) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'tree-node';

      // Caso 1: Grupo / Osso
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
          // Clique na seta apenas expande/recolhe; clique no texto destaca no 3D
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
        (node.children || []).forEach((ch) => {
          childrenWrap.appendChild(buildNodeEl(ch));
        });
        wrapper.appendChild(childrenWrap);
        return wrapper;
      }

      // Caso 2: Referência UUID de cubo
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

    bbmodel.outliner.forEach((rootGroup) => {
      container.appendChild(buildNodeEl(rootGroup));
    });
  }

  /** Atualiza o indicador e o relatório detalhado de validação da estrutura .bbmodel. */
  function renderValidation(validation) {
    dom.validationBadge.classList.remove('is-valid', 'is-warn', 'is-error');
    if (validation.status === 'valid') {
      dom.validationBadge.classList.add('is-valid');
      dom.validationText.textContent = 'Estrutura .bbmodel válida';
    } else if (validation.status === 'warn') {
      dom.validationBadge.classList.add('is-warn');
      dom.validationText.textContent = 'Válida (armadura parcial)';
    } else {
      dom.validationBadge.classList.add('is-error');
      dom.validationText.textContent = `${validation.errors.length} erro(s) na estrutura`;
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

  /** Atualiza a prévia formatada do JSON .bbmodel na aba inspetora. */
  function renderJsonPreview() {
    if (!appState.scene) return;
    const includeFullBase64 = dom.optFullBase64.checked;
    const clone = deepClone(appState.scene.bbmodel);

    if (!includeFullBase64 && clone.textures && clone.textures[0]) {
      const rawLen = clone.textures[0].source.length;
      clone.textures[0].source = `${clone.textures[0].source.slice(0, 64)}... [PNG Base64: ${rawLen} chars — exportação completa]`;
    }

    dom.jsonPreview.textContent = JSON.stringify(clone, null, 2);
  }

  /** Atualiza a prévia ampliada da textura PNG e as amostras de cor da legenda UV. */
  function renderTexturePreview(preset, texture) {
    const tCtx = dom.texturePreviewCanvas.getContext('2d');
    tCtx.imageSmoothingEnabled = false;
    tCtx.clearRect(0, 0, dom.texturePreviewCanvas.width, dom.texturePreviewCanvas.height);
    tCtx.drawImage(
      texture.canvas,
      0,
      0,
      dom.texturePreviewCanvas.width,
      dom.texturePreviewCanvas.height
    );

    dom.swatches.gold.style.background = preset.palette.goldPrimary;
    dom.swatches.shade.style.background = preset.palette.goldShade;
    dom.swatches.secondary.style.background = preset.palette.secondary;
    dom.swatches.undersuit.style.background = preset.palette.underSuit;
    dom.swatches.back.style.background = preset.palette.backPrimary;
    dom.swatches.backAccent.style.background = preset.palette.backAccent;
  }

  /**
   * Pipeline principal de reconstrução:
   * gera o .bbmodel, valida, atualiza viewport 3D, Outliner, JSON e textura.
   */
  function rebuildAll() {
    const preset = getActivePreset();
    const scene = buildArmorBbmodel(preset);
    const validation = validateBbmodel(scene.bbmodel);

    appState.scene = scene;
    appState.validation = validation;

    // Limpa seleção antiga se o UUID não existir mais após rebuild
    appState.selectedNodeId = null;
    viewport.selectedCubeIds = null;
    viewport.selectedPivot = null;
    dom.hudSelectionLabel.textContent = 'Arraste para girar • Scroll para zoom';

    viewport.setModel(scene, preset.palette);
    renderOutlinerTree();
    renderValidation(validation);
    renderJsonPreview();
    renderTexturePreview(preset, scene.texture);

    // Atualiza estatísticas do HUD
    const fullJsonStr = JSON.stringify(scene.bbmodel, null, 2);
    const sizeKb = (new Blob([fullJsonStr]).size / 1024).toFixed(1);
    dom.hudPresetLabel.textContent = preset.name;
    dom.statBones.textContent = String(validation.totalGroups);
    dom.statCubes.textContent = String(validation.totalCubes);
    dom.statRes.textContent = `${preset.resolution}×${preset.resolution}`;
    dom.statSize.textContent = sizeKb;

    savePresets();
  }

  /* ==========================================================================
     8. EXPORTAÇÃO (.bbmodel via Blob, .png e Copiar JSON)
     ========================================================================== */

  /** Baixa imediatamente o arquivo .bbmodel via Blob + URL.createObjectURL. */
  function downloadBbmodel() {
    if (!appState.scene || !appState.validation) return;
    if (!appState.validation.isValid) {
      showToast('Corrija os erros de validação antes de exportar o .bbmodel.');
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

  /** Baixa a textura PNG gerada separadamente (opcional). */
  function downloadTexturePng() {
    if (!appState.scene) return;
    const tex = appState.scene.bbmodel.textures[0];
    const anchor = document.createElement('a');
    anchor.href = tex.source;
    anchor.download = tex.name || 'armadura_textura.png';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    showToast(`Textura "${tex.name}" exportada!`);
  }

  /** Copia o JSON completo do .bbmodel para a área de transferência. */
  async function copyJsonToClipboard() {
    if (!appState.scene) return;
    const jsonString = JSON.stringify(appState.scene.bbmodel, null, 2);
    try {
      await navigator.clipboard.writeText(jsonString);
      showToast('JSON .bbmodel completo copiado para a área de transferência!');
    } catch (_) {
      // Fallback para ambientes locais sem HTTPS/Clipboard API
      const ta = document.createElement('textarea');
      ta.value = jsonString;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('JSON .bbmodel copiado (modo compatibilidade)!');
    }
  }

  /* ==========================================================================
     9. LIGAÇÃO DE EVENTOS DA INTERFACE
     ========================================================================== */

  function bindEvents() {
    // Troca de preset
    dom.presetSelect.addEventListener('change', () => {
      appState.activePresetId = dom.presetSelect.value;
      syncControlsFromPreset();
      rebuildAll();
    });

    // Adicionar novo preset limpo
    dom.btnAddPreset.addEventListener('click', () => {
      const idx = appState.presets.length + 1;
      const newPreset = deepClone(DEFAULT_PRESETS[2]);
      newPreset.id = `custom_${Date.now()}`;
      newPreset.builtin = false;
      newPreset.name = `Nova Armadura #${idx}`;
      newPreset.filename = `nova_armadura_${idx}.bbmodel`;
      newPreset.modelIdentifier = `geometry.armor.nova_armadura_${idx}`;

      appState.presets.push(newPreset);
      appState.activePresetId = newPreset.id;
      renderPresetSelector();
      syncControlsFromPreset();
      rebuildAll();
      showToast(`Preset "${newPreset.name}" criado!`);
    });

    // Duplicar preset atual
    dom.btnDuplicatePreset.addEventListener('click', () => {
      const active = getActivePreset();
      const copy = deepClone(active);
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

    // Excluir preset selecionado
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

    // Edição de nome, arquivo e identificador
    dom.presetNameInput.addEventListener('input', () => {
      const p = getActivePreset();
      p.name = dom.presetNameInput.value || 'Armadura sem nome';
      const opt = dom.presetSelect.querySelector(`option[value="${p.id}"]`);
      if (opt) opt.textContent = p.name;
      dom.hudPresetLabel.textContent = p.name;
      savePresets();
    });

    dom.outputFilename.addEventListener('input', () => {
      const p = getActivePreset();
      p.filename = dom.outputFilename.value;
      rebuildAll();
    });

    dom.modelIdentifier.addEventListener('input', () => {
      const p = getActivePreset();
      p.modelIdentifier = dom.modelIdentifier.value;
      rebuildAll();
    });

    // Resolução, acessório traseiro e estilos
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

    // Paleta de cores
    Object.keys(dom.colors).forEach((key) => {
      dom.colors[key].addEventListener('input', () => {
        const val = dom.colors[key].value;
        getActivePreset().palette[key] = val;
        dom.hexLabels[key].textContent = val.toUpperCase();
        rebuildAll();
      });
    });

    // Restaurar paleta padrão
    dom.btnResetPalette.addEventListener('click', () => {
      const active = getActivePreset();
      const base = DEFAULT_PRESETS.find((d) => d.id === active.id) || DEFAULT_PRESETS[0];
      active.palette = deepClone(base.palette);
      syncControlsFromPreset();
      rebuildAll();
      showToast('Paleta restaurada.');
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

    // Resetar escalas
    dom.btnResetScales.addEventListener('click', () => {
      const active = getActivePreset();
      const base = DEFAULT_PRESETS.find((d) => d.id === active.id) || DEFAULT_PRESETS[0];
      active.scales = deepClone(base.scales);
      syncControlsFromPreset();
      rebuildAll();
      showToast('Proporções restauradas.');
    });

    // Toggles de ossos
    Object.keys(dom.bones).forEach((key) => {
      dom.bones[key].addEventListener('change', () => {
        getActivePreset().bones[key] = dom.bones[key].checked;
        rebuildAll();
      });
    });

    // Câmera presets
    document.querySelectorAll('.cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        viewport.setCameraPreset(btn.dataset.cam);
      });
    });

    // Toggles do viewport
    dom.optShowSteve.addEventListener('change', () => {
      viewport.showSteve = dom.optShowSteve.checked;
      viewport.render();
    });
    dom.optShowWireframe.addEventListener('change', () => {
      viewport.showWireframe = dom.optShowWireframe.checked;
      viewport.render();
    });
    dom.optShowBones.addEventListener('change', () => {
      viewport.showBones = dom.optShowBones.checked;
      viewport.render();
    });
    dom.optAutorotate.addEventListener('change', () => {
      viewport.autoRotate = dom.optAutorotate.checked;
    });

    // Zoom
    const updateZoomBtn = () => {
      dom.btnZoomReset.textContent = `${Math.round(viewport.zoom * 100)}%`;
    };
    viewport.onZoomChange = updateZoomBtn;

    dom.btnZoomIn.addEventListener('click', () => {
      viewport.zoom = clamp(viewport.zoom * 1.15, 0.55, 2.4);
      updateZoomBtn();
      viewport.render();
    });
    dom.btnZoomOut.addEventListener('click', () => {
      viewport.zoom = clamp(viewport.zoom * 0.87, 0.55, 2.4);
      updateZoomBtn();
      viewport.render();
    });
    dom.btnZoomReset.addEventListener('click', () => {
      viewport.zoom = 1.0;
      viewport.setCameraPreset('iso');
      document.querySelectorAll('.cam-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.cam === 'iso');
      });
      updateZoomBtn();
    });

    // Abas do painel inspetor (Outliner / JSON / Textura)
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

    // Clicar no badge de validação abre a aba Outliner/Relatório
    dom.validationBadge.addEventListener('click', () => {
      document.getElementById('tab-btn-outliner').click();
    });

    dom.btnClearSelection.addEventListener('click', () => {
      appState.selectedNodeId = null;
      viewport.selectedCubeIds = null;
      viewport.selectedPivot = null;
      dom.hudSelectionLabel.textContent = 'Arraste para girar • Scroll para zoom';
      viewport.render();
      renderOutlinerTree();
    });

    dom.optFullBase64.addEventListener('change', renderJsonPreview);
    dom.btnCopyJson.addEventListener('click', copyJsonToClipboard);
    dom.btnDownloadBbmodel.addEventListener('click', downloadBbmodel);
    dom.btnDownloadPng.addEventListener('click', downloadTexturePng);
  }

  /** Loop suave de animação para modo auto-rotação do viewport 3D. */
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
  bindEvents();
  rebuildAll();
  startRenderLoop();
})();

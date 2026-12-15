/**
 * Moteur de la typographie modulaire.
 *
 * Chaque "composant" (œil, panse, hampe…) est un bitmap de N×N cellules dessiné
 * par l'utilisateur. Chaque lettre est une "recette" qui assemble ces composants
 * (miroir, rotation, découpe, mise à l'échelle, décalage) dans trois zones
 * verticales : ascendante (a), hauteur d'x (x) et descendante (d).
 * Modifier un composant modifie donc toutes les lettres qui l'utilisent.
 */

export const N = 32; // résolution d'un module (grille de dessin)
export const GLYPH_H = N * 3; // zone ascendante + hauteur d'x + zone descendante
export const BASELINE = N * 2;

export type ComponentKey =
  | "oeil"
  | "panse"
  | "hampe"
  | "jinf"
  | "jsup"
  | "diagonale"
  | "empattement";

export type Bitmap = Uint8Array;

export interface StepInfo {
  key: ComponentKey;
  label: string;
  title: string;
  hint: string;
  reference: ComponentKey | null; // calque fantôme affiché par défaut
}

/** Ordre des étapes, repris des écrans Figma. */
export const STEPS: StepInfo[] = [
  {
    key: "oeil",
    label: "Œil",
    title: "Designer les yeux de votre typographie",
    hint: "L'œil est la partie fermée du « e » : dessinez la boucle supérieure et sa barre horizontale. Retourné, il devient l'œil du « a ».",
    reference: "panse",
  },
  {
    key: "panse",
    label: "Panse",
    title: "Designer les panses de votre typographie",
    hint: "La panse est la forme ronde des lettres b, d, o, p, q. Découpée, elle sert aussi aux arches (n, m, h, u) et aux courbes (c, e, s…).",
    reference: "hampe",
  },
  {
    key: "hampe",
    label: "Hampe",
    title: "Designer les hampes de votre typographie",
    hint: "La hampe est le fût vertical, dessiné contre le bord gauche de la grille. Il est mis en miroir pour les fûts de droite.",
    reference: "panse",
  },
  {
    key: "jinf",
    label: "Jambage inf.",
    title: "Designer les jambages inférieurs de votre typographie",
    hint: "Le jambage inférieur descend sous la ligne de base (p, q, g, j). Il prolonge la hampe : gardez-le contre le bord gauche.",
    reference: "hampe",
  },
  {
    key: "jsup",
    label: "Jambage sup.",
    title: "Designer les jambages supérieurs de votre typographie",
    hint: "Le jambage supérieur monte au-dessus de la hauteur d'x (b, d, h, k, l). Sa base se raccorde au haut de la hampe.",
    reference: "hampe",
  },
  {
    key: "diagonale",
    label: "Diagonale",
    title: "Designer les diagonales de votre typographie",
    hint: "Tracez une diagonale du coin haut-gauche au coin bas-droit. Elle est retournée et compressée pour v, w, x, y, z et k.",
    reference: null,
  },
  {
    key: "empattement",
    label: "Empattement",
    title: "Designer l'empattement de votre typographie",
    hint: "L'empattement est le pied posé sous les fûts. Le fantôme montre la hampe : dessinez l'empattement en bas, centré sur elle. Laissez vide pour une linéale.",
    reference: "hampe",
  },
];

export const COMPONENT_KEYS = STEPS.map((s) => s.key);

/** Décalage horizontal de la grille d'empattement par rapport à la hampe. */
export const SERIF_OFFSET = 8;

// ---------------------------------------------------------------------------
// Bitmaps

export const emptyBitmap = (): Bitmap => new Uint8Array(N * N);

export function encode(b: Bitmap): string {
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i] ? "1" : "0";
  return s;
}

export function decode(s: string | undefined): Bitmap {
  const b = emptyBitmap();
  if (!s) return b;
  for (let i = 0; i < b.length && i < s.length; i++) b[i] = s.charCodeAt(i) === 49 ? 1 : 0;
  return b;
}

export const isEmpty = (b: Bitmap) => !b.some((v) => v);

export type Components = Record<ComponentKey, Bitmap>;

/** Largeur du fût, déduite de la hampe dessinée (sert aux m, w, points…). */
export function stemWidth(hampe: Bitmap): number {
  let max = 0;
  for (let y = 0; y < N; y++)
    for (let x = N - 1; x >= 0; x--)
      if (hampe[y * N + x]) {
        max = Math.max(max, x + 1);
        break;
      }
  return Math.min(Math.max(max || 4, 1), N / 2);
}

// ---------------------------------------------------------------------------
// Recettes

type Zone = "a" | "x" | "d";

interface Layer {
  c: ComponentKey;
  z: Zone;
  fx?: boolean;
  fy?: boolean;
  rot?: boolean; // rotation de 90° horaire
  clip?: [number, number, number, number]; // fractions x0 y0 x1 y1 (après miroir/rotation)
  sx?: number;
  sy?: number;
  dx?: number; // en cellules
  dy?: number;
}

const L = (c: ComponentKey, z: Zone, o: Partial<Layer> = {}): Layer => ({ c, z, ...o });

const TOP: [number, number, number, number] = [0, 0, 1, 0.5];
const BOTTOM: [number, number, number, number] = [0, 0.5, 1, 1];

function recipes(sw: number): Record<string, Layer[]> {
  const m = N - sw; // décalage d'un second module qui partage un fût
  const dot = (fx = false) =>
    L("hampe", "a", { fx, clip: [0, 0, 1, sw / N], dy: N - sw - Math.max(3, Math.round(sw / 1.5)) });
  const foot = (z: Zone = "x") => L("empattement", z, { dx: -SERIF_OFFSET });
  const footR = (z: Zone = "x", dx = 0) => L("empattement", z, { fx: true, dx: SERIF_OFFSET + dx });

  return {
    a: [
      L("oeil", "x", { fx: true, fy: true }),
      L("hampe", "x", { fx: true }),
      L("panse", "x", { clip: [0, 0, 1, 0.3] }),
      footR(),
    ],
    b: [L("jsup", "a"), L("hampe", "x"), L("panse", "x")],
    c: [
      L("panse", "x", { clip: [0, 0, 0.55, 1] }),
      L("panse", "x", { clip: [0.55, 0, 1, 0.3] }),
      L("panse", "x", { clip: [0.55, 0.7, 1, 1] }),
    ],
    d: [L("jsup", "a", { fx: true }), L("hampe", "x", { fx: true }), L("panse", "x"), footR()],
    e: [
      L("oeil", "x"),
      L("panse", "x", { clip: [0, 0.5, 0.6, 1] }),
      L("panse", "x", { clip: [0.6, 0.72, 1, 1] }),
    ],
    f: [
      L("jsup", "a"),
      L("panse", "a", { clip: [0, 0, 0.8, 0.5] }),
      L("hampe", "x"),
      L("empattement", "x", { fy: true, dx: -SERIF_OFFSET }),
      foot(),
    ],
    g: [
      L("panse", "x"),
      L("hampe", "x", { fx: true }),
      L("jinf", "d", { fx: true, clip: [0, 0, 1, 0.75] }),
      L("panse", "d", { clip: [0, 0.5, 1, 1], dy: -N / 4 }),
    ],
    h: [L("jsup", "a"), L("hampe", "x"), L("panse", "x", { clip: TOP }), L("hampe", "x", { fx: true }), foot(), footR()],
    i: [dot(), L("hampe", "x"), foot()],
    j: [dot(true), L("hampe", "x", { fx: true }), L("jinf", "d", { fx: true }), L("panse", "d", { clip: [0.3, 0.5, 1, 1] })],
    k: [
      L("jsup", "a"),
      L("hampe", "x"),
      L("diagonale", "x", { fx: true, clip: TOP }),
      L("diagonale", "x", { clip: BOTTOM }),
      foot(),
    ],
    l: [L("jsup", "a"), L("hampe", "x"), foot()],
    m: [
      L("hampe", "x"),
      L("panse", "x", { clip: TOP }),
      L("hampe", "x", { fx: true }),
      L("panse", "x", { clip: TOP, dx: m }),
      L("hampe", "x", { fx: true, dx: m }),
      foot(),
      footR("x", m),
    ],
    n: [L("hampe", "x"), L("panse", "x", { clip: TOP }), L("hampe", "x", { fx: true }), foot(), footR()],
    o: [L("panse", "x")],
    p: [L("hampe", "x"), L("panse", "x"), L("jinf", "d"), foot("d")],
    q: [L("hampe", "x", { fx: true }), L("panse", "x"), L("jinf", "d", { fx: true }), footR("d")],
    r: [L("hampe", "x"), L("panse", "x", { clip: [0, 0, 0.75, 0.5] }), foot()],
    s: [
      L("panse", "x", { sy: 0.5, clip: [0, 0, 0.5, 1] }),
      L("panse", "x", { sy: 0.5, clip: [0.5, 0, 1, 0.35] }),
      L("panse", "x", { sy: 0.5, clip: [0.5, 0, 1, 1], dy: N / 2 }),
      L("panse", "x", { sy: 0.5, clip: [0, 0.65, 0.5, 1], dy: N / 2 }),
    ],
    t: [
      L("jsup", "a", { clip: [0, 0.4, 1, 1] }),
      L("hampe", "x"),
      L("empattement", "x", { fy: true, dx: -SERIF_OFFSET }),
      L("panse", "x", { clip: [0, 0.55, 0.75, 1] }),
    ],
    u: [L("hampe", "x"), L("hampe", "x", { fx: true }), L("panse", "x", { clip: BOTTOM }), footR()],
    v: [L("diagonale", "x", { sx: 0.5 }), L("diagonale", "x", { fx: true, sx: 0.5, dx: N / 2 })],
    w: [
      L("diagonale", "x", { sx: 0.5 }),
      L("diagonale", "x", { fx: true, sx: 0.5, dx: N / 2 }),
      L("diagonale", "x", { sx: 0.5, dx: m }),
      L("diagonale", "x", { fx: true, sx: 0.5, dx: m + N / 2 }),
    ],
    x: [L("diagonale", "x"), L("diagonale", "x", { fx: true })],
    y: [
      L("diagonale", "x", { sx: 0.5 }),
      L("diagonale", "x", { fx: true, sx: 0.5, dx: N / 2 }),
      L("diagonale", "d", { fx: true, sx: 0.5 }),
    ],
    z: [L("hampe", "x", { rot: true }), L("hampe", "x", { rot: true, fy: true }), L("diagonale", "x", { fx: true })],
    ".": [L("hampe", "x", { clip: [0, 1 - sw / N, 1, 1] })],
    ",": [L("hampe", "x", { clip: [0, 1 - sw / N, 1, 1] }), L("jinf", "d", { clip: [0, 0, 1, 0.25] })],
    "-": [L("hampe", "x", { rot: true, sx: 0.6, dy: N / 2 - sw / 2 })],
    "'": [L("jsup", "a", { clip: [0, 0, 1, 0.35] })],
    "!": [L("jsup", "a", { clip: [0, 0.2, 1, 1] }), L("hampe", "x", { clip: [0, 0, 1, 0.55] }), L("hampe", "x", { clip: [0, 1 - sw / N, 1, 1] })],
    ":": [L("hampe", "x", { clip: [0, 0, 1, sw / N], dy: N / 4 }), L("hampe", "x", { clip: [0, 1 - sw / N, 1, 1] })],
  };
}

export const ALPHABET = "abcdefghijklmnopqrstuvwxyz";
export const SUPPORTED = ALPHABET + ".,-'!:";

/** Lettres utilisant chaque composant (pour l'aperçu de chaque étape). */
export function lettersUsing(key: ComponentKey): string {
  const r = recipes(4);
  return ALPHABET.split("")
    .filter((ch) => r[ch].some((l) => l.c === key))
    .join("");
}

// ---------------------------------------------------------------------------
// Rendu d'un glyphe

export interface Glyph {
  /** cellules remplies, coordonnées relatives (x ≥ 0, y dans 0..GLYPH_H) */
  cells: Array<[number, number]>;
  width: number; // largeur de l'encre en cellules
  space?: boolean;
}

const ZONE_Y: Record<Zone, number> = { a: 0, x: N, d: 2 * N };

function renderLayer(layer: Layer, bmp: Bitmap, set: (x: number, y: number) => void) {
  const [cx0, cy0, cx1, cy1] = layer.clip ?? [0, 0, 1, 1];
  const sx = layer.sx ?? 1;
  const sy = layer.sy ?? 1;
  const ox = layer.dx ?? 0;
  const oy = ZONE_Y[layer.z] + (layer.dy ?? 0);
  for (let v = 0; v < N; v++) {
    for (let u = 0; u < N; u++) {
      if (!bmp[v * N + u]) continue;
      let a = u;
      let b = v;
      if (layer.rot) [a, b] = [N - 1 - v, u];
      if (layer.fx) a = N - 1 - a;
      if (layer.fy) b = N - 1 - b;
      const fxr = (a + 0.5) / N;
      const fyr = (b + 0.5) / N;
      if (fxr < cx0 || fxr > cx1 || fyr < cy0 || fyr > cy1) continue;
      const x0 = Math.floor(a * sx);
      const x1 = Math.max(x0 + 1, Math.floor((a + 1) * sx));
      const y0 = Math.floor(b * sy);
      const y1 = Math.max(y0 + 1, Math.floor((b + 1) * sy));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(ox + x, oy + y);
    }
  }
}

export function buildGlyphs(comps: Components): Record<string, Glyph> {
  const sw = stemWidth(comps.hampe);
  const r = recipes(sw);
  const out: Record<string, Glyph> = {};
  for (const ch of Object.keys(r)) {
    const seen = new Set<number>();
    const raw: Array<[number, number]> = [];
    const set = (x: number, y: number) => {
      if (y < 0 || y >= GLYPH_H) return;
      const k = (x + 1000) * 1000 + y;
      if (seen.has(k)) return;
      seen.add(k);
      raw.push([x, y]);
    };
    for (const layer of r[ch]) renderLayer(layer, comps[layer.c], set);
    if (!raw.length) {
      out[ch] = { cells: [], width: N / 2 };
      continue;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    for (const [x] of raw) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    out[ch] = { cells: raw.map(([x, y]) => [x - minX, y]), width: maxX - minX + 1 };
  }
  out[" "] = { cells: [], width: Math.round(N * 0.45), space: true };
  return out;
}

// ---------------------------------------------------------------------------
// Mise en page d'un texte

export interface LaidOutGlyph {
  glyph: Glyph;
  x: number; // en cellules
}

export function layoutLine(text: string, glyphs: Record<string, Glyph>, spacing: number) {
  const items: LaidOutGlyph[] = [];
  let x = 0;
  for (const raw of text.toLowerCase()) {
    const ch = normalizeChar(raw);
    const g = glyphs[ch] ?? glyphs[" "];
    items.push({ glyph: g, x });
    x += g.width + spacing;
  }
  return { items, width: Math.max(0, x - spacing) };
}

function normalizeChar(ch: string): string {
  const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (base === "œ") return "o";
  if (base === "æ") return "a";
  if (base === "’") return "'";
  return base;
}

/** Dessine une ligne de texte sur un canvas 2D. */
export function drawLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  glyphs: Record<string, Glyph>,
  opts: { x: number; y: number; cell: number; spacing: number; color: string },
) {
  const { items } = layoutLine(text, glyphs, opts.spacing);
  ctx.fillStyle = opts.color;
  const c = opts.cell;
  for (const it of items) {
    for (const [gx, gy] of it.glyph.cells) {
      // léger recouvrement pour éviter les liserés entre cellules
      ctx.fillRect(opts.x + (it.x + gx) * c, opts.y + gy * c, c + 0.5, c + 0.5);
    }
  }
}

// ---------------------------------------------------------------------------
// Typographies de base (pour « partir d'une typographie existante »)

function make(fn: (x: number, y: number) => boolean): Bitmap {
  const b = emptyBitmap();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) b[y * N + x] = fn(x, y) ? 1 : 0;
  return b;
}

function generatePreset(t: number, serif: boolean): Components {
  const c = (N - 1) / 2;
  const R = N / 2;
  const dist = (x: number, y: number) => Math.hypot(x - c, y - c);
  const ring = (x: number, y: number) => {
    const d = dist(x, y);
    return d < R && d >= R - t;
  };
  return {
    oeil: make((x, y) => (y <= c && ring(x, y)) || (y >= c - t / 2 && y < c + t / 2 && dist(x, y) < R)),
    panse: make(ring),
    hampe: make((x) => x < t),
    jinf: make((x) => x < t),
    jsup: make((x) => x < t),
    diagonale: make((x, y) => Math.abs(x - y) < t * 0.75),
    empattement: serif
      ? make((x, y) => y >= N - Math.max(2, Math.round(t * 0.8)) && x >= SERIF_OFFSET - t && x < SERIF_OFFSET + 2 * t)
      : emptyBitmap(),
  };
}

export interface Preset {
  id: string;
  name: string;
  description: string;
  comps: () => Components;
}

export const PRESETS: Preset[] = [
  { id: "grotesque", name: "Grotesque", description: "Linéale régulière", comps: () => generatePreset(4, false) },
  { id: "fine", name: "Filaire", description: "Linéale très fine", comps: () => generatePreset(2, false) },
  { id: "grasse", name: "Grasse", description: "Linéale noire", comps: () => generatePreset(8, false) },
  { id: "mecane", name: "Mécane", description: "Empattements carrés", comps: () => generatePreset(5, true) },
];

export function emptyComponents(): Components {
  return Object.fromEntries(COMPONENT_KEYS.map((k) => [k, emptyBitmap()])) as Components;
}

import { BASELINE, GLYPH_H, type Components, type Glyph, buildGlyphs } from "./glyphs";
import type { Typo } from "./storage";

const UNIT = 16; // unités de fonte par cellule → x-height 512, ascendante 1024
const UPM = 1024;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "typo";

/** Génère un vrai fichier de police .otf, installable sur l'ordinateur. */
export async function exportOTF(typo: Typo, comps: Components) {
  const opentype = await import("opentype.js");
  const glyphs = buildGlyphs(comps);
  const spacing = typo.spacing;

  const toPath = (g: Glyph) => {
    const path = new opentype.Path();
    // on fusionne les cellules contiguës d'une même ligne en rectangles
    const rows = new Map<number, number[]>();
    for (const [x, y] of g.cells) {
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y)!.push(x);
    }
    const left = (spacing / 2) * UNIT;
    for (const [y, xs] of rows) {
      xs.sort((a, b) => a - b);
      let start = xs[0];
      let prev = xs[0];
      const flush = (s: number, e: number) => {
        const x0 = left + s * UNIT;
        const x1 = left + (e + 1) * UNIT;
        const yTop = (BASELINE - y) * UNIT;
        const yBot = yTop - UNIT;
        path.moveTo(x0, yBot);
        path.lineTo(x1, yBot);
        path.lineTo(x1, yTop);
        path.lineTo(x0, yTop);
        path.close();
      };
      for (let i = 1; i < xs.length; i++) {
        if (xs[i] !== prev + 1) {
          flush(start, prev);
          start = xs[i];
        }
        prev = xs[i];
      }
      flush(start, prev);
    }
    return path;
  };

  const list = [
    new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: 16 * UNIT, path: new opentype.Path() }),
  ];
  const add = (ch: string, g: Glyph, name: string) =>
    list.push(
      new opentype.Glyph({
        name,
        unicode: ch.codePointAt(0)!,
        advanceWidth: (g.width + spacing) * UNIT,
        path: toPath(g),
      }),
    );
  for (const [ch, g] of Object.entries(glyphs)) {
    const name = ch === " " ? "space" : /[a-z]/.test(ch) ? ch : `uni${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
    add(ch, g, name);
    // les capitales reprennent les bas-de-casse (typographie unicase)
    if (/[a-z]/.test(ch)) add(ch.toUpperCase(), g, ch.toUpperCase());
  }

  const font = new opentype.Font({
    familyName: typo.name || "Typo",
    styleName: "Regular",
    unitsPerEm: UPM,
    ascender: BASELINE * UNIT,
    descender: -(GLYPH_H - BASELINE) * UNIT,
    glyphs: list,
  });
  download(new Blob([font.toArrayBuffer()], { type: "font/otf" }), `${slug(typo.name)}.otf`);
}

export function exportPNG(canvas: HTMLCanvasElement, name: string) {
  canvas.toBlob((b) => b && download(b, `${slug(name)}-specimen.png`), "image/png");
}

export function exportJSON(typo: Typo) {
  download(new Blob([JSON.stringify(typo, null, 2)], { type: "application/json" }), `${slug(typo.name)}.typo.json`);
}

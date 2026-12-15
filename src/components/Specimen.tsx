"use client";

import { useMemo, useState } from "react";
import GlyphText from "./GlyphText";
import { ALPHABET, GLYPH_H, type Glyph, STEPS, buildGlyphs, drawLine, layoutLine } from "@/lib/glyphs";
import { exportJSON, exportOTF, exportPNG } from "@/lib/export";
import { type Typo, decodeComps, upsert } from "@/lib/storage";

interface Props {
  typo: Typo;
  onHome: () => void;
  onEdit: (t: Typo) => void;
}

const PANGRAM = "portez ce vieux whisky au juge blond qui fume";

function renderPoster(typo: Typo, glyphs: Record<string, Glyph>): HTMLCanvasElement {
  const W = 1600;
  const H = 2200;
  const M = 100;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#d9d9d9";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#141414";
  ctx.font = "500 22px system-ui, sans-serif";
  ctx.fillText("SPÉCIMEN — TYPO MODULAIRE", M, M);
  ctx.fillText(new Date().toLocaleDateString("fr-FR"), W - M - 140, M);
  ctx.fillRect(M, M + 20, W - 2 * M, 2);

  const line = (text: string, y: number, maxCell: number) => {
    const w = layoutLine(text, glyphs, typo.spacing).width || 1;
    const cell = Math.min(maxCell, (W - 2 * M) / w);
    drawLine(ctx, text, glyphs, { x: M, y, cell, spacing: typo.spacing, color: "#141414" });
    return y + GLYPH_H * cell;
  };
  let y = M + 60;
  y = line(typo.name.toLowerCase() || "typo", y, 9) + 30;
  y = line("abcdefghijklm", y, 6);
  y = line("nopqrstuvwxyz", y, 6) + 30;
  for (const word of PANGRAM.split(" ").reduce<string[]>((acc, w) => {
    const last = acc[acc.length - 1];
    if (last && layoutLine(`${last} ${w}`, glyphs, typo.spacing).width * 2.4 < W - 2 * M) acc[acc.length - 1] = `${last} ${w}`;
    else acc.push(w);
    return acc;
  }, [])) {
    y = line(word, y, 2.4);
  }
  ctx.font = "500 22px system-ui, sans-serif";
  ctx.fillRect(M, H - M - 40, W - 2 * M, 2);
  ctx.fillText(`${typo.name} · ${STEPS.length} composants · grille 32 × 32`, M, H - M);
  return cv;
}

export default function Specimen({ typo: initial, onHome, onEdit }: Props) {
  const [typo, setTypo] = useState(initial);
  const [text, setText] = useState("tapez ici pour essayer votre typographie");
  const [dark, setDark] = useState(false);
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const comps = useMemo(() => decodeComps(typo.comps), [typo.comps]);
  const glyphs = useMemo(() => buildGlyphs(comps), [comps]);

  const update = (patch: Partial<Typo>) => {
    const next = { ...typo, ...patch };
    setTypo(next);
    upsert(next);
  };

  const ink = dark ? "#f2f2f2" : "#141414";

  return (
    <main className={`screen screen-specimen ${dark ? "is-dark" : ""}`}>
      <header className="topbar topbar-specimen">
        <button className="link" onClick={onHome}>
          ← mes typographies
        </button>
        <input className="name-input" value={typo.name} onChange={(e) => update({ name: e.target.value })} aria-label="Nom de la typographie" />
        <div className="topbar-right">
          <label className="slider">
            approche
            <input type="range" min={0} max={16} value={typo.spacing} onChange={(e) => update({ spacing: Number(e.target.value) })} />
          </label>
          <button className="link" onClick={() => setDark((d) => !d)}>
            {dark ? "fond clair" : "fond sombre"}
          </button>
          <button className="link" onClick={() => onEdit(typo)}>
            modifier les formes
          </button>
        </div>
      </header>

      <div className="specimen-body">
        <section className="spec-section">
          <div className="spec-label">nom</div>
          <GlyphText text={typo.name || "typo"} glyphs={glyphs} cell={5} spacing={typo.spacing} color={ink} fit />
        </section>

        <section className="spec-section">
          <div className="spec-label">alphabet</div>
          <GlyphText text="abcdefghijklm" glyphs={glyphs} cell={3} spacing={typo.spacing} color={ink} fit />
          <GlyphText text="nopqrstuvwxyz" glyphs={glyphs} cell={3} spacing={typo.spacing} color={ink} fit />
          <GlyphText text=".,-'!:" glyphs={glyphs} cell={1.5} spacing={typo.spacing} color={ink} />
        </section>

        <section className="spec-section">
          <div className="spec-label">glyphes</div>
          <div className="glyph-grid">
            {ALPHABET.split("").map((ch) => (
              <div key={ch} className="glyph-cell">
                <GlyphText text={ch} glyphs={glyphs} cell={1.2} spacing={0} color={ink} guides />
                <span>{ch}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="spec-section">
          <div className="spec-label">corps</div>
          {[1.6, 0.9, 0.5, 0.3].map((c) => (
            <div key={c} className="size-row">
              <span className="size-tag">{Math.round(c * GLYPH_H)} px</span>
              <GlyphText text={PANGRAM} glyphs={glyphs} cell={c} spacing={typo.spacing} color={ink} wrap />
            </div>
          ))}
        </section>

        <section className="spec-section">
          <div className="spec-label">essayer</div>
          <textarea className="try-input" value={text} onChange={(e) => setText(e.target.value)} rows={2} />
          <GlyphText text={text} glyphs={glyphs} cell={1.2} spacing={typo.spacing} color={ink} wrap />
        </section>
      </div>

      <footer className="specimen-footer">
        <span className="muted">Les capitales reprennent les bas-de-casse (police unicase).</span>
        <div className="export">
          {menu && (
            <div className="export-menu" role="menu">
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await exportOTF(typo, comps);
                  } finally {
                    setBusy(false);
                    setMenu(false);
                  }
                }}
              >
                Police .otf <small>installable</small>
              </button>
              <button
                onClick={() => {
                  exportPNG(renderPoster(typo, glyphs), typo.name);
                  setMenu(false);
                }}
              >
                Spécimen .png <small>affiche</small>
              </button>
              <button
                onClick={() => {
                  exportJSON(typo);
                  setMenu(false);
                }}
              >
                Sources .json <small>sauvegarde</small>
              </button>
            </div>
          )}
          <button className="btn" onClick={() => setMenu((m) => !m)}>
            exporter
          </button>
        </div>
      </footer>
    </main>
  );
}

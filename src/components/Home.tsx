"use client";

import { useMemo, useState } from "react";
import GlyphText from "./GlyphText";
import { PRESETS, buildGlyphs, emptyComponents } from "@/lib/glyphs";
import { type Typo, createTypo, decodeComps, nextDefaultName, remove } from "@/lib/storage";

interface Props {
  typos: Typo[];
  onOpen: (t: Typo) => void;
  onCreate: (t: Typo) => void;
  onChanged: () => void;
}

function TypoCard({ typo, onOpen, onDelete }: { typo: Typo; onOpen: () => void; onDelete: () => void }) {
  const glyphs = useMemo(() => buildGlyphs(decodeComps(typo.comps)), [typo]);
  return (
    <div className="card">
      <button className="card-tile" onClick={onOpen} title={`Ouvrir ${typo.name}`}>
        <GlyphText text="ag" glyphs={glyphs} cell={1.1} spacing={typo.spacing} />
      </button>
      <div className="card-label">
        <span>{typo.name}</span>
        <button
          className="card-delete"
          title="Supprimer"
          onClick={() => {
            if (confirm(`Supprimer « ${typo.name} » ? Cette action est définitive.`)) onDelete();
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
}

export default function Home({ typos, onOpen, onCreate, onChanged }: Props) {
  const [modal, setModal] = useState<null | "question" | "base">(null);
  const [base, setBase] = useState<string>("");

  const startFromScratch = () => onCreate(createTypo(emptyComponents(), nextDefaultName()));

  const startFromBase = () => {
    if (!base) return;
    const preset = PRESETS.find((p) => `preset:${p.id}` === base);
    const own = typos.find((t) => `typo:${t.id}` === base);
    const comps = preset ? preset.comps() : own ? decodeComps(own.comps) : emptyComponents();
    const t = createTypo(comps, nextDefaultName());
    if (own) t.spacing = own.spacing;
    onCreate(t);
  };

  return (
    <main className="screen screen-home">
      <header className="home-header">
        <h1>Typo modulaire</h1>
        <p>Dessinez sept formes, obtenez un alphabet.</p>
      </header>

      <section className="cards">
        <div className="card">
          <button className="card-tile card-new" onClick={() => setModal("question")} aria-label="Créer une nouvelle typographie">
            +
          </button>
          <div className="card-label">créer une nouvelle typographie</div>
        </div>
        {typos.map((t) => (
          <TypoCard
            key={t.id}
            typo={t}
            onOpen={() => onOpen(t)}
            onDelete={() => {
              remove(t.id);
              onChanged();
            }}
          />
        ))}
      </section>

      {modal && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            {modal === "question" ? (
              <>
                <p>Voulez-vous partir d&apos;une typographie déjà existante ?</p>
                <div className="modal-actions">
                  <button className="btn" onClick={() => setModal("base")} autoFocus>
                    Oui
                  </button>
                  <button className="btn" onClick={startFromScratch}>
                    Non
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>De quelle typographie souhaitez-vous partir ?</p>
                <select className="select" value={base} onChange={(e) => setBase(e.target.value)} autoFocus>
                  <option value="" disabled>
                    Sélectionner la typographie de base
                  </option>
                  <optgroup label="Typographies de base">
                    {PRESETS.map((p) => (
                      <option key={p.id} value={`preset:${p.id}`}>
                        {p.name} — {p.description}
                      </option>
                    ))}
                  </optgroup>
                  {typos.length > 0 && (
                    <optgroup label="Mes typographies">
                      {typos.map((t) => (
                        <option key={t.id} value={`typo:${t.id}`}>
                          {t.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <BasePreview base={base} typos={typos} />
                <div className="modal-actions modal-actions-end">
                  <button className="btn" onClick={startFromBase} disabled={!base}>
                    Commencer
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function BasePreview({ base, typos }: { base: string; typos: Typo[] }) {
  const data = useMemo(() => {
    const preset = PRESETS.find((p) => `preset:${p.id}` === base);
    const own = typos.find((t) => `typo:${t.id}` === base);
    if (preset) return { glyphs: buildGlyphs(preset.comps()), spacing: 5 };
    if (own) return { glyphs: buildGlyphs(decodeComps(own.comps)), spacing: own.spacing };
    return null;
  }, [base, typos]);
  if (!data) return null;
  return (
    <div className="base-preview">
      <GlyphText text="abcdefghijklm" glyphs={data.glyphs} cell={0.6} spacing={data.spacing} color="#f2f2f2" fit />
      <GlyphText text="nopqrstuvwxyz" glyphs={data.glyphs} cell={0.6} spacing={data.spacing} color="#f2f2f2" fit />
    </div>
  );
}

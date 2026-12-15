"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GlyphText from "./GlyphText";
import PixelEditor, { type Tool } from "./PixelEditor";
import {
  type Bitmap,
  type ComponentKey,
  type Components,
  N,
  SERIF_OFFSET,
  STEPS,
  buildGlyphs,
  emptyBitmap,
  lettersUsing,
} from "@/lib/glyphs";
import { type Typo, decodeComps, encodeComps, upsert } from "@/lib/storage";

interface Props {
  typo: Typo;
  onHome: () => void;
  onSpecimen: (t: Typo) => void;
}

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] = [
  { id: "crayon", label: "Crayon", key: "b", icon: <path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" /> },
  { id: "gomme", label: "Gomme", key: "e", icon: <path d="M8 20h12M5 15l9-9 5 5-9 9H8z" /> },
  { id: "ligne", label: "Ligne", key: "l", icon: <path d="M5 19L19 5" /> },
  { id: "rect", label: "Rectangle", key: "r", icon: <rect x="5" y="6" width="14" height="12" /> },
  { id: "rectPlein", label: "Rectangle plein", key: "shift+r", icon: <rect x="5" y="6" width="14" height="12" fill="currentColor" /> },
  { id: "ellipse", label: "Ellipse", key: "o", icon: <ellipse cx="12" cy="12" rx="7" ry="7" /> },
  { id: "ellipsePleine", label: "Ellipse pleine", key: "shift+o", icon: <ellipse cx="12" cy="12" rx="7" ry="7" fill="currentColor" /> },
  { id: "remplir", label: "Remplir / vider une zone", key: "g", icon: <path d="M6 11l6-6 7 7-6 6zM19 15c0 2 1 3 1 4a1 1 0 01-2 0c0-1 1-2 1-4z" /> },
];

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      {children}
    </svg>
  );
}

function useGridSize() {
  const [size, setSize] = useState(448);
  useEffect(() => {
    const f = () => {
      const s = Math.min(window.innerHeight - 260, window.innerWidth * 0.42, 560);
      setSize(Math.max(256, Math.floor(s / N) * N));
    };
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return size;
}

export default function Editor({ typo: initial, onHome, onSpecimen }: Props) {
  const [typo, setTypo] = useState(initial);
  const [comps, setComps] = useState<Components>(() => decodeComps(initial.comps));
  const [step, setStep] = useState(Math.min(initial.step, STEPS.length - 1));
  const [tool, setTool] = useState<Tool>("crayon");
  const [brush, setBrush] = useState(2);
  const [symX, setSymX] = useState(false);
  const [symY, setSymY] = useState(false);
  const [refKey, setRefKey] = useState<ComponentKey | "none">(STEPS[step].reference ?? "none");
  const undo = useRef<Record<string, Bitmap[]>>({});
  const redo = useRef<Record<string, Bitmap[]>>({});
  const committed = useRef<Components>(comps);
  const [, force] = useState(0);
  const size = useGridSize();

  const info = STEPS[step];
  const key = info.key;
  const glyphs = useMemo(() => buildGlyphs(comps), [comps]);
  const letters = useMemo(() => lettersUsing(key), [key]);

  const persist = useCallback(
    (c: Components, patch: Partial<Typo> = {}) => {
      setTypo((t) => {
        const next = { ...t, ...patch, comps: encodeComps(c) };
        upsert(next);
        return next;
      });
    },
    [],
  );

  const setBitmap = useCallback(
    (b: Bitmap, commit: boolean) => {
      if (!commit) {
        setComps((c) => ({ ...c, [key]: b }));
        return;
      }
      (undo.current[key] ??= []).push(committed.current[key]);
      if (undo.current[key].length > 100) undo.current[key].shift();
      redo.current[key] = [];
      const next = { ...committed.current, [key]: b };
      committed.current = next;
      setComps(next);
      persist(next);
    },
    [key, persist],
  );

  const replace = (b: Bitmap) => setBitmap(b, true);

  const doUndo = useCallback(() => {
    const prev = undo.current[key]?.pop();
    if (!prev) return;
    (redo.current[key] ??= []).push(committed.current[key]);
    const next = { ...committed.current, [key]: prev };
    committed.current = next;
    setComps(next);
    persist(next);
    force((n) => n + 1);
  }, [key, persist]);

  const doRedo = useCallback(() => {
    const nx = redo.current[key]?.pop();
    if (!nx) return;
    (undo.current[key] ??= []).push(committed.current[key]);
    const next = { ...committed.current, [key]: nx };
    committed.current = next;
    setComps(next);
    persist(next);
    force((n) => n + 1);
  }, [key, persist]);

  const goStep = (s: number) => {
    if (s >= STEPS.length) {
      const t = { ...typo, comps: encodeComps(comps), step: STEPS.length };
      upsert(t);
      onSpecimen(t);
      return;
    }
    setStep(s);
    setRefKey(STEPS[s].reference ?? "none");
    persist(comps, { step: Math.max(typo.step, s) });
  };

  // raccourcis clavier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, select, textarea")) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && k === "y") {
        e.preventDefault();
        doRedo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = TOOLS.find((t) => t.key === (e.shiftKey ? `shift+${k}` : k));
      if (t) setTool(t.id);
      else if (k === "x") setSymX((v) => !v);
      else if (k === "y") setSymY((v) => !v);
      else if (k >= "1" && k <= "4") setBrush(Number(k));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doUndo, doRedo]);

  const transform = (fn: (x: number, y: number, src: Bitmap) => number) => {
    const src = comps[key];
    const b = emptyBitmap();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) b[y * N + x] = fn(x, y, src) ? 1 : 0;
    replace(b);
  };

  const ghost = refKey === "none" ? null : comps[refKey];
  const ghostOffset = key === "empattement" && refKey === "hampe" ? SERIF_OFFSET : 0;
  const canUndo = (undo.current[key]?.length ?? 0) > 0;
  const canRedo = (redo.current[key]?.length ?? 0) > 0;

  return (
    <main className="screen screen-editor">
      <header className="topbar">
        <button className="link" onClick={onHome}>
          ← mes typographies
        </button>
        <input
          className="name-input"
          value={typo.name}
          onChange={(e) => persist(comps, { name: e.target.value })}
          aria-label="Nom de la typographie"
        />
        <nav className="steps">
          {STEPS.map((s, i) => (
            <button key={s.key} className={`step ${i === step ? "is-active" : ""}`} onClick={() => goStep(i)}>
              <span className="step-num">{i + 1}</span>
              {s.label}
            </button>
          ))}
          <button className="step" onClick={() => goStep(STEPS.length)}>
            <span className="step-num">8</span>Spécimen
          </button>
        </nav>
      </header>

      <div className="editor-body">
        <aside className="tools">
          <div className="tools-label">outils</div>
          <div className="tools-panel">
            {TOOLS.map((t) => (
              <button
                key={t.id}
                className={`tool ${tool === t.id ? "is-active" : ""}`}
                onClick={() => setTool(t.id)}
                title={`${t.label} (${t.key.toUpperCase()})`}
                aria-label={t.label}
              >
                <Icon>{t.icon}</Icon>
              </button>
            ))}
            <div className="tools-sep" />
            <div className="tools-group" title="Taille du pinceau (1–4)">
              {[1, 2, 3, 4].map((b) => (
                <button key={b} className={`tool tool-small ${brush === b ? "is-active" : ""}`} onClick={() => setBrush(b)} aria-label={`Pinceau ${b}`}>
                  <span className="dot" style={{ width: 3 + b * 3, height: 3 + b * 3 }} />
                </button>
              ))}
            </div>
            <div className="tools-sep" />
            <button className={`tool ${symX ? "is-active" : ""}`} onClick={() => setSymX((v) => !v)} title="Symétrie verticale (X)" aria-label="Symétrie verticale">
              <Icon>
                <path d="M12 3v18" strokeDasharray="2 2" />
                <path d="M9 7L4 12l5 5zM15 7l5 5-5 5z" />
              </Icon>
            </button>
            <button className={`tool ${symY ? "is-active" : ""}`} onClick={() => setSymY((v) => !v)} title="Symétrie horizontale (Y)" aria-label="Symétrie horizontale">
              <Icon>
                <path d="M3 12h18" strokeDasharray="2 2" />
                <path d="M7 9l5-5 5 5zM7 15l5 5 5-5z" />
              </Icon>
            </button>
            <div className="tools-sep" />
            <button className="tool" onClick={() => transform((x, y, s) => s[y * N + (N - 1 - x)])} title="Retourner horizontalement" aria-label="Retourner horizontalement">
              <Icon>
                <path d="M12 4v16M8 8l-4 4 4 4M16 8l4 4-4 4" />
              </Icon>
            </button>
            <button className="tool" onClick={() => transform((x, y, s) => (s[y * N + x] ? 0 : 1))} title="Inverser" aria-label="Inverser">
              <Icon>
                <circle cx="12" cy="12" r="8" />
                <path d="M12 4a8 8 0 010 16z" fill="currentColor" />
              </Icon>
            </button>
            <button className="tool" onClick={() => replace(emptyBitmap())} title="Tout effacer" aria-label="Tout effacer">
              <Icon>
                <path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />
              </Icon>
            </button>
            <div className="tools-sep" />
            <button className="tool" onClick={doUndo} disabled={!canUndo} title="Annuler (Ctrl+Z)" aria-label="Annuler">
              <Icon>
                <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />
              </Icon>
            </button>
            <button className="tool" onClick={doRedo} disabled={!canRedo} title="Rétablir (Ctrl+Y)" aria-label="Rétablir">
              <Icon>
                <path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3" />
              </Icon>
            </button>
          </div>
        </aside>

        <section className="stage">
          <h2 className="stage-title">{info.title}</h2>
          <PixelEditor
            value={comps[key]}
            onChange={setBitmap}
            ghost={ghost}
            ghostOffset={ghostOffset}
            tool={tool}
            brush={brush}
            symX={symX}
            symY={symY}
            size={size}
          />
          <label className="ref-select">
            calque de référence&nbsp;
            <select value={refKey} onChange={(e) => setRefKey(e.target.value as ComponentKey | "none")}>
              <option value="none">aucun</option>
              {STEPS.filter((s) => s.key !== key).map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label.toLowerCase()}
                </option>
              ))}
            </select>
          </label>
        </section>

        <aside className="preview">
          <p className="preview-hint">{info.hint}</p>
          <div className="preview-block">
            <div className="preview-label">lettres concernées</div>
            <GlyphText text={letters} glyphs={glyphs} cell={1.1} spacing={typo.spacing} color="#f2f2f2" wrap guides />
          </div>
          <div className="preview-block">
            <div className="preview-label">aperçu</div>
            <GlyphText text="typographie modulaire" glyphs={glyphs} cell={0.55} spacing={typo.spacing} color="#f2f2f2" wrap />
          </div>
        </aside>
      </div>

      <footer className="editor-footer">
        <span className="muted">
          étape {step + 1} / {STEPS.length} · clic droit pour effacer
        </span>
        <div className="footer-actions">
          {step > 0 && (
            <button className="btn btn-ghost" onClick={() => goStep(step - 1)}>
              précédent
            </button>
          )}
          <button className="btn" onClick={() => goStep(step + 1)}>
            {step === STEPS.length - 1 ? "générer le spécimen" : "suivant"}
          </button>
        </div>
      </footer>
    </main>
  );
}

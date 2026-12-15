"use client";

import { useEffect, useRef, useState } from "react";
import { GLYPH_H, N, type Glyph, drawLine, layoutLine } from "@/lib/glyphs";

interface Props {
  text: string;
  glyphs: Record<string, Glyph>;
  /** taille d'une cellule en px ; si `fit` est vrai c'est une taille max */
  cell: number;
  spacing: number;
  color?: string;
  /** retour à la ligne automatique selon la largeur du conteneur */
  wrap?: boolean;
  /** réduit la taille pour que le texte tienne sur une ligne */
  fit?: boolean;
  /** affiche les lignes de hauteur d'x / ligne de base */
  guides?: boolean;
  className?: string;
}

function wrapWords(text: string, glyphs: Record<string, Glyph>, spacing: number, maxCells: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (let word of para.split(" ")) {
      // mot plus large que la ligne : on le coupe par caractères
      while (layoutLine(word, glyphs, spacing).width > maxCells && word.length > 1) {
        if (cur) {
          lines.push(cur);
          cur = "";
        }
        let i = 1;
        while (i < word.length && layoutLine(word.slice(0, i + 1), glyphs, spacing).width <= maxCells) i++;
        lines.push(word.slice(0, i));
        word = word.slice(i);
      }
      const test = cur ? `${cur} ${word}` : word;
      if (cur && layoutLine(test, glyphs, spacing).width > maxCells) {
        lines.push(cur);
        cur = word;
      } else cur = test;
    }
    lines.push(cur);
  }
  return lines;
}

export default function GlyphText({
  text,
  glyphs,
  cell,
  spacing,
  color = "#141414",
  wrap,
  fit,
  guides,
  className,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [avail, setAvail] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || (!wrap && !fit)) return;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    setAvail(el.clientWidth);
    return () => ro.disconnect();
  }, [wrap, fit]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let c = cell;
    let lines = [text];
    if (fit && avail) {
      const w = layoutLine(text, glyphs, spacing).width;
      if (w > 0) c = Math.min(cell, avail / w);
    }
    if (wrap && avail) lines = wrapWords(text, glyphs, spacing, Math.floor(avail / c));
    const top = 0;
    const lineH = GLYPH_H;
    const width = Math.max(1, ...lines.map((l) => layoutLine(l, glyphs, spacing).width)) * c;
    const height = lines.length * lineH * c;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.ceil(width * dpr);
    cv.height = Math.ceil(height * dpr);
    cv.style.width = `${width}px`;
    cv.style.height = `${height}px`;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    lines.forEach((l, i) => {
      const y = i * lineH * c - top * c;
      if (guides) {
        ctx.strokeStyle = "rgba(255, 92, 40, 0.5)";
        ctx.lineWidth = 1;
        for (const gy of [N, 2 * N]) {
          ctx.beginPath();
          ctx.moveTo(0, y + gy * c + 0.5);
          ctx.lineTo(width, y + gy * c + 0.5);
          ctx.stroke();
        }
      }
      drawLine(ctx, l, glyphs, { x: 0, y, cell: c, spacing, color });
    });
  }, [text, glyphs, cell, spacing, color, wrap, fit, guides, avail]);

  return (
    <div ref={wrapRef} className={className} style={wrap || fit ? { width: "100%", minWidth: 0, overflow: "hidden" } : undefined}>
      <canvas ref={canvasRef} style={{ display: "block" }} />
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { type Bitmap, N } from "@/lib/glyphs";

export type Tool = "crayon" | "gomme" | "ligne" | "rect" | "rectPlein" | "ellipse" | "ellipsePleine" | "remplir";

interface Props {
  value: Bitmap;
  onChange: (b: Bitmap, commit: boolean) => void;
  ghost?: Bitmap | null;
  ghostOffset?: number;
  tool: Tool;
  brush: number;
  symX: boolean;
  symY: boolean;
  size: number; // taille du canvas en px CSS
}

type Pt = [number, number];

function bresenham([x0, y0]: Pt, [x1, y1]: Pt): Pt[] {
  const pts: Pt[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
  return pts;
}

export default function PixelEditor({ value, onChange, ghost, ghostOffset = 0, tool, brush, symX, symY, size }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ start: Pt; last: Pt; base: Bitmap; work: Bitmap; paint: 0 | 1 } | null>(null);
  const hover = useRef<Pt | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  // ---- dessin du canvas
  const draw = (bmp: Bitmap) => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(size * dpr)) {
      cv.width = Math.round(size * dpr);
      cv.height = Math.round(size * dpr);
    }
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = size / N;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);

    if (ghost) {
      ctx.fillStyle = "rgba(255, 92, 40, 0.22)";
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const gx = x + ghostOffset;
          if (gx >= 0 && gx < N && ghost[y * N + x]) ctx.fillRect(gx * c, y * c, c, c);
        }
    }

    ctx.fillStyle = "#141414";
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) if (bmp[y * N + x]) ctx.fillRect(x * c, y * c, c, c);

    // grille
    ctx.lineWidth = 1;
    for (let i = 0; i <= N; i++) {
      const p = Math.round(i * c) + 0.5;
      ctx.strokeStyle = i % 8 === 0 ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.16)";
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // axes de symétrie
    ctx.strokeStyle = "rgba(255, 92, 40, 0.8)";
    ctx.setLineDash([4, 4]);
    if (symX) {
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.stroke();
    }
    if (symY) {
      ctx.beginPath();
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // curseur du pinceau
    const h = hover.current;
    if (h && tool !== "remplir") {
      const o = Math.floor((brush - 1) / 2);
      ctx.strokeStyle = "#ff5c28";
      ctx.lineWidth = 2;
      ctx.strokeRect((h[0] - o) * c + 1, (h[1] - o) * c + 1, brush * c - 2, brush * c - 2);
    }
  };

  useEffect(() => {
    draw(drag.current?.work ?? value);
  });

  // ---- opérations de dessin
  const plot = (b: Bitmap, x: number, y: number, v: 0 | 1) => {
    const pts: Pt[] = [[x, y]];
    if (symX) pts.push([N - 1 - x, y]);
    if (symY) pts.push([x, N - 1 - y]);
    if (symX && symY) pts.push([N - 1 - x, N - 1 - y]);
    for (const [px, py] of pts) if (px >= 0 && py >= 0 && px < N && py < N) b[py * N + px] = v;
  };
  const stamp = (b: Bitmap, [x, y]: Pt, v: 0 | 1) => {
    const o = Math.floor((brush - 1) / 2);
    for (let j = 0; j < brush; j++) for (let i = 0; i < brush; i++) plot(b, x - o + i, y - o + j, v);
  };

  const shape = (b: Bitmap, a: Pt, z: Pt, v: 0 | 1) => {
    if (tool === "ligne") {
      for (const p of bresenham(a, z)) stamp(b, p, v);
      return;
    }
    const x0 = Math.min(a[0], z[0]);
    const x1 = Math.max(a[0], z[0]);
    const y0 = Math.min(a[1], z[1]);
    const y1 = Math.max(a[1], z[1]);
    if (tool === "rect" || tool === "rectPlein") {
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const edge = x - x0 < brush || x1 - x < brush || y - y0 < brush || y1 - y < brush;
          if (tool === "rectPlein" || edge) plot(b, x, y, v);
        }
      return;
    }
    // ellipses
    const cx = (x0 + x1 + 1) / 2;
    const cy = (y0 + y1 + 1) / 2;
    const rx = (x1 - x0 + 1) / 2;
    const ry = (y1 - y0 + 1) / 2;
    const irx = rx - brush;
    const iry = ry - brush;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - cx;
        const py = y + 0.5 - cy;
        const inside = (px * px) / (rx * rx) + (py * py) / (ry * ry) <= 1;
        const inner = irx > 0 && iry > 0 && (px * px) / (irx * irx) + (py * py) / (iry * iry) <= 1;
        if (inside && (tool === "ellipsePleine" || !inner)) plot(b, x, y, v);
      }
  };

  const flood = (b: Bitmap, [sx, sy]: Pt) => {
    const target = b[sy * N + sx];
    const v = target ? 0 : 1;
    const stack: Pt[] = [[sx, sy]];
    while (stack.length) {
      const [x, y] = stack.pop()!;
      if (x < 0 || y < 0 || x >= N || y >= N || b[y * N + x] !== target) continue;
      b[y * N + x] = v;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  };

  const cellAt = (e: React.PointerEvent): Pt => {
    const r = canvasRef.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * N);
    const y = Math.floor(((e.clientY - r.top) / r.height) * N);
    return [Math.min(N - 1, Math.max(0, x)), Math.min(N - 1, Math.max(0, y))];
  };

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = cellAt(e);
    const base = valueRef.current;
    const work = new Uint8Array(base);
    if (tool === "remplir") {
      flood(work, p);
      onChange(work, true);
      return;
    }
    // clic droit ou gomme = effacer ; le crayon sur une case pleine efface aussi
    const erase = tool === "gomme" || e.button === 2 || (tool === "crayon" && e.altKey);
    const paint: 0 | 1 = erase ? 0 : 1;
    drag.current = { start: p, last: p, base, work, paint };
    if (tool === "crayon" || tool === "gomme") stamp(work, p, paint);
    else shape(work, p, p, paint);
    onChange(new Uint8Array(work), false);
  };

  const onMove = (e: React.PointerEvent) => {
    const p = cellAt(e);
    hover.current = p;
    const d = drag.current;
    if (!d) {
      draw(valueRef.current);
      return;
    }
    if (p[0] === d.last[0] && p[1] === d.last[1]) return;
    if (tool === "crayon" || tool === "gomme") {
      for (const q of bresenham(d.last, p)) stamp(d.work, q, d.paint);
    } else {
      d.work = new Uint8Array(d.base);
      shape(d.work, d.start, p, d.paint);
    }
    d.last = p;
    onChange(new Uint8Array(d.work), false);
  };

  const onUp = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    onChange(new Uint8Array(d.work), true);
  };

  return (
    <canvas
      ref={canvasRef}
      className="pixel-editor"
      style={{ width: size, height: size }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={() => {
        hover.current = null;
        draw(drag.current?.work ?? valueRef.current);
      }}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

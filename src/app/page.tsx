"use client";

import { useCallback, useEffect, useState } from "react";
import Editor from "@/components/Editor";
import Home from "@/components/Home";
import Specimen from "@/components/Specimen";
import { type Typo, loadAll, loadOne, upsert } from "@/lib/storage";
import { STEPS } from "@/lib/glyphs";

type View = { name: "home" } | { name: "edit"; typo: Typo } | { name: "specimen"; typo: Typo };

/** Petite navigation par hash (#/edit/<id>, #/specimen/<id>) pour garder la page au rechargement. */
function viewFromHash(): View {
  const [, mode, id] = window.location.hash.replace(/^#/, "").split("/");
  const typo = id ? loadOne(id) : undefined;
  if (typo && mode === "edit") return { name: "edit", typo };
  if (typo && mode === "specimen") return { name: "specimen", typo };
  return { name: "home" };
}

export default function Page() {
  const [view, setView] = useState<View | null>(null);
  const [typos, setTypos] = useState<Typo[]>([]);

  const refresh = useCallback(() => setTypos(loadAll()), []);

  useEffect(() => {
    const sync = () => {
      setView(viewFromHash());
      refresh();
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [refresh]);

  const go = (hash: string) => {
    window.location.hash = hash;
  };

  if (!view) return <main className="screen screen-home" />;

  if (view.name === "edit")
    return (
      <Editor
        key={view.typo.id}
        typo={view.typo}
        onHome={() => go("")}
        onSpecimen={(t) => go(`/specimen/${t.id}`)}
      />
    );

  if (view.name === "specimen")
    return (
      <Specimen
        key={view.typo.id}
        typo={view.typo}
        onHome={() => go("")}
        onEdit={(t) => {
          upsert({ ...t, step: Math.min(t.step, STEPS.length - 1) });
          go(`/edit/${t.id}`);
        }}
      />
    );

  return (
    <Home
      typos={typos}
      onChanged={refresh}
      onOpen={(t) => go(t.step >= STEPS.length ? `/specimen/${t.id}` : `/edit/${t.id}`)}
      onCreate={(t) => {
        upsert(t);
        go(`/edit/${t.id}`);
      }}
    />
  );
}

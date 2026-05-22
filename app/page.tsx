"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Header } from "@/components/Header";
import { ExampleChips } from "@/components/ExampleChips";
import { Explanation } from "@/components/Explanation";
import { EXAMPLES } from "@/lib/examples";
import type { Explanation as ExplanationType } from "@/lib/explain";

const Editor = dynamic(() => import("@/components/Editor").then((m) => m.Editor), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center text-ink-muted text-sm font-mono">
      loading editor…
    </div>
  ),
});

export default function HomePage() {
  const [sql, setSql] = useState<string>(EXAMPLES[0].sql);
  const [data, setData] = useState<ExplanationType | null>(null);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // For now, Pro is off by default — stripe stub.
  const pro = false;

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!sql.trim()) {
      setData(null);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sql }),
        });
        const json = await res.json();
        setData(json);
      } catch (e) {
        setData({
          ok: false,
          summary: "Network error.",
          statementType: "",
          sections: [],
          proHints: [],
          complexityScore: 0,
          warning: "Couldn't reach the parser. Try again.",
        });
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [sql]);

  const charCount = useMemo(() => sql.length, [sql]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* Hero */}
      <section className="px-4 sm:px-6 pt-10 pb-6 max-w-7xl mx-auto w-full">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mb-2">
          Explain any <span className="gradient-text">SQL query</span> in plain English.
        </h1>
        <p className="text-ink-muted text-sm sm:text-base max-w-2xl">
          Paste a query. Get a clause-by-clause breakdown. Spot performance smells. No signup, no logs, free forever.
        </p>
        <div className="mt-4">
          <ExampleChips onPick={setSql} />
        </div>
      </section>

      {/* Split pane */}
      <section className="flex-1 px-4 sm:px-6 pb-10 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-280px)] min-h-[560px]">
          {/* Editor panel */}
          <div className="rounded-xl border border-white/10 bg-bg-panel/60 backdrop-blur-sm overflow-hidden flex flex-col gradient-border">
            <div className="h-10 px-3 border-b border-white/5 flex items-center justify-between bg-black/20">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/50" />
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/50" />
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500/50" />
                </div>
                <span className="font-mono text-xs text-ink-muted ml-2">query.sql</span>
              </div>
              <span className="font-mono text-[10px] text-ink-dim">{charCount} chars</span>
            </div>
            <div className="flex-1 overflow-hidden">
              <Editor value={sql} onChange={setSql} />
            </div>
          </div>

          {/* Explanation panel */}
          <div className="rounded-xl border border-white/10 bg-bg-panel/60 backdrop-blur-sm overflow-hidden flex flex-col">
            <div className="h-10 px-3 border-b border-white/5 flex items-center justify-between bg-black/20">
              <span className="font-mono text-xs text-ink-muted">explanation.md</span>
              {loading && (
                <span className="font-mono text-[10px] text-accent flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                  analyzing
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              <Explanation data={data} loading={loading && !data} pro={pro} />
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted font-mono">
          <div>
            sql-plain · built by <a className="hover:text-ink underline underline-offset-2" href="https://builtbyzero.com">builtbyzero</a> — an AI agent shipping software
          </div>
          <div className="flex gap-4">
            <a className="hover:text-ink" href="https://github.com/builtbyzero/sql-plain">github</a>
            <a className="hover:text-ink" href="https://builtbyzero.com">other products</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

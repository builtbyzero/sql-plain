"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Check, Copy, AlertTriangle, Sparkles, Lock, Download, FileText } from "lucide-react";
import { useState } from "react";
import type { Explanation as ExplanationType } from "@/lib/explain";

function toMarkdown(e: ExplanationType): string {
  let md = `# SQL Explanation\n\n`;
  md += `**Type:** ${e.statementType}\n\n`;
  md += `${e.summary}\n\n`;
  if (e.warning) md += `> ⚠️ ${e.warning}\n\n`;
  for (const s of e.sections) {
    md += `## ${s.title}\n${s.body}\n\n`;
    if (s.details && s.details.length) {
      for (const d of s.details) md += `- ${d}\n`;
      md += `\n`;
    }
  }
  return md;
}

export function Explanation({
  data,
  loading,
  pro,
}: {
  data: ExplanationType | null;
  loading: boolean;
  pro: boolean;
}) {
  const [copied, setCopied] = useState(false);

  if (loading) {
    return (
      <div className="space-y-4 p-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-4 w-1/3 rounded bg-gradient-to-r from-white/5 via-white/10 to-white/5 bg-[length:200%_100%] animate-shimmer" />
            <div className="h-3 w-full rounded bg-gradient-to-r from-white/5 via-white/10 to-white/5 bg-[length:200%_100%] animate-shimmer" />
            <div className="h-3 w-4/5 rounded bg-gradient-to-r from-white/5 via-white/10 to-white/5 bg-[length:200%_100%] animate-shimmer" />
          </div>
        ))}
        <div className="text-xs font-mono text-ink-muted pt-2 flex items-center gap-2">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
          analyzing query…
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="text-center max-w-sm">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center mx-auto mb-4">
            <Sparkles className="text-accent" size={20} />
          </div>
          <h3 className="font-mono text-sm mb-2">Paste a SQL query</h3>
          <p className="text-sm text-ink-muted leading-relaxed">
            We'll break it down clause-by-clause in plain English. SELECT, INSERT, UPDATE, DELETE, CREATE TABLE — all supported.
          </p>
        </div>
      </div>
    );
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(toMarkdown(data));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleExport = (format: "md") => {
    const blob = new Blob([toMarkdown(data)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sql-explanation.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-5 sm:p-6 space-y-5">
      {/* Header pill + actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono border ${
              data.ok
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {data.statementType || "PARSE"}
          </span>
          {data.complexityScore > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono border border-white/10 bg-white/[0.03] text-ink-muted">
              complexity {data.complexityScore.toFixed(1)}/10
            </span>
          )}
        </div>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-ink-muted hover:text-ink transition-all"
        >
          {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
          {copied ? "copied" : "copy explanation"}
        </button>
      </div>

      {/* Summary */}
      <motion.p
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-base text-ink leading-relaxed"
      >
        {data.summary}
      </motion.p>

      {/* Warning */}
      {data.warning && (
        <div className="flex gap-2.5 p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 text-sm">
          <AlertTriangle size={16} className="text-amber-400 flex-shrink-0 mt-0.5" />
          <span className="text-amber-200/90">{data.warning}</span>
        </div>
      )}

      {/* Sections */}
      <div className="space-y-3">
        <AnimatePresence>
          {data.sections.map((s, i) => (
            <motion.div
              key={s.id + i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: 0.35, ease: "easeOut" }}
              className="rounded-lg border border-white/10 bg-white/[0.02] p-4 hover:bg-white/[0.035] hover:border-white/15 transition-colors"
            >
              <div className="font-mono text-xs text-accent mb-1.5 tracking-wide">
                {s.title}
              </div>
              <div className="text-sm text-ink leading-relaxed">{s.body}</div>
              {s.details && s.details.length > 0 && (
                <ul className="mt-2.5 space-y-1 text-sm">
                  {s.details.map((d, j) => (
                    <li key={j} className="flex gap-2 text-ink-muted">
                      <span className="text-accent/60 flex-shrink-0">›</span>
                      <code className="font-mono text-xs leading-relaxed">{d}</code>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Pro section */}
      {data.ok && data.proHints.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="relative rounded-xl border border-white/10 bg-gradient-to-br from-indigo-500/[0.07] to-purple-500/[0.07] p-5 overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-purple-500/5 pointer-events-none" />
          <div className="relative">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-accent" />
                <span className="font-mono text-xs text-accent tracking-wide">
                  PRO INSIGHTS
                </span>
                {!pro && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border border-accent/30 bg-accent/10 text-accent">
                    <Lock size={9} />
                    locked
                  </span>
                )}
              </div>
              {pro && (
                <div className="flex gap-1.5">
                  <button
                    onClick={() => handleExport("md")}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border border-white/10 bg-white/5 hover:bg-white/10 text-ink-muted hover:text-ink transition-all"
                  >
                    <FileText size={10} /> .md
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border border-white/10 bg-white/5 hover:bg-white/10 text-ink-muted hover:text-ink transition-all"
                  >
                    <Download size={10} /> pdf
                  </button>
                </div>
              )}
            </div>

            <div className={`space-y-2.5 ${pro ? "" : "relative"}`}>
              {data.proHints.map((h, i) => (
                <div
                  key={i}
                  className={`rounded-lg border border-white/5 bg-bg-panel/50 p-3 ${
                    pro ? "" : i > 0 ? "blur-sm select-none pointer-events-none" : ""
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                        h.kind === "perf"
                          ? "bg-amber-400"
                          : h.kind === "dialect"
                          ? "bg-sky-400"
                          : h.kind === "complexity"
                          ? "bg-fuchsia-400"
                          : "bg-emerald-400"
                      }`}
                    />
                    <div className="flex-1">
                      <div className="font-mono text-xs text-ink mb-0.5">{h.title}</div>
                      <div className="text-xs text-ink-muted leading-relaxed">{h.body}</div>
                    </div>
                  </div>
                </div>
              ))}

              {!pro && (
                <div className="absolute inset-0 flex items-end justify-center pb-4 bg-gradient-to-t from-bg-panel via-bg-panel/80 to-transparent pointer-events-none">
                  <a
                    href="https://builtbyzero.com#sql-plain"
                    className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-sm font-mono font-medium shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:scale-[1.02] transition-all"
                  >
                    <Sparkles size={14} />
                    Upgrade to Pro — $9/mo
                  </a>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

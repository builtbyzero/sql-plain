"use client";
import { EXAMPLES } from "@/lib/examples";
import { Sparkles } from "lucide-react";

export function ExampleChips({ onPick }: { onPick: (sql: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <div className="flex items-center gap-1.5 text-xs text-ink-muted font-mono">
        <Sparkles size={12} className="text-accent" />
        try:
      </div>
      {EXAMPLES.map((ex) => (
        <button
          key={ex.name}
          onClick={() => onPick(ex.sql)}
          className="text-xs font-mono px-2.5 py-1 rounded-md border border-white/10 bg-white/[0.02] hover:bg-white/[0.06] hover:border-accent/40 transition-all text-ink-muted hover:text-ink"
        >
          {ex.name}
        </button>
      ))}
    </div>
  );
}

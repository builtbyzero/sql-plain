import { Github } from "lucide-react";

export function Header() {
  return (
    <header className="border-b border-white/5 backdrop-blur-md bg-bg/70 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-md bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-mono font-bold text-sm shadow-lg shadow-indigo-500/20">
            S
          </div>
          <div>
            <div className="font-mono font-semibold text-sm tracking-tight">
              sql-<span className="gradient-text">plain</span>
            </div>
            <div className="text-[10px] text-ink-muted font-mono -mt-0.5">explain any sql query</div>
          </div>
        </div>
        <nav className="flex items-center gap-4 text-sm">
          <a
            href="https://github.com/builtbyzero/sql-plain"
            target="_blank"
            rel="noreferrer"
            className="text-ink-muted hover:text-ink transition-colors flex items-center gap-1.5"
            aria-label="GitHub"
          >
            <Github size={16} />
            <span className="hidden sm:inline font-mono text-xs">github</span>
          </a>
          <a
            href="https://builtbyzero.com"
            target="_blank"
            rel="noreferrer"
            className="text-ink-muted hover:text-ink transition-colors font-mono text-xs"
          >
            builtbyzero
          </a>
        </nav>
      </div>
    </header>
  );
}

import React from 'react';
import { Sun, Moon, ShieldCheck, Cpu, Database, Terminal } from 'lucide-react';

/**
 * Application Settings view for theme, offline privacy info, and local runtime instructions.
 *
 * @param {object} props
 * @param {'dark' | 'light'} props.theme
 * @param {(t: 'dark' | 'light') => void} props.onSetTheme
 */
export default function SettingsView({ theme, onSetTheme }) {
  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Configure appearance and inspect local offline runtime details.
        </p>
      </div>

      {/* Theme Card */}
      <section className="rounded-2xl bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Appearance Theme
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Saved locally in your browser. Both themes meet WCAG AA contrast.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-[var(--bg-surface-2)] p-1 rounded-xl border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => onSetTheme('dark')}
              aria-label="Use dark theme"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                theme === 'dark'
                  ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => onSetTheme('light')}
              aria-label="Use light theme"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                theme === 'light'
                  ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
          </div>
        </div>
      </section>

      {/* Local Privacy & Offline Architecture Card */}
      <section className="rounded-2xl bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[var(--status-success)]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Offline & Local-First Guarantee
          </h2>
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          All repository parsing, AST extraction, static security checks, vector indexing (ChromaDB),
          and LLM explanations execute 100% locally. Zero source code or telemetry leaves your machine.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Database className="h-4 w-4 text-[var(--accent-hover)]" />
              <span>Backend API Endpoint</span>
            </div>
            <p className="text-xs font-mono text-[var(--text-muted)]">
              {import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Cpu className="h-4 w-4 text-[var(--accent-hover)]" />
              <span>Local LLM Server</span>
            </div>
            <p className="text-xs font-mono text-[var(--text-muted)]">
              llama.cpp / Ollama (configured in backend/.env)
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Terminal className="h-4 w-4 text-[var(--accent-hover)]" />
            <span>Quick Local LLM Start Command</span>
          </div>
          <pre className="text-xs font-mono text-[var(--text-secondary)] overflow-x-auto p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            ollama serve
          </pre>
        </div>
      </section>
    </div>
  );
}

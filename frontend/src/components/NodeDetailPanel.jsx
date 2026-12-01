import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  FileCode,
  Globe,
  Code2,
  ArrowDownRight,
  ArrowUpRight,
  Eye,
  Loader2,
  AlertTriangle,
  Sparkles,
  Play,
  RefreshCw,
  Crown,
} from 'lucide-react';
import { api } from '../api/client';
import { SEVERITY_STYLES } from '../graph/styles';

/**
 * Animated slide-in details drawer for a selected graph node.
 * Shows metadata, role badges, findings with inline "Explain with local AI",
 * AST classes/functions, imports/dependents, and "Open source" with line highlights.
 */
export default function NodeDetailPanel({
  node,
  allEdges = [],
  projectId,
  onClose,
  onViewSource,
}) {
  const [astData, setAstData] = useState(null);
  const [loadingAst, setLoadingAst] = useState(false);
  const [explainingId, setExplainingId] = useState(null);
  const [explanations, setExplanations] = useState({});
  const [explainError, setExplainError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setExplainError(null);
    if (node && !node.is_external && node.path) {
      setLoadingAst(true);
      api
        .getFileAst(projectId, node.path)
        .then((data) => {
          if (!cancelled) setAstData(data);
        })
        .catch(() => {
          if (!cancelled) setAstData(null);
        })
        .finally(() => {
          if (!cancelled) setLoadingAst(false);
        });
    } else {
      setAstData(null);
    }
    return () => {
      cancelled = true;
    };
  }, [node, projectId]);

  const handleExplainFinding = async (findingId) => {
    setExplainingId(findingId);
    setExplainError(null);
    try {
      const res = await api.explainFinding(findingId);
      setExplanations((prev) => ({ ...prev, [findingId]: res.explanation }));
    } catch (err) {
      setExplainError(err.message || 'Local LLM server is not running.');
    } finally {
      setExplainingId(null);
    }
  };

  if (!node) return null;

  const dependents = allEdges
    .filter((e) => e.target === node.id)
    .map((e) => ({ source: e.source, symbols: e.imported_symbols }));

  const dependencies = allEdges
    .filter((e) => e.source === node.id)
    .map((e) => ({ target: e.target, symbols: e.imported_symbols, isExternal: e.is_external }));

  const nodeFindings = node.findings || [];

  return (
    <AnimatePresence>
      <motion.aside
        key={node.id}
        initial={{ x: 380, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 380, opacity: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        aria-label="Node details drawer"
        className="w-96 bg-[var(--bg-surface-1)]/95 border-l border-[var(--border-default)] h-full flex flex-col shadow-2xl backdrop-blur-md z-30 shrink-0"
      >
        {/* Header */}
        <div className="p-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-hover)] shrink-0">
              {node.is_external ? <Globe className="h-5 w-5" /> : <FileCode className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-[var(--text-primary)] text-sm truncate">
                {node.label}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                {node.path || 'external package'}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                {node.language && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[10px] font-mono text-[var(--text-secondary)]">
                    {node.language}
                  </span>
                )}
                {node.line_count > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[10px] font-mono text-[var(--text-muted)]">
                    {node.line_count} lines
                  </span>
                )}
                {node.is_entry_point && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-medium">
                    <Play className="h-2.5 w-2.5" /> Entry
                  </span>
                )}
                {node.in_cycle && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[10px] font-medium">
                    <RefreshCw className="h-2.5 w-2.5" /> Cycle
                  </span>
                )}
                {node.is_god_module && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-medium">
                    <Crown className="h-2.5 w-2.5" /> God Module
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 gap-2 p-3 bg-[var(--bg-surface-2)]/60 border-b border-[var(--border-subtle)] text-xs">
          <div className="p-2.5 rounded-xl bg-[var(--bg-surface-1)] border border-[var(--border-subtle)]">
            <span className="text-[var(--text-muted)] flex items-center gap-1 mb-0.5">
              <ArrowDownRight className="h-3 w-3 text-emerald-400" />
              Dependents
            </span>
            <strong className="text-base text-[var(--text-primary)]">{node.in_degree || 0}</strong>{' '}
            <span className="text-[var(--text-muted)]">files</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-surface-1)] border border-[var(--border-subtle)]">
            <span className="text-[var(--text-muted)] flex items-center gap-1 mb-0.5">
              <ArrowUpRight className="h-3 w-3 text-indigo-400" />
              Imports
            </span>
            <strong className="text-base text-[var(--text-primary)]">{node.out_degree || 0}</strong>{' '}
            <span className="text-[var(--text-muted)]">modules</span>
          </div>
        </div>

        {/* Open Source Button */}
        {!node.is_external && node.path && (
          <div className="p-3 border-b border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => onViewSource(node.path)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Eye className="h-4 w-4" />
              <span>Open Source Code</span>
            </button>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          {/* Findings in this file */}
          {nodeFindings.length > 0 && (
            <section className="space-y-2">
              <h4 className="font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-[var(--sev-high)]" />
                Findings ({nodeFindings.length})
              </h4>

              {explainError && (
                <div className="p-2.5 rounded-xl bg-[var(--status-danger-bg)] border border-[var(--sev-critical-border)] text-[var(--sev-critical)] text-[11px]">
                  {explainError}
                </div>
              )}

              <div className="space-y-2">
                {nodeFindings.map((f) => {
                  const sev = String(f.severity || 'info').toLowerCase();
                  const st = SEVERITY_STYLES[sev] || SEVERITY_STYLES.info;
                  const exp = explanations[f.id];
                  return (
                    <div
                      key={f.id}
                      className="p-3 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          style={{
                            color: st.color,
                            backgroundColor: st.bg,
                            borderColor: st.border,
                          }}
                          className="px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase"
                        >
                          {st.label}
                        </span>
                        {f.start_line && (
                          <button
                            type="button"
                            onClick={() =>
                              onViewSource(node.path, {
                                start: f.start_line,
                                end: f.end_line || f.start_line,
                              })
                            }
                            className="font-mono text-[10px] text-[var(--accent-hover)] hover:underline"
                          >
                            L{f.start_line}
                            {f.end_line && f.end_line !== f.start_line ? `-${f.end_line}` : ''}
                          </button>
                        )}
                      </div>
                      <p className="text-[var(--text-primary)] font-medium leading-snug">
                        {f.title || f.message}
                      </p>

                      <button
                        type="button"
                        disabled={explainingId === f.id}
                        onClick={() => handleExplainFinding(f.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] hover:bg-[var(--accent-primary)] hover:text-white text-[var(--accent-hover)] border border-[var(--accent-border)] text-[11px] font-semibold transition-colors disabled:opacity-50"
                      >
                        {explainingId === f.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        <span>Explain with local AI</span>
                      </button>

                      {exp && (
                        <div className="p-2.5 rounded-lg bg-[var(--bg-surface-1)] border border-[var(--accent-border)] space-y-1 text-[11px]">
                          <div className="text-[10px] font-semibold text-[var(--accent-hover)]">
                            AI-generated explanation, verify before acting
                          </div>
                          <p className="text-[var(--text-secondary)] leading-relaxed">
                            {exp.summary || exp.why_it_matters}
                          </p>
                          {exp.suggested_fix && (
                            <p className="text-emerald-400 font-medium">
                              Fix: {exp.suggested_fix}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* AST Classes & Functions */}
          {!node.is_external && (
            <section className="space-y-2">
              <h4 className="font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-[var(--accent-hover)]" />
                Classes & Functions
              </h4>
              {loadingAst ? (
                <div className="flex items-center gap-2 text-[var(--text-muted)] py-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Extracting AST symbols...</span>
                </div>
              ) : astData ? (
                <div className="space-y-2">
                  {(astData.classes || []).map((cls) => (
                    <div
                      key={cls.name}
                      className="p-2.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]"
                    >
                      <div className="font-mono font-semibold text-emerald-400">
                        class {cls.name}
                      </div>
                      {cls.methods?.length > 0 && (
                        <p className="text-[11px] text-[var(--text-muted)] mt-1">
                          {cls.methods.map((m) => `${m.name}()`).join(', ')}
                        </p>
                      )}
                    </div>
                  ))}
                  {(astData.functions || []).map((fn) => (
                    <div
                      key={fn.name}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] flex items-center justify-between"
                    >
                      <span className="font-mono text-[var(--text-primary)]">
                        def {fn.name}()
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        L{fn.start_line}
                      </span>
                    </div>
                  ))}
                  {!astData.classes?.length && !astData.functions?.length && (
                    <p className="text-[var(--text-muted)] italic">No classes or functions parsed.</p>
                  )}
                </div>
              ) : (
                <p className="text-[var(--text-muted)] italic">AST available for Python files.</p>
              )}
            </section>
          )}

          {/* Imports */}
          <section className="space-y-1.5">
            <h4 className="font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              Imports ({dependencies.length})
            </h4>
            {dependencies.length === 0 ? (
              <p className="text-[var(--text-muted)] italic">No outgoing imports.</p>
            ) : (
              <div className="space-y-1">
                {dependencies.map((d, idx) => (
                  <div
                    key={`${d.target}-${idx}`}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] font-mono text-[11px] text-[var(--text-secondary)] truncate"
                  >
                    → {d.target}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Dependents */}
          <section className="space-y-1.5">
            <h4 className="font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              Imported By ({dependents.length})
            </h4>
            {dependents.length === 0 ? (
              <p className="text-[var(--text-muted)] italic">No incoming dependents.</p>
            ) : (
              <div className="space-y-1">
                {dependents.map((d, idx) => (
                  <div
                    key={`${d.source}-${idx}`}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] font-mono text-[11px] text-[var(--text-secondary)] truncate"
                  >
                    ← {d.source}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </motion.aside>
    </AnimatePresence>
  );
}

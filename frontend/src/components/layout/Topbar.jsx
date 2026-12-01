import React, { useEffect, useState } from 'react';
import {
  Search,
  Sun,
  Moon,
  ShieldCheck,
  Cpu,
  Server,
  FolderGit2,
} from 'lucide-react';
import { api } from '../../api/client';

/**
 * Top bar of the App Shell.
 * Displays active project name, quick search, privacy badge,
 * backend + local LLM status indicator, and theme toggle.
 *
 * @param {object} props
 * @param {string | null} props.projectName - Currently selected project name
 * @param {string} props.globalSearch - Global search query
 * @param {(val: string) => void} props.onGlobalSearchChange - Search change callback
 * @param {'dark' | 'light'} props.theme - Current theme
 * @param {() => void} props.onToggleTheme - Toggle dark/light theme
 */
export default function Topbar({
  projectName,
  globalSearch,
  onGlobalSearchChange,
  theme,
  onToggleTheme,
}) {
  const [serverHealth, setServerHealth] = useState({ status: 'checking' });
  const [llmHealth, setLlmHealth] = useState({
    server_online: false,
    model_name: 'llama3.2',
    message: '',
  });

  useEffect(() => {
    let mounted = true;
    const checkHealth = async () => {
      try {
        const data = await api.checkHealth();
        if (mounted) setServerHealth({ status: data.status || 'healthy' });
      } catch {
        if (mounted) setServerHealth({ status: 'offline' });
      }

      try {
        const llmData = await api.checkLLMHealth();
        if (mounted) setLlmHealth(llmData);
      } catch {
        if (mounted) {
          setLlmHealth({
            server_online: false,
            model_name: 'local',
            message: 'Local LLM server offline',
          });
        }
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 15000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const apiOnline = serverHealth.status === 'healthy';
  const llmOnline = Boolean(llmHealth.server_online);

  return (
    <header className="h-16 shrink-0 px-4 lg:px-6 flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-md z-30">
      {/* Left: Active Project Context */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <FolderGit2 className="h-4 w-4 shrink-0 text-[var(--accent-hover)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)] truncate max-w-[220px]">
            {projectName || 'All Repositories'}
          </span>
        </div>

        {/* Privacy Badge */}
        <span
          className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--status-success-bg)] text-[var(--status-success)] border border-emerald-500/25"
          title="All static analysis, vector indexing, and LLM inference run locally on your machine"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>Privacy: processed locally, no cloud</span>
        </span>
      </div>

      {/* Center: Quick Search */}
      <div className="flex-1 max-w-md">
        <div className="relative">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => onGlobalSearchChange(e.target.value)}
            placeholder={
              projectName
                ? `Search files or nodes in ${projectName}...`
                : 'Search repositories...'
            }
            aria-label="Global search"
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl bg-[var(--bg-surface-2)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-all"
          />
        </div>
      </div>

      {/* Right: Status Indicators & Theme Toggle */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Backend API Status */}
        <div
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs"
          title={`Backend API status: ${serverHealth.status}`}
        >
          <Server className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span
            className={`h-2 w-2 rounded-full ${
              apiOnline ? 'bg-emerald-400' : 'bg-rose-500'
            }`}
          />
          <span className="text-[var(--text-secondary)] font-medium">
            {apiOnline ? 'API Online' : 'API Offline'}
          </span>
        </div>

        {/* Local LLM Status */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs cursor-help"
          title={
            llmOnline
              ? `Local LLM online (${llmHealth.model_name})`
              : `Local LLM offline. Start with:\n${llmHealth.start_command || 'llama-server -m models/llama3.2.gguf --port 8080'}`
          }
        >
          <Cpu className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span
            className={`h-2 w-2 rounded-full ${
              llmOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <span className="text-[var(--text-secondary)] font-mono text-[11px]">
            {llmOnline ? llmHealth.model_name || 'LLM' : 'LLM offline'}
          </span>
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="p-2 rounded-xl bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-indigo-600" />
          )}
        </button>
      </div>
    </header>
  );
}

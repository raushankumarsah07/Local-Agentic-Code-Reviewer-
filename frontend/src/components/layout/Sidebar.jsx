import React from 'react';
import {
  FolderKanban,
  UploadCloud,
  LayoutDashboard,
  Network,
  ShieldAlert,
  MessageSquareCode,
  BookOpen,
  Settings,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';

/**
 * Left navigation sidebar for the App Shell.
 * Supports collapsing, keyboard navigation, and project-scoped item states.
 *
 * @param {object} props
 * @param {string} props.activeSection - Current active section key
 * @param {(section: string) => void} props.onSelectSection - Navigation handler
 * @param {boolean} props.hasActiveProject - Whether a project is currently selected
 * @param {number} [props.findingsCount] - Optional findings badge count
 * @param {boolean} props.collapsed - Whether sidebar is collapsed to icon rail
 * @param {() => void} props.onToggleCollapse - Toggle collapsed state
 */
export default function Sidebar({
  activeSection,
  onSelectSection,
  hasActiveProject,
  findingsCount = 0,
  collapsed,
  onToggleCollapse,
}) {
  const workspaceItems = [
    { id: 'projects', label: 'Projects', icon: FolderKanban, requiresProject: false },
    { id: 'upload', label: 'Upload', icon: UploadCloud, requiresProject: false },
  ];

  const analysisItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, requiresProject: true },
    { id: 'graph', label: 'Graph', icon: Network, requiresProject: true },
    {
      id: 'findings',
      label: 'Findings',
      icon: ShieldAlert,
      requiresProject: true,
      badge: findingsCount > 0 ? findingsCount : null,
    },
    { id: 'chat', label: 'Chat', icon: MessageSquareCode, requiresProject: true },
    { id: 'docs', label: 'Docs', icon: BookOpen, requiresProject: true },
  ];

  const systemItems = [
    { id: 'settings', label: 'Settings', icon: Settings, requiresProject: false },
  ];

  const renderNavItem = (item) => {
    const Icon = item.icon;
    const isDisabled = item.requiresProject && !hasActiveProject;
    const isActive = activeSection === item.id;

    return (
      <button
        key={item.id}
        type="button"
        disabled={isDisabled}
        onClick={() => !isDisabled && onSelectSection(item.id)}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        title={
          isDisabled
            ? `Select or upload a project first to open ${item.label}`
            : item.label
        }
        className={`group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
          isActive
            ? 'bg-[var(--accent-soft)] text-[var(--accent-hover)] border border-[var(--accent-border)] shadow-sm'
            : isDisabled
            ? 'text-[var(--text-muted)] opacity-45 cursor-not-allowed border border-transparent'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] border border-transparent'
        } ${collapsed ? 'justify-center px-2' : ''}`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            isActive ? 'text-[var(--accent-hover)]' : 'group-hover:scale-105'
          }`}
        />
        {!collapsed && (
          <>
            <span className="flex-1 text-left truncate">{item.label}</span>
            {item.badge !== null && item.badge !== undefined && (
              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[var(--sev-high-bg)] text-[var(--sev-high)] border border-[var(--sev-high-border)]">
                {item.badge}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <aside
      aria-label="Primary Sidebar"
      className={`shrink-0 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface-1)] transition-all duration-200 ${
        collapsed ? 'w-[68px]' : 'w-60'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 px-3.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => onSelectSection('projects')}
          aria-label="Go to Projects home"
          className={`flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-lg ${
            collapsed ? 'justify-center w-full' : ''
          }`}
        >
          <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-md">
            <Layers className="h-4.5 w-4.5 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-tight text-[var(--text-primary)] truncate">
                CodeReviewer
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Architecture Grapher
              </div>
            </div>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        <div>
          {!collapsed && (
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Workspace
            </p>
          )}
          <div className="space-y-1">{workspaceItems.map(renderNavItem)}</div>
        </div>

        <div>
          {!collapsed && (
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Project Analysis
            </p>
          )}
          <div className="space-y-1">{analysisItems.map(renderNavItem)}</div>
        </div>
      </nav>

      {/* Bottom System Section */}
      <div className="p-2.5 border-t border-[var(--border-subtle)] space-y-1">
        {systemItems.map(renderNavItem)}
        {collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="w-full flex items-center justify-center p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </aside>
  );
}

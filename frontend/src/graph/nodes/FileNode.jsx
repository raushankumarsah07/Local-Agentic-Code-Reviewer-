import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import {
  FileCode,
  Globe,
  ArrowDownRight,
  ArrowUpRight,
  Play,
  RefreshCw,
  Crown,
  AlertTriangle,
} from 'lucide-react';
import { SEVERITY_STYLES } from '../styles';

/**
 * File-level node with severity glow, degree metrics, and special role badges
 * (Entry Point, Circular Dependency, God Module, External Library).
 */
const FileNode = memo(({ data = {}, selected }) => {
  const color = data.color || { hex: '#818cf8', soft: 'rgba(129, 140, 248, 0.14)' };
  const sevStyle = data.max_severity ? SEVERITY_STYLES[data.max_severity] : null;
  const isExternal = Boolean(data.is_external);
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted);

  const borderColor = selected
    ? 'var(--accent-hover)'
    : sevStyle
    ? sevStyle.hex
    : isExternal
    ? 'var(--border-default)'
    : color.hex;

  const boxShadow = selected
    ? 'var(--accent-glow)'
    : sevStyle
    ? sevStyle.glow
    : 'var(--shadow-sm)';

  return (
    <div
      style={{ borderColor, boxShadow }}
      className={`w-full h-full rounded-xl border-2 px-3 py-2.5 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
        isExternal
          ? 'bg-[var(--bg-surface-2)]/85 border-dashed'
          : 'bg-[var(--bg-surface-1)]'
      } ${isDimmed ? 'opacity-15' : 'opacity-100'} ${
        isHighlighted ? 'ring-2 ring-amber-400 scale-[1.03]' : ''
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-[var(--accent-hover)] !w-2 !h-2 !border-0" />
      <Handle type="target" position={Position.Left} id="left-target" className="!bg-[var(--accent-hover)] !w-2 !h-2 !border-0" />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            style={
              isExternal
                ? undefined
                : { backgroundColor: color.soft, color: color.hex }
            }
            className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
              isExternal ? 'bg-[var(--bg-surface-3)] text-[var(--text-muted)]' : ''
            }`}
          >
            {isExternal ? <Globe className="h-3.5 w-3.5" /> : <FileCode className="h-3.5 w-3.5" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--text-primary)] truncate">
              {data.label || 'file'}
            </p>
            <p className="text-[10px] font-mono text-[var(--text-muted)] truncate">
              {isExternal ? 'external library' : data.path}
            </p>
          </div>
        </div>

        {(data.findings_count || 0) > 0 && sevStyle && (
          <span
            style={{
              backgroundColor: sevStyle.bg,
              color: sevStyle.color,
              borderColor: sevStyle.border,
            }}
            className="px-1.5 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-0.5 shrink-0"
            title={`${data.findings_count} findings (${sevStyle.label})`}
          >
            <AlertTriangle className="h-2.5 w-2.5" />
            {data.findings_count}
          </span>
        )}
      </div>

      {/* Bottom Metrics & Role Icons */}
      <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-0.5" title="Dependents (in-degree)">
            <ArrowDownRight className="h-3 w-3 text-emerald-400" />
            <strong className="text-[var(--text-secondary)]">{data.in_degree || 0}</strong>
          </span>
          <span className="inline-flex items-center gap-0.5" title="Dependencies (out-degree)">
            <ArrowUpRight className="h-3 w-3 text-indigo-400" />
            <strong className="text-[var(--text-secondary)]">{data.out_degree || 0}</strong>
          </span>
          {!isExternal && (data.line_count || 0) > 0 && (
            <span className="font-mono">{data.line_count}L</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {data.is_entry_point && (
            <span title="Entry Point (main/app/server)" className="p-0.5 rounded bg-emerald-500/15 text-emerald-400">
              <Play className="h-2.5 w-2.5" />
            </span>
          )}
          {data.in_cycle && (
            <span title="Circular Dependency Member" className="p-0.5 rounded bg-rose-500/15 text-rose-400">
              <RefreshCw className="h-2.5 w-2.5" />
            </span>
          )}
          {data.is_god_module && (
            <span title="God Module (high coupling/size)" className="p-0.5 rounded bg-amber-500/15 text-amber-400">
              <Crown className="h-2.5 w-2.5" />
            </span>
          )}
        </div>
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-[var(--accent-hover)] !w-2 !h-2 !border-0" />
      <Handle type="source" position={Position.Right} id="right-source" className="!bg-[var(--accent-hover)] !w-2 !h-2 !border-0" />
    </div>
  );
});

FileNode.displayName = 'FileNode';
export default FileNode;

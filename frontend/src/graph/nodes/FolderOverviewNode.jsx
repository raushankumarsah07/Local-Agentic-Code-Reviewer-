import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Folder, AlertTriangle, RefreshCw, Play, Globe } from 'lucide-react';
import { SEVERITY_STYLES } from '../styles';

/**
 * Overview-level node representing a top-level folder / package.
 * Double-click drills down into Module view with this folder expanded.
 */
const FolderOverviewNode = memo(({ data = {}, selected }) => {
  const color = data.color || { hex: '#818cf8', soft: 'rgba(129, 140, 248, 0.14)' };
  const sevStyle = data.max_severity ? SEVERITY_STYLES[data.max_severity] : null;
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted);

  return (
    <div
      style={{
        borderColor: selected
          ? 'var(--accent-hover)'
          : sevStyle
          ? sevStyle.hex
          : color.hex,
        boxShadow: selected
          ? 'var(--accent-glow)'
          : sevStyle
          ? sevStyle.glow
          : 'var(--shadow-md)',
      }}
      className={`w-full h-full rounded-2xl border-2 bg-[var(--bg-surface-1)] p-3.5 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
        isDimmed ? 'opacity-15' : 'opacity-100'
      } ${isHighlighted ? 'ring-2 ring-amber-400 scale-[1.03]' : ''}`}
    >
      <Handle type="target" position={Position.Top} className="!bg-[var(--accent-hover)] !w-2.5 !h-2.5 !border-0" />
      <Handle type="target" position={Position.Left} id="left-target" className="!bg-[var(--accent-hover)] !w-2.5 !h-2.5 !border-0" />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            style={{ backgroundColor: color.soft, color: color.hex }}
            className="h-9 w-9 shrink-0 rounded-xl flex items-center justify-center"
          >
            {data.is_external ? (
              <Globe className="h-4.5 w-4.5" />
            ) : (
              <Folder className="h-4.5 w-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--text-primary)] truncate">
              {data.label}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)]">
              {data.fileCount || 0} file{(data.fileCount || 0) !== 1 ? 's' : ''} • {data.totalLines || 0}L
            </div>
          </div>
        </div>

        {(data.findingsCount || 0) > 0 && sevStyle && (
          <span
            style={{
              backgroundColor: sevStyle.bg,
              color: sevStyle.color,
              borderColor: sevStyle.border,
            }}
            className="px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 shrink-0"
            title={`${data.findingsCount} findings (highest: ${sevStyle.label})`}
          >
            <AlertTriangle className="h-3 w-3" />
            {data.findingsCount}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between pt-2 mt-2 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          {data.hasEntry && (
            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium" title="Contains entry point">
              <Play className="h-2.5 w-2.5" /> Entry
            </span>
          )}
          {data.hasCycle && (
            <span className="inline-flex items-center gap-1 text-rose-400 font-medium" title="Contains circular dependency">
              <RefreshCw className="h-2.5 w-2.5" /> Cycle
            </span>
          )}
          {!data.hasEntry && !data.hasCycle && <span>Double-click to expand</span>}
        </div>
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-[var(--accent-hover)] !w-2.5 !h-2.5 !border-0" />
      <Handle type="source" position={Position.Right} id="right-source" className="!bg-[var(--accent-hover)] !w-2.5 !h-2.5 !border-0" />
    </div>
  );
});

FolderOverviewNode.displayName = 'FolderOverviewNode';
export default FolderOverviewNode;

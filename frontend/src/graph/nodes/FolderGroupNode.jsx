import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Folder, FolderOpen, ChevronDown, ChevronRight, Globe } from 'lucide-react';

/**
 * Module-level folder container node.
 * Supports collapsed summary card or expanded compound parent container.
 */
const FolderGroupNode = memo(({ data = {} }) => {
  const color = data.color || { hex: '#818cf8', soft: 'rgba(129, 140, 248, 0.14)' };
  const expanded = Boolean(data.expanded);
  const isDimmed = Boolean(data.isDimmed);

  if (expanded) {
    return (
      <div
        style={{
          borderColor: color.hex,
          backgroundColor: color.soft,
        }}
        className={`w-full h-full rounded-2xl border-2 border-dashed transition-opacity duration-200 ${
          isDimmed ? 'opacity-20' : 'opacity-100'
        }`}
      >
        <div
          onClick={() => data.onToggleFolder && data.onToggleFolder(data.folder)}
          className="px-3.5 py-2 flex items-center justify-between cursor-pointer select-none rounded-t-2xl bg-[var(--bg-surface-1)]/85 border-b border-[var(--border-subtle)]"
          title="Click to collapse folder"
        >
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen style={{ color: color.hex }} className="h-4 w-4 shrink-0" />
            <span className="text-xs font-bold text-[var(--text-primary)] truncate">
              {data.label}
            </span>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              ({data.fileCount})
            </span>
          </div>
          <ChevronDown className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => data.onToggleFolder && data.onToggleFolder(data.folder)}
      style={{ borderColor: color.hex, boxShadow: 'var(--shadow-md)' }}
      className={`w-full h-full rounded-2xl border-2 bg-[var(--bg-surface-1)] p-3.5 cursor-pointer transition-all duration-200 hover:scale-[1.02] flex flex-col justify-between ${
        isDimmed ? 'opacity-15' : 'opacity-100'
      }`}
      title="Click to expand folder files"
    >
      <Handle type="target" position={Position.Top} className="!bg-[var(--accent-hover)] !w-2.5 !h-2.5 !border-0" />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            style={{ backgroundColor: color.soft, color: color.hex }}
            className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0"
          >
            {data.is_external ? <Globe className="h-4 w-4" /> : <Folder className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--text-primary)] truncate">
              {data.label}
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)]">
              {data.fileCount} files • click to expand
            </div>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
      </div>

      {(data.findingsCount || 0) > 0 && (
        <div className="text-[10px] font-medium text-[var(--sev-high)] pt-1.5 border-t border-[var(--border-subtle)]">
          {data.findingsCount} finding{data.findingsCount > 1 ? 's' : ''} inside
        </div>
      )}

      <Handle type="source" position={Position.Bottom} className="!bg-[var(--accent-hover)] !w-2.5 !h-2.5 !border-0" />
    </div>
  );
});

FolderGroupNode.displayName = 'FolderGroupNode';
export default FolderGroupNode;

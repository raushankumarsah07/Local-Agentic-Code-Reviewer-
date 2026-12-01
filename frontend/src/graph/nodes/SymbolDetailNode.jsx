import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Box, Braces } from 'lucide-react';

/**
 * Detail-level node representing a class, method, or top-level function inside a file.
 */
const SymbolDetailNode = memo(({ data = {} }) => {
  const isClass = data.kind === 'class';
  const accent = isClass ? '#f472b6' : data.kind === 'method' ? '#34d399' : '#818cf8';

  return (
    <div
      style={{ borderColor: accent, boxShadow: 'var(--shadow-sm)' }}
      className="w-full h-full rounded-xl border bg-[var(--bg-surface-1)] px-3 py-2 flex items-center gap-2.5"
    >
      <Handle type="target" position={Position.Top} className="!bg-[var(--accent-hover)] !w-2 !h-2 !border-0" />

      <div
        style={{ backgroundColor: `${accent}22`, color: accent }}
        className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
      >
        {isClass ? <Box className="h-3.5 w-3.5" /> : <Braces className="h-3.5 w-3.5" />}
      </div>

      <div className="min-w-0">
        <div className="text-xs font-bold font-mono text-[var(--text-primary)] truncate">
          {data.label}
        </div>
        <div className="text-[10px] text-[var(--text-muted)] truncate">
          {data.subtitle}
        </div>
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-[var(--accent-hover)] !w-2 !h-2 !border-0" />
    </div>
  );
});

SymbolDetailNode.displayName = 'SymbolDetailNode';
export default SymbolDetailNode;

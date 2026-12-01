/**
 * Graph visual tokens, severity scales, folder colors, and edge styles.
 * Uses CSS variables from tokens.css where possible and crisp hex fallbacks
 * for SVG markers, edges, and MiniMap rendering.
 */

export const FOLDER_PALETTE = [
  { cssVar: 'var(--folder-0)', hex: '#818cf8', soft: 'rgba(129, 140, 248, 0.14)' },
  { cssVar: 'var(--folder-1)', hex: '#38bdf8', soft: 'rgba(56, 189, 248, 0.14)' },
  { cssVar: 'var(--folder-2)', hex: '#34d399', soft: 'rgba(52, 211, 153, 0.14)' },
  { cssVar: 'var(--folder-3)', hex: '#fbbf24', soft: 'rgba(251, 191, 36, 0.14)' },
  { cssVar: 'var(--folder-4)', hex: '#f472b6', soft: 'rgba(244, 114, 182, 0.14)' },
  { cssVar: 'var(--folder-5)', hex: '#a78bfa', soft: 'rgba(167, 139, 250, 0.14)' },
  { cssVar: 'var(--folder-6)', hex: '#2dd4bf', soft: 'rgba(45, 212, 191, 0.14)' },
  { cssVar: 'var(--folder-7)', hex: '#fb923c', soft: 'rgba(251, 146, 60, 0.14)' },
];

export const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low', 'info'];

export const SEVERITY_STYLES = {
  critical: {
    label: 'Critical',
    color: 'var(--sev-critical)',
    hex: '#f43f5e',
    bg: 'var(--sev-critical-bg)',
    border: 'var(--sev-critical-border)',
    glow: '0 0 0 1px rgba(244, 63, 94, 0.45), 0 0 18px rgba(244, 63, 94, 0.28)',
  },
  high: {
    label: 'High',
    color: 'var(--sev-high)',
    hex: '#fb923c',
    bg: 'var(--sev-high-bg)',
    border: 'var(--sev-high-border)',
    glow: '0 0 0 1px rgba(251, 146, 60, 0.42), 0 0 16px rgba(251, 146, 60, 0.22)',
  },
  medium: {
    label: 'Medium',
    color: 'var(--sev-medium)',
    hex: '#facc15',
    bg: 'var(--sev-medium-bg)',
    border: 'var(--sev-medium-border)',
    glow: '0 0 0 1px rgba(250, 204, 21, 0.36), 0 0 12px rgba(250, 204, 21, 0.16)',
  },
  low: {
    label: 'Low',
    color: 'var(--sev-low)',
    hex: '#38bdf8',
    bg: 'var(--sev-low-bg)',
    border: 'var(--sev-low-border)',
    glow: '0 0 0 1px rgba(56, 189, 248, 0.3)',
  },
  info: {
    label: 'Info',
    color: 'var(--sev-info)',
    hex: '#94a3b8',
    bg: 'var(--sev-info-bg)',
    border: 'var(--sev-info-border)',
    glow: 'none',
  },
};

export const EDGE_STYLES = {
  import: {
    label: 'Import',
    stroke: '#818cf8',
    strokeWidth: 2,
    dash: undefined,
  },
  call: {
    label: 'Call',
    stroke: '#34d399',
    strokeWidth: 2,
    dash: '6,3',
  },
  inheritance: {
    label: 'Inheritance',
    stroke: '#f472b6',
    strokeWidth: 2.2,
    dash: undefined,
  },
  external: {
    label: 'External Lib',
    stroke: '#64748b',
    strokeWidth: 1.5,
    dash: '4,4',
  },
  aggregated: {
    label: 'Folder Dependency',
    stroke: '#818cf8',
    strokeWidth: 2.5,
    dash: undefined,
  },
};

/**
 * Deterministic color entry for a folder name.
 * @param {string} folderName
 * @returns {{ cssVar: string, hex: string, soft: string }}
 */
export function getFolderColor(folderName) {
  if (!folderName || folderName === '(root)') {
    return FOLDER_PALETTE[0];
  }
  let hash = 0;
  for (let i = 0; i < folderName.length; i += 1) {
    hash = (hash << 5) - hash + folderName.charCodeAt(i);
    hash |= 0;
  }
  return FOLDER_PALETTE[Math.abs(hash) % FOLDER_PALETTE.length];
}

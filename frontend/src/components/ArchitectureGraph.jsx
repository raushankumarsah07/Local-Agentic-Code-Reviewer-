import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Panel,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from '@xyflow/react';
import {
  Layers,
  FolderTree,
  Code2,
  ArrowDownUp,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Globe,
  ChevronRight,
  Unlink,
  X,
  FileCode,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { buildFlowGraph, enrichGraphData } from '../graph/buildGraph';
import { layoutWithElk } from '../graph/layout';
import FolderOverviewNode from '../graph/nodes/FolderOverviewNode';
import FolderGroupNode from '../graph/nodes/FolderGroupNode';
import FileNode from '../graph/nodes/FileNode';
import SymbolDetailNode from '../graph/nodes/SymbolDetailNode';

const nodeTypes = {
  folderOverviewNode: FolderOverviewNode,
  folderGroupNode: FolderGroupNode,
  fileNode: FileNode,
  symbolDetailNode: SymbolDetailNode,
};

/**
 * Inner canvas component wrapped by ReactFlowProvider so we can call fitView cleanly.
 */
function ArchitectureGraphCanvas({
  projectId,
  graphData,
  findings = [],
  searchQuery = '',
  onNodeClick,
}) {
  const { fitView } = useReactFlow();

  // Zoom level: 'overview' | 'modules' | 'detail'
  const [level, setLevel] = useState('overview');
  const [direction, setDirection] = useState('TB');
  const [expandedFolders, setExpandedFolders] = useState(() => new Set());
  const [showIsolated, setShowIsolated] = useState(false);
  const [showExternal, setShowExternal] = useState(false);
  const [isolatedDrawerOpen, setIsolatedDrawerOpen] = useState(false);
  const [detailFile, setDetailFile] = useState(null);
  const [detailAst, setDetailAst] = useState(null);
  const [layouting, setLayouting] = useState(false);

  const enriched = useMemo(
    () => enrichGraphData(graphData, findings),
    [graphData, findings]
  );

  // Performance guard: auto-enable onlyRenderVisibleElements for large graphs (>300 nodes)
  const isLargeGraph = (enriched.nodes?.length || 0) > 300;

  // Fetch AST when entering Detail view for a file
  useEffect(() => {
    let cancelled = false;
    if (level !== 'detail' || !detailFile || !projectId || detailFile.is_external) {
      setDetailAst(null);
      return;
    }
    api
      .getFileAst(projectId, detailFile.path || detailFile.label)
      .then((res) => {
        if (!cancelled) setDetailAst(res);
      })
      .catch(() => {
        if (!cancelled) setDetailAst(null);
      });
    return () => {
      cancelled = true;
    };
  }, [level, detailFile, projectId]);

  const handleToggleFolder = useCallback((folderName) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderName)) next.delete(folderName);
      else next.add(folderName);
      return next;
    });
  }, []);

  // Build raw nodes & edges for current level
  const rawFlow = useMemo(() => {
    const built = buildFlowGraph(enriched, {
      level,
      expandedFolders,
      showIsolated,
      showExternal,
      detailFileId: detailFile?.id || null,
      detailAst,
    });

    // Attach folder toggle handler + search highlight
    const q = (searchQuery || '').trim().toLowerCase();
    const nodesWithHandlers = built.nodes.map((n) => {
      const labelMatch = q && String(n.data?.label || '').toLowerCase().includes(q);
      return {
        ...n,
        data: {
          ...n.data,
          onToggleFolder: handleToggleFolder,
          isHighlighted: Boolean(labelMatch),
          isDimmed: Boolean(q && !labelMatch),
        },
      };
    });

    return { nodes: nodesWithHandlers, edges: built.edges };
  }, [
    enriched,
    level,
    expandedFolders,
    showIsolated,
    showExternal,
    detailFile,
    detailAst,
    searchQuery,
    handleToggleFolder,
  ]);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Run ELK layout whenever graph structure or direction changes
  useEffect(() => {
    let cancelled = false;
    setLayouting(true);

    layoutWithElk(rawFlow.nodes, rawFlow.edges, direction).then((layouted) => {
      if (cancelled) return;
      setNodes(layouted.nodes);
      setEdges(layouted.edges);
      setLayouting(false);
      requestAnimationFrame(() => {
        fitView({ padding: 0.18, duration: 250 });
      });
    });

    return () => {
      cancelled = true;
    };
  }, [rawFlow, direction, setNodes, setEdges, fitView]);

  const handleNodeClick = useCallback(
    (_, node) => {
      if (!node?.data) return;
      if (node.type === 'fileNode' && onNodeClick) {
        onNodeClick(node.data);
      }
    },
    [onNodeClick]
  );

  const handleNodeDoubleClick = useCallback((_, node) => {
    if (!node?.data) return;
    if (node.type === 'folderOverviewNode') {
      const folder = node.data.folder;
      setExpandedFolders(new Set([folder]));
      setLevel('modules');
    } else if (node.type === 'fileNode' && !node.data.is_external) {
      setDetailFile(node.data);
      setLevel('detail');
    }
  }, []);

  if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[var(--bg-canvas)]">
        <div className="h-14 w-14 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center mb-4">
          <Sparkles className="h-7 w-7 text-[var(--accent-hover)]" />
        </div>
        <h3 className="text-base font-bold text-[var(--text-primary)]">
          No Architecture Graph Yet
        </h3>
        <p className="text-sm text-[var(--text-muted)] max-w-md mt-1">
          Run <strong>Parse AST</strong> or <strong>Analyze</strong> above to extract imports and build the interactive dependency graph.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative bg-[var(--bg-canvas)]" style={{ minHeight: '520px' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onlyRenderVisibleElements={isLargeGraph}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.12}
        maxZoom={2.5}
      >
        <Background color="var(--border-subtle)" gap={22} size={1} />
        <Controls />
        <MiniMap
          nodeStrokeWidth={3}
          nodeColor={(n) =>
            n.data?.is_external ? '#64748b' : n.data?.color?.hex || '#818cf8'
          }
          maskColor="rgba(11, 16, 27, 0.7)"
        />

        {/* Top-Left: Zoom Level Switcher + Breadcrumb */}
        <Panel position="top-left" className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[var(--bg-surface-1)]/95 backdrop-blur border border-[var(--border-default)] rounded-xl p-1 shadow-lg">
            {[
              { id: 'overview', label: 'Overview', icon: Layers },
              { id: 'modules', label: 'Modules', icon: FolderTree },
              { id: 'detail', label: 'Detail', icon: Code2 },
            ].map((item) => {
              const Icon = item.icon;
              const active = level === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLevel(item.id)}
                  aria-label={`Switch to ${item.label} view`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Breadcrumb */}
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-1)]/90 backdrop-blur border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] shadow-sm">
            <button
              type="button"
              onClick={() => setLevel('overview')}
              className="hover:text-[var(--text-primary)] font-medium"
            >
              Overview
            </button>
            {level !== 'overview' && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <button
                  type="button"
                  onClick={() => setLevel('modules')}
                  className="hover:text-[var(--text-primary)] font-medium"
                >
                  Modules
                </button>
              </>
            )}
            {level === 'detail' && detailFile && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span className="font-mono text-[var(--accent-hover)] truncate max-w-[160px]">
                  {detailFile.label}
                </span>
              </>
            )}
          </div>
        </Panel>

        {/* Top-Right: Layout Direction, External Libs, Isolated Files Badge */}
        <Panel position="top-right" className="flex flex-wrap items-center gap-2">
          {/* Direction Toggle */}
          <button
            type="button"
            onClick={() => setDirection((d) => (d === 'TB' ? 'LR' : 'TB'))}
            aria-label="Toggle layout direction"
            title="Switch Top-Bottom / Left-Right layout"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] shadow-sm transition-colors"
          >
            {direction === 'TB' ? (
              <ArrowDownUp className="h-3.5 w-3.5 text-[var(--accent-hover)]" />
            ) : (
              <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--accent-hover)]" />
            )}
            <span>{direction === 'TB' ? 'Top → Bottom' : 'Left → Right'}</span>
          </button>

          {/* External Libraries Toggle */}
          <button
            type="button"
            onClick={() => setShowExternal((v) => !v)}
            aria-label="Toggle external libraries"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium shadow-sm transition-colors ${
              showExternal
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-hover)]'
                : 'bg-[var(--bg-surface-1)]/95 border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>External</span>
          </button>

          {/* Isolated / Unconnected Files Badge + Toggle */}
          {enriched.isolatedFiles.length > 0 && (
            <div className="flex items-center rounded-xl bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setIsolatedDrawerOpen((o) => !o)}
                aria-label="Open unconnected files list"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--status-warning)] hover:bg-[var(--bg-surface-2)] transition-colors"
                title="View files with zero imports/dependents"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>{enriched.isolatedFiles.length} unconnected</span>
              </button>
              <button
                type="button"
                onClick={() => setShowIsolated((v) => !v)}
                aria-label="Toggle isolated files in graph"
                title={showIsolated ? 'Hide isolated files' : 'Show isolated files'}
                className={`px-2 py-1.5 border-l border-[var(--border-subtle)] text-xs transition-colors ${
                  showIsolated
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-hover)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {showIsolated ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </Panel>
      </ReactFlow>

      {/* Layouting Skeleton Pill */}
      {layouting && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] text-xs text-[var(--text-secondary)] shadow-lg">
          Computing ELK layout...
        </div>
      )}

      {/* Isolated Files Side List Drawer */}
      {isolatedDrawerOpen && (
        <aside
          aria-label="Unconnected files"
          className="absolute top-16 right-4 z-30 w-80 max-h-[70vh] rounded-2xl bg-[var(--bg-surface-1)]/95 backdrop-blur-md border border-[var(--border-default)] shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">
                Unconnected Files ({enriched.isolatedFiles.length})
              </h4>
              <p className="text-[11px] text-[var(--text-muted)]">
                Standalone scripts, assets, or dead-code candidates
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsolatedDrawerOpen(false)}
              aria-label="Close unconnected files list"
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {enriched.isolatedFiles.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onNodeClick && onNodeClick(f)}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-surface-2)] flex items-center justify-between gap-2 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileCode className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <span className="text-xs font-mono text-[var(--text-primary)] truncate">
                    {f.path || f.label}
                  </span>
                </div>
                {f.line_count > 0 && (
                  <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                    {f.line_count}L
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}

export default function ArchitectureGraph(props) {
  return (
    <ReactFlowProvider>
      <ArchitectureGraphCanvas {...props} />
    </ReactFlowProvider>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { toPng } from 'html-to-image';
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
  Search,
  SlidersHorizontal,
  Download,
  Maximize2,
  Info,
  Play,
  RefreshCw,
  Crown,
} from 'lucide-react';
import { api } from '../api/client';
import { buildFlowGraph, enrichGraphData } from '../graph/buildGraph';
import { layoutWithElk } from '../graph/layout';
import { EDGE_STYLES, SEVERITY_ORDER, SEVERITY_STYLES } from '../graph/styles';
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

function ArchitectureGraphCanvas({
  projectId,
  graphData,
  findings = [],
  searchQuery = '',
  onNodeClick,
}) {
  const { fitView } = useReactFlow();
  const wrapperRef = useRef(null);

  // Zoom level & layout controls
  const [level, setLevel] = useState('overview');
  const [direction, setDirection] = useState('TB');
  const [expandedFolders, setExpandedFolders] = useState(() => new Set());
  const [showIsolated, setShowIsolated] = useState(false);
  const [showExternal, setShowExternal] = useState(false);
  const [isolatedDrawerOpen, setIsolatedDrawerOpen] = useState(false);
  const [detailFile, setDetailFile] = useState(null);
  const [detailAst, setDetailAst] = useState(null);
  const [layouting, setLayouting] = useState(false);

  // Step C: Focus mode, filters, autocomplete search, legend
  const [focusedNodeId, setFocusedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [localSearch, setLocalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  const [folderFilter, setFolderFilter] = useState('all');
  const [edgeTypeFilter, setEdgeTypeFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [minConnections, setMinConnections] = useState(0);

  const activeFilterCount =
    (folderFilter !== 'all' ? 1 : 0) +
    (edgeTypeFilter !== 'all' ? 1 : 0) +
    (severityFilter !== 'all' ? 1 : 0) +
    (minConnections > 0 ? 1 : 0);

  const enriched = useMemo(
    () => enrichGraphData(graphData, findings),
    [graphData, findings]
  );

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

  // Build structural graph (without focus/search styling so ELK doesn't re-run on hover)
  const structuralFlow = useMemo(() => {
    return buildFlowGraph(enriched, {
      level,
      expandedFolders,
      showIsolated,
      showExternal,
      detailFileId: detailFile?.id || null,
      detailAst,
      filters: {
        folderFilter,
        edgeTypeFilter,
        severityFilter,
        minConnections,
      },
    });
  }, [
    enriched,
    level,
    expandedFolders,
    showIsolated,
    showExternal,
    detailFile,
    detailAst,
    folderFilter,
    edgeTypeFilter,
    severityFilter,
    minConnections,
  ]);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Run ELK layout only when structure or direction changes
  useEffect(() => {
    let cancelled = false;
    setLayouting(true);

    layoutWithElk(structuralFlow.nodes, structuralFlow.edges, direction).then((layouted) => {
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
  }, [structuralFlow, direction, setNodes, setEdges, fitView]);

  // Compute Focus Mode + Search visual styling without re-running ELK
  const activeFocusId = focusedNodeId || hoveredNodeId;
  const combinedQuery = (localSearch || searchQuery || '').trim().toLowerCase();

  const styledNodes = useMemo(() => {
    const neighborIds = new Set();
    if (activeFocusId) {
      neighborIds.add(activeFocusId);
      edges.forEach((e) => {
        if (e.source === activeFocusId) neighborIds.add(e.target);
        if (e.target === activeFocusId) neighborIds.add(e.source);
      });
    }

    return nodes.map((n) => {
      const labelMatch =
        combinedQuery &&
        String(n.data?.label || n.data?.path || '')
          .toLowerCase()
          .includes(combinedQuery);

      let isDimmed = false;
      if (activeFocusId) {
        isDimmed = !neighborIds.has(n.id);
      } else if (combinedQuery) {
        isDimmed = !labelMatch;
      }

      return {
        ...n,
        data: {
          ...n.data,
          onToggleFolder: handleToggleFolder,
          isHighlighted: Boolean(labelMatch || (activeFocusId && n.id === activeFocusId)),
          isDimmed,
        },
      };
    });
  }, [nodes, edges, activeFocusId, combinedQuery, handleToggleFolder]);

  const styledEdges = useMemo(() => {
    return edges.map((e) => {
      if (!activeFocusId) {
        return e;
      }
      const connected = e.source === activeFocusId || e.target === activeFocusId;
      return {
        ...e,
        animated: connected,
        style: {
          ...(e.style || {}),
          opacity: connected ? 1 : 0.12,
          strokeWidth: connected ? Math.max(2.6, e.style?.strokeWidth || 2) : 1.2,
        },
      };
    });
  }, [edges, activeFocusId]);

  // Autocomplete suggestions for current canvas nodes
  const autocompleteItems = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    if (!q) return [];
    return nodes
      .filter((n) =>
        String(n.data?.label || n.data?.path || '')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 8);
  }, [nodes, localSearch]);

  const handleZoomToNode = useCallback(
    (node) => {
      if (!node) return;
      setFocusedNodeId(node.id);
      setLocalSearch(node.data?.label || '');
      setSearchFocused(false);
      fitView({ nodes: [{ id: node.id }], duration: 350, padding: 0.55 });
      if (node.type === 'fileNode' && onNodeClick) {
        onNodeClick(node.data);
      }
    },
    [fitView, onNodeClick]
  );

  const handleNodeClick = useCallback(
    (_, node) => {
      if (!node?.data) return;
      setFocusedNodeId(node.id);
      if (node.type === 'fileNode' && onNodeClick) {
        onNodeClick(node.data);
      }
    },
    [onNodeClick]
  );

  const handleNodeDoubleClick = useCallback((_, node) => {
    if (!node?.data) return;
    setFocusedNodeId(null);
    if (node.type === 'folderOverviewNode') {
      setExpandedFolders(new Set([node.data.folder]));
      setLevel('modules');
    } else if (node.type === 'fileNode' && !node.data.is_external) {
      setDetailFile(node.data);
      setLevel('detail');
    }
  }, []);

  const handlePaneClick = useCallback(() => {
    setFocusedNodeId(null);
    setSearchFocused(false);
    setFiltersOpen(false);
  }, []);

  const handleExportPng = useCallback(async () => {
    if (!wrapperRef.current || exportingPng) return;
    setExportingPng(true);
    try {
      const dataUrl = await toPng(wrapperRef.current, {
        backgroundColor: getComputedStyle(document.documentElement)
          .getPropertyValue('--bg-canvas')
          .trim() || '#0b101b',
        pixelRatio: 2,
      });
      const link = document.createElement('a');
      link.download = `architecture-${level}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('PNG export failed:', err);
    } finally {
      setExportingPng(false);
    }
  }, [exportingPng, level]);

  const resetFilters = () => {
    setFolderFilter('all');
    setEdgeTypeFilter('all');
    setSeverityFilter('all');
    setMinConnections(0);
  };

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
    <div
      ref={wrapperRef}
      className="w-full h-full relative bg-[var(--bg-canvas)]"
      style={{ minHeight: '520px' }}
    >
      <ReactFlow
        nodes={styledNodes}
        edges={styledEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onNodeMouseEnter={(_, node) => setHoveredNodeId(node.id)}
        onNodeMouseLeave={() => setHoveredNodeId(null)}
        onPaneClick={handlePaneClick}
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

        {/* Top-Left: Zoom Level Switcher + Breadcrumb + Autocomplete Search */}
        <Panel position="top-left" className="flex flex-wrap items-center gap-2 max-w-[62%]">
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
                  onClick={() => {
                    setFocusedNodeId(null);
                    setLevel(item.id);
                  }}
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
          <div className="hidden xl:flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-1)]/90 backdrop-blur border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] shadow-sm">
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
                <span className="font-mono text-[var(--accent-hover)] truncate max-w-[140px]">
                  {detailFile.label}
                </span>
              </>
            )}
          </div>

          {/* Autocomplete Search-to-Zoom */}
          <div className="relative">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Zoom to node..."
                aria-label="Search and zoom to graph node"
                className="w-44 pl-8 pr-7 py-1.5 rounded-xl bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] shadow-sm"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    setFocusedNodeId(null);
                  }}
                  aria-label="Clear node search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {searchFocused && autocompleteItems.length > 0 && (
              <div className="absolute left-0 mt-1.5 w-64 rounded-xl bg-[var(--bg-surface-1)] border border-[var(--border-default)] shadow-2xl overflow-hidden z-40">
                {autocompleteItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleZoomToNode(item)}
                    className="w-full px-3 py-2 text-left hover:bg-[var(--bg-surface-2)] flex items-center justify-between gap-2 text-xs transition-colors"
                  >
                    <span className="font-mono text-[var(--text-primary)] truncate">
                      {item.data?.label}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                      {item.data?.folder || item.type}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Panel>

        {/* Top-Right: Filters, Direction, External, Isolated, Fit View, Export PNG */}
        <Panel position="top-right" className="flex flex-wrap items-center gap-2">
          {/* Filters Popover Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-label="Toggle graph filters"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium shadow-sm transition-colors ${
                activeFilterCount > 0 || filtersOpen
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-hover)]'
                  : 'bg-[var(--bg-surface-1)]/95 border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[var(--accent-primary)] text-white text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {filtersOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[var(--bg-surface-1)] border border-[var(--border-default)] shadow-2xl p-4 space-y-3 z-40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    Graph Filters
                  </span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-[11px] text-[var(--accent-hover)] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Folder</span>
                  <select
                    value={folderFilter}
                    onChange={(e) => setFolderFilter(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="all">All folders</option>
                    {enriched.folders.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Edge Type</span>
                  <select
                    value={edgeTypeFilter}
                    onChange={(e) => setEdgeTypeFilter(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="all">All edges</option>
                    <option value="import">Import</option>
                    <option value="call">Call</option>
                    <option value="inheritance">Inheritance</option>
                    <option value="external">External</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Severity</span>
                  <select
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="all">All severities</option>
                    {SEVERITY_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {SEVERITY_STYLES[s].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                    <span>Min Connections</span>
                    <span className="font-mono text-[var(--text-primary)]">{minConnections}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={minConnections}
                    onChange={(e) => setMinConnections(Number(e.target.value))}
                    className="w-full accent-[var(--accent-primary)]"
                  />
                </label>
              </div>
            )}
          </div>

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
            <span className="hidden lg:inline">{direction === 'TB' ? 'TB' : 'LR'}</span>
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
            <span className="hidden lg:inline">External</span>
          </button>

          {/* Isolated Files Badge + Toggle */}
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

          {/* Fit View */}
          <button
            type="button"
            onClick={() => fitView({ padding: 0.18, duration: 300 })}
            aria-label="Fit graph to view"
            title="Fit view"
            className="p-1.5 rounded-xl bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shadow-sm transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          {/* Export PNG */}
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exportingPng}
            aria-label="Export graph as PNG"
            title="Export graph as PNG"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] shadow-sm transition-colors disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">PNG</span>
          </button>
        </Panel>

        {/* Bottom-Left: Interactive Legend & Focus Reset Pill */}
        <Panel position="bottom-left" className="flex flex-col items-start gap-2 ml-12">
          {focusedNodeId && (
            <button
              type="button"
              onClick={() => setFocusedNodeId(null)}
              className="px-3 py-1.5 rounded-full bg-[var(--accent-primary)] text-white text-xs font-semibold shadow-lg flex items-center gap-1.5"
            >
              <span>Focus Mode Active</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {legendOpen && (
            <div className="w-72 rounded-2xl bg-[var(--bg-surface-1)]/95 backdrop-blur-md border border-[var(--border-default)] p-3.5 shadow-2xl space-y-2.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[var(--text-primary)]">Graph Legend</span>
                <button
                  type="button"
                  onClick={() => setLegendOpen(false)}
                  aria-label="Close legend"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  Severity Border / Glow
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SEVERITY_ORDER.slice(0, 4).map((s) => (
                    <span
                      key={s}
                      style={{
                        color: SEVERITY_STYLES[s].color,
                        backgroundColor: SEVERITY_STYLES[s].bg,
                        borderColor: SEVERITY_STYLES[s].border,
                      }}
                      className="px-2 py-0.5 rounded-full border text-[10px] font-semibold"
                    >
                      {SEVERITY_STYLES[s].label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  Node Badges
                </span>
                <div className="grid grid-cols-2 gap-1 text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <Play className="h-3 w-3 text-emerald-400" /> Entry Point
                  </span>
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="h-3 w-3 text-rose-400" /> Cycle Member
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Crown className="h-3 w-3 text-amber-400" /> God Module
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Globe className="h-3 w-3 text-[var(--text-muted)]" /> External Lib
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                  Edge Types
                </span>
                <div className="flex flex-wrap gap-2 text-[var(--text-secondary)]">
                  {['import', 'call', 'inheritance', 'external'].map((k) => (
                    <span key={k} className="flex items-center gap-1">
                      <span
                        style={{ backgroundColor: EDGE_STYLES[k].stroke }}
                        className="w-3 h-0.5 inline-block rounded"
                      />
                      {EDGE_STYLES[k].label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setLegendOpen((o) => !o)}
            aria-label="Toggle graph legend"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] shadow-md"
          >
            <Info className="h-3.5 w-3.5 text-[var(--accent-hover)]" />
            <span>Legend</span>
          </button>
        </Panel>
      </ReactFlow>

      {/* Layouting Skeleton Pill */}
      {layouting && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-[var(--bg-surface-1)]/95 border border-[var(--border-default)] text-xs text-[var(--text-secondary)] shadow-lg">
          Computing ELK layout...
        </div>
      )}

      {/* Helpful Canvas Overlay if filters/isolated hiding leaves 0 visible nodes */}
      {!layouting && styledNodes.length === 0 && enriched.nodes.length > 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none p-4">
          <div className="pointer-events-auto max-w-md rounded-2xl bg-[var(--bg-surface-1)]/95 backdrop-blur-md border border-[var(--border-default)] p-6 text-center shadow-2xl space-y-3">
            <Unlink className="h-8 w-8 text-[var(--status-warning)] mx-auto" />
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              No Connected Nodes Matching Current Filters
            </h4>
            <p className="text-xs text-[var(--text-muted)]">
              This repository has {enriched.isolatedFiles.length} file(s) with no import edges or hidden by active filters.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowIsolated(true);
                  resetFilters();
                }}
                className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
              >
                Show All Files
              </button>
            </div>
          </div>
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

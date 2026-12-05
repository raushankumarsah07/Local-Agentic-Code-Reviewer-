import { EDGE_STYLES, SEVERITY_ORDER, getFolderColor } from './styles';
import { MarkerType } from '@xyflow/react';

const ENTRY_POINT_PATTERNS = [
  /^main\.(py|js|jsx|ts|tsx)$/i,
  /^app\.(py|js|jsx|ts|tsx)$/i,
  /^server\.(py|js|jsx|ts|tsx)$/i,
  /^index\.(js|jsx|ts|tsx)$/i,
  /^__main__\.py$/i,
  /^manage\.py$/i,
];

/**
 * Extract top-level folder/package name from a file path.
 * @param {string} filePath
 * @param {boolean} isExternal
 * @returns {string}
 */
export function extractFolderName(filePath, isExternal = false) {
  if (isExternal) return 'external';
  if (!filePath) return '(root)';
  const clean = String(filePath).replace(/^\/+/, '');
  if (!clean.includes('/')) return '(root)';
  return clean.split('/')[0] || '(root)';
}

/**
 * Detect nodes participating in directed cycles using Tarjan's SCC algorithm.
 * @param {string[]} nodeIds
 * @param {Array<{source: string, target: string}>} edges
 * @returns {Set<string>}
 */
function detectCycleNodes(nodeIds, edges) {
  const adj = new Map();
  nodeIds.forEach((id) => adj.set(id, []));
  edges.forEach((e) => {
    if (adj.has(e.source) && adj.has(e.target)) {
      adj.get(e.source).push(e.target);
    }
  });

  let index = 0;
  const indices = new Map();
  const lowlink = new Map();
  const onStack = new Set();
  const stack = [];
  const cycleNodes = new Set();

  function strongConnect(v) {
    indices.set(v, index);
    lowlink.set(v, index);
    index += 1;
    stack.push(v);
    onStack.add(v);

    for (const w of adj.get(v) || []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowlink.set(v, Math.min(lowlink.get(v), lowlink.get(w)));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v), indices.get(w)));
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const scc = [];
      let w;
      do {
        w = stack.pop();
        onStack.delete(w);
        scc.push(w);
      } while (w !== v);

      if (scc.length > 1) {
        scc.forEach((id) => cycleNodes.add(id));
      } else if (scc.length === 1 && (adj.get(v) || []).includes(v)) {
        cycleNodes.add(v);
      }
    }
  }

  for (const id of nodeIds) {
    if (!indices.has(id)) strongConnect(id);
  }
  return cycleNodes;
}

/**
 * Enrich raw backend graphData with folder, severity, degree, entry-point, cycle, and isolation flags.
 * Computes everything client-side so zero backend changes are required.
 *
 * @param {object} graphData - Raw response from GET /projects/{id}/graph
 * @param {Array} findings - Array of finding objects from GET /projects/{id}/findings
 * @returns {object} Enriched graph model
 */
export function enrichGraphData(graphData, findings = []) {
  const rawNodes = graphData?.nodes || [];
  const rawEdges = graphData?.edges || [];

  // Map findings by file path
  const findingsByFile = new Map();
  (findings || []).forEach((f) => {
    const fileKey = f.file_path || f.file || '';
    if (!fileKey) return;
    if (!findingsByFile.has(fileKey)) {
      findingsByFile.set(fileKey, []);
    }
    findingsByFile.get(fileKey).push(f);
  });

  // Degree counts from edges (fallback if backend didn't populate)
  const inDeg = new Map();
  const outDeg = new Map();
  rawEdges.forEach((e) => {
    outDeg.set(e.source, (outDeg.get(e.source) || 0) + 1);
    inDeg.set(e.target, (inDeg.get(e.target) || 0) + 1);
  });

  const internalIds = rawNodes.filter((n) => !n.is_external).map((n) => n.id);
  const internalEdges = rawEdges.filter((e) => !e.is_external);
  const cycleNodeIds = detectCycleNodes(internalIds, internalEdges);

  const enrichedNodes = rawNodes.map((n) => {
    const folder = extractFolderName(n.path || n.label, n.is_external);
    const inDegree = n.in_degree ?? inDeg.get(n.id) ?? 0;
    const outDegree = n.out_degree ?? outDeg.get(n.id) ?? 0;
    const degree = inDegree + outDegree;

    const fileFindings = findingsByFile.get(n.path || n.label) || [];
    const severityCounts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    fileFindings.forEach((f) => {
      const sev = String(f.severity || 'info').toLowerCase();
      if (sev in severityCounts) severityCounts[sev] += 1;
      else severityCounts.info += 1;
    });

    const maxSeverity =
      SEVERITY_ORDER.find((sev) => severityCounts[sev] > 0) || null;

    const baseName = (n.label || n.path || '').split('/').pop() || '';
    const isEntryPoint =
      !n.is_external &&
      ENTRY_POINT_PATTERNS.some((pattern) => pattern.test(baseName));

    const isGodModule =
      !n.is_external && (degree >= 6 || (n.line_count || 0) >= 350);

    return {
      ...n,
      folder,
      in_degree: inDegree,
      out_degree: outDegree,
      degree,
      is_isolated: degree === 0,
      is_entry_point: isEntryPoint,
      in_cycle: cycleNodeIds.has(n.id),
      is_god_module: isGodModule,
      findings_count: fileFindings.length,
      severity_counts: severityCounts,
      max_severity: maxSeverity,
      findings: fileFindings,
    };
  });

  const isolatedFiles = enrichedNodes.filter((n) => !n.is_external && n.is_isolated);
  const connectedCount = enrichedNodes.filter((n) => !n.is_isolated).length;

  const enrichedEdges = rawEdges.map((e) => ({
    ...e,
    edge_type: e.is_external ? 'external' : e.edge_type || 'import',
  }));

  return {
    nodes: enrichedNodes,
    edges: enrichedEdges,
    isolatedFiles,
    connectedCount,
    folders: Array.from(
      new Set(enrichedNodes.filter((n) => !n.is_external).map((n) => n.folder))
    ).sort(),
  };
}

/**
 * Build React Flow nodes and edges for the requested zoom level.
 *
 * @param {object} enriched - Output of enrichGraphData()
 * @param {object} options
 * @param {'overview' | 'modules' | 'detail'} options.level
 * @param {Set<string>} options.expandedFolders
 * @param {boolean} options.showIsolated
 * @param {boolean} options.showExternal
 * @param {string | null} options.detailFileId - Selected file node id for Detail view
 * @param {object | null} options.detailAst - Parsed AST data for Detail view
 * @param {object} [options.filters] - Optional facet filters
 * @returns {{ nodes: Array, edges: Array }}
 */
export function buildFlowGraph(
  enriched,
  {
    level = 'overview',
    expandedFolders = new Set(),
    showIsolated = false,
    showExternal = false,
    detailFileId = null,
    detailAst = null,
    filters = {},
  } = {}
) {
  if (!enriched || !enriched.nodes?.length) {
    return { nodes: [], edges: [] };
  }

  const {
    folderFilter = 'all',
    edgeTypeFilter = 'all',
    severityFilter = 'all',
    minConnections = 0,
  } = filters;

  const matchesSeverity = (node) => {
    if (severityFilter === 'all') return true;
    return (node.severity_counts?.[severityFilter] || 0) > 0;
  };

  // ── 1. OVERVIEW LEVEL: One node per top-level folder ─────────────────────
  if (level === 'overview') {
    const folderMap = new Map();
    const forceShowFolders = showIsolated || enriched.connectedCount === 0;

    enriched.nodes.forEach((n) => {
      if (n.is_external && !showExternal) return;
      if (!n.is_external && !forceShowFolders && n.is_isolated) return;
      if (folderFilter !== 'all' && n.folder !== folderFilter) return;

      const key = n.folder;
      if (!folderMap.has(key)) {
        folderMap.set(key, {
          id: `folder::${key}`,
          folder: key,
          is_external: n.is_external,
          files: [],
          totalLines: 0,
          findingsCount: 0,
          severityCounts: { critical: 0, high: 0, medium: 0, low: 0, info: 0 },
          hasCycle: false,
          hasEntry: false,
        });
      }
      const entry = folderMap.get(key);
      entry.files.push(n);
      entry.totalLines += n.line_count || 0;
      entry.findingsCount += n.findings_count || 0;
      SEVERITY_ORDER.forEach((s) => {
        entry.severityCounts[s] += n.severity_counts?.[s] || 0;
      });
      if (n.in_cycle) entry.hasCycle = true;
      if (n.is_entry_point) entry.hasEntry = true;
    });

    // Aggregate edges between folders
    const nodeFolderById = new Map(enriched.nodes.map((n) => [n.id, n.folder]));
    const edgeAgg = new Map();

    enriched.edges.forEach((e) => {
      if (e.is_external && !showExternal) return;
      if (edgeTypeFilter !== 'all' && e.edge_type !== edgeTypeFilter) return;
      const srcFolder = nodeFolderById.get(e.source);
      const tgtFolder = nodeFolderById.get(e.target);
      if (!srcFolder || !tgtFolder || srcFolder === tgtFolder) return;
      if (!folderMap.has(srcFolder) || !folderMap.has(tgtFolder)) return;

      const key = `${srcFolder}-->${tgtFolder}`;
      if (!edgeAgg.has(key)) {
        edgeAgg.set(key, {
          id: `fedge::${key}`,
          source: `folder::${srcFolder}`,
          target: `folder::${tgtFolder}`,
          count: 0,
          is_external: e.is_external,
        });
      }
      edgeAgg.get(key).count += 1;
    });

    const flowNodes = Array.from(folderMap.values())
      .filter((f) =>
        severityFilter === 'all' ? true : (f.severityCounts[severityFilter] || 0) > 0
      )
      .map((f) => {
        const maxSev = SEVERITY_ORDER.find((s) => f.severityCounts[s] > 0) || null;
        const sizeBoost = Math.min(80, f.files.length * 6);
        const width = 220 + sizeBoost;
        const height = 104 + Math.min(28, f.files.length * 2);

        return {
          id: f.id,
          type: 'folderOverviewNode',
          position: { x: 0, y: 0 },
          width,
          height,
          data: {
            ...f,
            label: f.folder === 'external' ? 'External Libraries' : f.folder,
            fileCount: f.files.length,
            max_severity: maxSev,
            color: getFolderColor(f.folder),
          },
        };
      });

    const validIds = new Set(flowNodes.map((n) => n.id));
    const flowEdges = Array.from(edgeAgg.values())
      .filter((e) => validIds.has(e.source) && validIds.has(e.target))
      .map((e) => {
        const stylePreset = e.is_external ? EDGE_STYLES.external : EDGE_STYLES.aggregated;
        const width = Math.min(6, 1.5 + Math.log2(e.count + 1) * 1.3);
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: 'smoothstep',
          animated: !e.is_external,
          label: `${e.count} import${e.count > 1 ? 's' : ''}`,
          labelStyle: { fill: 'var(--text-secondary)', fontSize: 11, fontWeight: 600 },
          labelBgStyle: { fill: 'var(--bg-surface-2)', fillOpacity: 0.9 },
          labelBgPadding: [6, 3],
          labelBgBorderRadius: 6,
          style: {
            stroke: stylePreset.stroke,
            strokeWidth: width,
            strokeDasharray: stylePreset.dash,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: stylePreset.stroke,
            width: 16,
            height: 16,
          },
          data: { count: e.count, edge_type: e.is_external ? 'external' : 'import' },
        };
      });

    return { nodes: flowNodes, edges: flowEdges };
  }

  // ── 2. MODULE LEVEL: Collapsible folder groups + file nodes ──────────────
  if (level === 'modules') {
    const visibleFiles = enriched.nodes.filter((n) => {
      if (n.is_external && !showExternal) return false;
      if (!n.is_external && !showIsolated && n.is_isolated) return false;
      if (folderFilter !== 'all' && n.folder !== folderFilter) return false;
      if (n.degree < minConnections) return false;
      if (!matchesSeverity(n)) return false;
      return true;
    });

    const filesByFolder = new Map();
    visibleFiles.forEach((n) => {
      if (!filesByFolder.has(n.folder)) filesByFolder.set(n.folder, []);
      filesByFolder.get(n.folder).push(n);
    });

    const flowNodes = [];
    const fileToRenderedTarget = new Map();

    filesByFolder.forEach((files, folder) => {
      const groupId = `group::${folder}`;
      const isExpanded = expandedFolders.has(folder);
      const totalFindings = files.reduce((acc, f) => acc + (f.findings_count || 0), 0);

      if (!isExpanded) {
        // Collapsed folder card
        flowNodes.push({
          id: groupId,
          type: 'folderGroupNode',
          position: { x: 0, y: 0 },
          width: 240,
          height: 98,
          data: {
            folder,
            label: folder === 'external' ? 'External Libraries' : folder,
            fileCount: files.length,
            findingsCount: totalFindings,
            expanded: false,
            color: getFolderColor(folder),
            is_external: folder === 'external',
          },
        });
        files.forEach((f) => fileToRenderedTarget.set(f.id, groupId));
      } else {
        // Expanded compound parent group node
        flowNodes.push({
          id: groupId,
          type: 'folderGroupNode',
          position: { x: 0, y: 0 },
          style: {
            backgroundColor: 'transparent',
            border: 'none',
          },
          data: {
            folder,
            label: folder === 'external' ? 'External Libraries' : folder,
            fileCount: files.length,
            findingsCount: totalFindings,
            expanded: true,
            color: getFolderColor(folder),
            is_external: folder === 'external',
          },
        });

        files.forEach((f) => {
          const degScale = Math.min(36, f.degree * 4);
          const w = 216 + degScale;
          const h = 88;
          flowNodes.push({
            id: f.id,
            type: 'fileNode',
            parentId: groupId,
            extent: 'parent',
            position: { x: 0, y: 0 },
            width: w,
            height: h,
            data: {
              ...f,
              color: getFolderColor(folder),
            },
          });
          fileToRenderedTarget.set(f.id, f.id);
        });
      }
    });

    // Deduplicate edges when folders are collapsed
    const seenEdge = new Set();
    const flowEdges = [];

    enriched.edges.forEach((e) => {
      if (e.is_external && !showExternal) return;
      if (edgeTypeFilter !== 'all' && e.edge_type !== edgeTypeFilter) return;

      const src = fileToRenderedTarget.get(e.source);
      const tgt = fileToRenderedTarget.get(e.target);
      if (!src || !tgt || src === tgt) return;

      const dedupeKey = `${src}-->${tgt}::${e.edge_type}`;
      if (seenEdge.has(dedupeKey)) return;
      seenEdge.add(dedupeKey);

      const preset = EDGE_STYLES[e.edge_type] || EDGE_STYLES.import;
      flowEdges.push({
        id: `medge::${dedupeKey}`,
        source: src,
        target: tgt,
        type: 'smoothstep',
        animated: false,
        style: {
          stroke: preset.stroke,
          strokeWidth: preset.strokeWidth,
          strokeDasharray: preset.dash,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: preset.stroke,
          width: 14,
          height: 14,
        },
        data: {
          edge_type: e.edge_type,
          symbols: e.imported_symbols,
          line_number: e.line_number,
        },
      });
    });

    return { nodes: flowNodes, edges: flowEdges };
  }

  // ── 3. DETAIL LEVEL: Classes & Functions of a selected file ──────────────
  const targetFile =
    enriched.nodes.find((n) => n.id === detailFileId) ||
    enriched.nodes.find((n) => !n.is_external && !n.is_isolated) ||
    enriched.nodes[0];

  if (!targetFile) return { nodes: [], edges: [] };

  const flowNodes = [
    {
      id: targetFile.id,
      type: 'fileNode',
      position: { x: 0, y: 0 },
      width: 240,
      height: 92,
      data: {
        ...targetFile,
        color: getFolderColor(targetFile.folder),
      },
    },
  ];
  const flowEdges = [];

  if (detailAst && detailAst.is_parsable) {
    (detailAst.classes || []).forEach((cls, idx) => {
      const clsId = `sym::class::${cls.name}::${idx}`;
      flowNodes.push({
        id: clsId,
        type: 'symbolDetailNode',
        position: { x: 0, y: 0 },
        width: 215,
        height: 76,
        data: {
          kind: 'class',
          label: cls.name,
          subtitle: `${(cls.methods || []).length} methods • L${cls.start_line}-${cls.end_line}`,
          bases: cls.bases || [],
        },
      });
      flowEdges.push({
        id: `dedge::${targetFile.id}->${clsId}`,
        source: targetFile.id,
        target: clsId,
        type: 'smoothstep',
        style: { stroke: EDGE_STYLES.inheritance.stroke, strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_STYLES.inheritance.stroke },
        data: { edge_type: 'inheritance' },
      });

      (cls.methods || []).slice(0, 8).forEach((m, mIdx) => {
        const mId = `sym::method::${cls.name}::${m.name}::${mIdx}`;
        flowNodes.push({
          id: mId,
          type: 'symbolDetailNode',
          position: { x: 0, y: 0 },
          width: 200,
          height: 68,
          data: {
            kind: 'method',
            label: `${m.name}()`,
            subtitle: `L${m.start_line}-${m.end_line}`,
          },
        });
        flowEdges.push({
          id: `dedge::${clsId}->${mId}`,
          source: clsId,
          target: mId,
          type: 'smoothstep',
          style: { stroke: EDGE_STYLES.call.stroke, strokeWidth: 1.6, strokeDasharray: '5,3' },
          markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_STYLES.call.stroke },
          data: { edge_type: 'call' },
        });
      });
    });

    (detailAst.functions || []).slice(0, 12).forEach((fn, idx) => {
      const fnId = `sym::fn::${fn.name}::${idx}`;
      flowNodes.push({
        id: fnId,
        type: 'symbolDetailNode',
        position: { x: 0, y: 0 },
        width: 205,
        height: 70,
        data: {
          kind: 'function',
          label: `${fn.name}()`,
          subtitle: `${(fn.params || []).length} params • L${fn.start_line}-${fn.end_line}`,
        },
      });
      flowEdges.push({
        id: `dedge::${targetFile.id}->${fnId}`,
        source: targetFile.id,
        target: fnId,
        type: 'smoothstep',
        style: { stroke: EDGE_STYLES.import.stroke, strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_STYLES.import.stroke },
        data: { edge_type: 'import' },
      });
    });
  }

  return { nodes: flowNodes, edges: flowEdges };
}

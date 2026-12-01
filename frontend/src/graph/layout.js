import ELK from 'elkjs/lib/elk.bundled.js';

const elk = new ELK();

/**
 * Compute clean hierarchical layered layout using ELKjs.
 * Supports compound parent-group nodes (Module view) and TB / LR directions
 * with generous spacing so nodes never overlap.
 *
 * @param {Array} nodes - React Flow nodes (flat list; children have parentId)
 * @param {Array} edges - React Flow edges
 * @param {'TB' | 'LR'} direction - Layout direction
 * @returns {Promise<{ nodes: Array, edges: Array }>}
 */
export async function layoutWithElk(nodes, edges, direction = 'TB') {
  if (!nodes || nodes.length === 0) {
    return { nodes: [], edges: [] };
  }

  const elkDirection = direction === 'LR' ? 'RIGHT' : 'DOWN';

  // Separate top-level nodes and child nodes (grouped by parentId)
  const childrenByParent = new Map();
  const topLevelNodes = [];

  nodes.forEach((n) => {
    if (n.parentId) {
      if (!childrenByParent.has(n.parentId)) {
        childrenByParent.set(n.parentId, []);
      }
      childrenByParent.get(n.parentId).push(n);
    } else {
      topLevelNodes.push(n);
    }
  });

  const elkChildren = topLevelNodes.map((n) => {
    const nested = childrenByParent.get(n.id);
    if (nested && nested.length > 0) {
      return {
        id: n.id,
        layoutOptions: {
          'elk.padding': '[top=46,left=22,bottom=22,right=22]',
          'elk.algorithm': 'layered',
          'elk.direction': elkDirection,
          'elk.spacing.nodeNode': '28',
          'elk.layered.spacing.nodeNodeBetweenLayers': '48',
        },
        children: nested.map((child) => ({
          id: child.id,
          width: child.width || 220,
          height: child.height || 88,
        })),
      };
    }

    return {
      id: n.id,
      width: n.width || 230,
      height: n.height || 96,
    };
  });

  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': elkDirection,
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.spacing.nodeNode': '48',
      'elk.layered.spacing.nodeNodeBetweenLayers': '80',
      'elk.spacing.componentComponent': '64',
      'elk.edgeRouting': 'ORTHOGONAL',
    },
    children: elkChildren,
    edges: edges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    })),
  };

  try {
    const layouted = await elk.layout(elkGraph);

    const posMap = new Map();
    const sizeMap = new Map();

    const collectPositions = (elkNode) => {
      if (!elkNode) return;
      if (elkNode.id !== 'root') {
        posMap.set(elkNode.id, { x: elkNode.x || 0, y: elkNode.y || 0 });
        if (elkNode.width && elkNode.height) {
          sizeMap.set(elkNode.id, { width: elkNode.width, height: elkNode.height });
        }
      }
      if (elkNode.children) {
        elkNode.children.forEach(collectPositions);
      }
    };

    collectPositions(layouted);

    const nextNodes = nodes.map((n) => {
      const pos = posMap.get(n.id) || { x: 0, y: 0 };
      const size = sizeMap.get(n.id);
      const isExpandedGroup = n.type === 'folderGroupNode' && n.data?.expanded && size;

      return {
        ...n,
        position: pos,
        ...(isExpandedGroup
          ? {
              style: {
                ...(n.style || {}),
                width: size.width,
                height: size.height,
              },
            }
          : {}),
      };
    });

    return { nodes: nextNodes, edges };
  } catch (err) {
    console.warn('ELK layout fallback triggered:', err);
    // Clean grid fallback so UI never crashes
    const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length)));
    const nextNodes = nodes.map((n, idx) => ({
      ...n,
      position: n.parentId
        ? { x: 24, y: 52 + (idx % 6) * 105 }
        : { x: (idx % cols) * 280, y: Math.floor(idx / cols) * 150 },
    }));
    return { nodes: nextNodes, edges };
  }
}

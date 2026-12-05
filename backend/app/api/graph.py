"""
Dependency Graph API Router.
Provides endpoints to generate, query, and export NetworkX architecture graphs.
Includes automatic PostgreSQL fallback when ephemeral workspace files are absent.
"""

import json
from pathlib import Path
from typing import Dict, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db import crud
from app.db.session import get_db
from app.graph.builder import DependencyGraphBuilder, GraphData, GraphEdge, GraphNode

router = APIRouter(prefix="/projects", tags=["Architecture Graph"])


def _build_graph_from_db(project_id: str, include_external: bool, db: Session) -> GraphData:
    """
    Reconstruct GraphData purely from PostgreSQL/SQLite tables (ProjectFile + GraphEdge)
    when the workspace directory on an ephemeral host (like Render Free) is not on disk.
    """
    files_list, _ = crud.get_project_files(db, project_id, limit=5000)
    stored_edges = crud.get_project_edges(db, project_id)

    in_deg: Dict[str, int] = {}
    out_deg: Dict[str, int] = {}
    edges_out: List[GraphEdge] = []
    external_ids: set[str] = set()

    for idx, e in enumerate(stored_edges):
        if e.is_external and not include_external:
            continue
        symbols: List[str] = []
        if e.imported_symbols:
            try:
                parsed = json.loads(e.imported_symbols)
                if isinstance(parsed, list):
                    symbols = [str(s) for s in parsed]
            except Exception:
                symbols = [e.imported_symbols]

        out_deg[e.source] = out_deg.get(e.source, 0) + 1
        in_deg[e.target] = in_deg.get(e.target, 0) + 1
        if e.is_external:
            external_ids.add(e.target)

        edges_out.append(
            GraphEdge(
                id=f"{e.source}->{e.target}#{idx}",
                source=e.source,
                target=e.target,
                edge_type=e.edge_type or "import",
                is_external=bool(e.is_external),
                imported_symbols=symbols,
                line_number=e.line_number,
            )
        )

    nodes_out: List[GraphNode] = []
    seen_ids: set[str] = set()

    for pf in files_list:
        seen_ids.add(pf.path)
        nodes_out.append(
            GraphNode(
                id=pf.path,
                label=Path(pf.path).name,
                path=pf.path,
                is_external=False,
                language=pf.language or "Text",
                in_degree=in_deg.get(pf.path, 0),
                out_degree=out_deg.get(pf.path, 0),
                line_count=pf.line_count or 0,
                file_size=pf.size_bytes or 0,
            )
        )

    if include_external:
        for ext_id in sorted(external_ids):
            if ext_id not in seen_ids:
                nodes_out.append(
                    GraphNode(
                        id=ext_id,
                        label=ext_id,
                        path=None,
                        is_external=True,
                        language="External",
                        in_degree=in_deg.get(ext_id, 0),
                        out_degree=out_deg.get(ext_id, 0),
                        line_count=0,
                        file_size=0,
                    )
                )

    internal_count = sum(1 for n in nodes_out if not n.is_external)
    external_count = sum(1 for n in nodes_out if n.is_external)

    return GraphData(
        project_id=project_id,
        total_nodes=len(nodes_out),
        total_edges=len(edges_out),
        internal_nodes_count=internal_count,
        external_nodes_count=external_count,
        nodes=nodes_out,
        edges=edges_out,
        metrics={"source": "database_fallback"},
    )


@router.get(
    "/{project_id}/graph",
    response_model=GraphData,
    summary="Get architecture dependency graph",
    description="Builds and exports a NetworkX directed graph of files (nodes) and resolved imports (edges) with in/out degree metrics.",
)
async def get_project_graph(
    project_id: str,
    include_external: bool = Query(True, description="Whether to include external libraries as nodes"),
    db: Session = Depends(get_db),
) -> GraphData:
    """Generate and return architecture dependency graph for the project."""
    project = crud.get_project(db, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project with ID '{project_id}' not found.",
        )

    project_root = Path(project.path)
    if not project_root.exists():
        # Fallback cleanly to PostgreSQL/SQLite stored files & edges on ephemeral hosts
        return _build_graph_from_db(project_id, include_external, db)

    builder = DependencyGraphBuilder(project_root=project_root, project_id=project_id)
    graph_data = builder.export_json(include_external=include_external)

    # Persist edges to DB if not yet saved so future restarts still have the full graph
    if graph_data.edges and not crud.get_project_edges(db, project_id):
        try:
            crud.save_graph_edges(
                db,
                project_id,
                [
                    {
                        "source": e.source,
                        "target": e.target,
                        "edge_type": e.edge_type,
                        "is_external": e.is_external,
                        "imported_symbols": e.imported_symbols,
                        "line_number": e.line_number,
                    }
                    for e in graph_data.edges
                ],
            )
        except Exception:
            pass

    return graph_data

"""
Automatic demo repository seeder for fresh deployments (e.g. Supabase + Render).
Seeds 5 diverse sample repositories when the projects table is empty, and restores
missing workspace folders on ephemeral disks (like Render Free tier) on restart.
"""

import logging
import shutil
import uuid
from pathlib import Path

from app.config import get_settings
from app.db import crud
from app.db.models import Project, ProjectFile
from app.db.session import SessionLocal
from app.ingestion.scanner import scan_repository

logger = logging.getLogger(__name__)

# Repo root is two levels up from backend/app/db/seed_demo.py -> backend -> repo root
REPO_ROOT = Path(__file__).resolve().parent.parent.parent.parent
SAMPLE_REPOS_DIR = REPO_ROOT / "sample_repos"

DEMO_PROJECTS = [
    {
        "name": "simple-calculator",
        "folder": "sample_calculator",
    },
    {
        "name": "auth-identity-service",
        "folder": "sample_auth_service",
    },
    {
        "name": "streaming-data-pipeline",
        "folder": "sample_data_pipeline",
    },
    {
        "name": "apex-ecommerce-api",
        "folder": "sample_ecommerce_api",
    },
    {
        "name": "legacy-billing-buggy",
        "folder": "sample_buggy_legacy",
    },
]


def ensure_demo_projects_seeded() -> None:
    """
    1. If database has 0 projects, seed all 5 diverse sample repositories and run analysis.
    2. If any of the 5 demo projects exist in DB but their workspace folder is missing
       (e.g. Render Free ephemeral disk reset), restore the source files from sample_repos/.
    """
    if not SAMPLE_REPOS_DIR.exists():
        logger.warning("sample_repos directory not found at %s; skipping demo seed.", SAMPLE_REPOS_DIR)
        return

    settings = get_settings()
    settings.WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)

    with SessionLocal() as db:
        total_existing = db.query(Project).count()

        if total_existing > 0:
            # Restore missing workspace directories for demo projects on ephemeral hosts
            for spec in DEMO_PROJECTS:
                proj = db.query(Project).filter_by(name=spec["name"]).first()
                if proj:
                    src = SAMPLE_REPOS_DIR / spec["folder"]
                    dest = Path(proj.path)
                    if src.exists() and not dest.exists():
                        dest.mkdir(parents=True, exist_ok=True)
                        shutil.copytree(src, dest, dirs_exist_ok=True)
                        logger.info("Restored missing workspace for demo project '%s' at %s", proj.name, dest)
            return

    # Fresh empty DB -> seed all 5 projects
    from app.agent.runner import execute_analysis_sync

    logger.info("Empty database detected. Seeding 5 demo repositories...")
    for spec in DEMO_PROJECTS:
        src = SAMPLE_REPOS_DIR / spec["folder"]
        if not src.exists():
            continue

        project_id = uuid.uuid4().hex[:12]
        target_dir = (settings.WORKSPACE_DIR / project_id).resolve()
        target_dir.mkdir(parents=True, exist_ok=True)
        shutil.copytree(src, target_dir, dirs_exist_ok=True)

        scan_summary = scan_repository(target_dir, project_id)

        with SessionLocal() as db:
            crud.create_project(
                db=db,
                project_id=project_id,
                name=spec["name"],
                path=str(target_dir),
                total_files=scan_summary.total_files,
                total_lines=scan_summary.total_lines,
                total_size_bytes=scan_summary.total_size_bytes,
            )
            files_payload = [
                {
                    "path": f.path,
                    "language": f.language,
                    "size_bytes": f.size_bytes,
                    "line_count": f.line_count,
                }
                for f in scan_summary.files
            ]
            db.query(ProjectFile).filter_by(project_id=project_id).delete()
            db.commit()
            crud.save_project_files(db=db, project_id=project_id, files_data=files_payload)

        try:
            execute_analysis_sync(project_id)
            logger.info("Seeded and analyzed demo project '%s' (%s)", spec["name"], project_id)
        except Exception as exc:
            logger.warning("Analysis warning while seeding '%s': %s", spec["name"], exc)

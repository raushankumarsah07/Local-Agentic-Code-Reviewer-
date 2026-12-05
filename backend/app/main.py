"""
FastAPI Main Application Entry Point.
Initializes routers, CORS middleware, and application lifecycle.
Heavy modules (chromadb, langgraph) are imported lazily after startup
to keep cold-start time fast.
"""

from contextlib import asynccontextmanager
from pathlib import Path
import sys

# Ensure backend root is in sys.path so 'app.*' imports resolve
_backend_dir = Path(__file__).resolve().parent.parent
if str(_backend_dir) not in sys.path:
    sys.path.insert(0, str(_backend_dir))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# ── Lightweight routers (no heavy deps) — imported eagerly ──────────────────
from app.api.health import router as health_router
from app.api.projects import router as projects_router
from app.api.findings import router as findings_router
from app.api.graph import router as graph_router
from app.config import get_settings
from app.db.session import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager.
    Runs initialization logic on startup and cleanup logic on shutdown.
    Heavy routers (LLM, chat, analysis) that depend on chromadb / langgraph
    are registered here so their imports don't block server cold-start.
    """
    settings = get_settings()
    # Ensure workspace directory exists
    settings.WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    # Initialize database tables
    init_db()
    print(f"[{settings.APP_NAME}] Initialized database and workspace at: {settings.WORKSPACE_DIR.resolve()}")
    print(f"[{settings.APP_NAME}] CORS origins: {settings.CORS_ORIGINS}")

    # ── Lazy-load heavy routers after DB is ready ────────────────────────────
    print(f"[{settings.APP_NAME}] Loading LLM / analysis / chat routers...")
    from app.api.llm import router as llm_router          # imports langgraph indirectly
    from app.api.analysis import router as analysis_router  # imports langgraph
    from app.api.chat import router as chat_router          # imports chromadb
    app.include_router(llm_router)
    app.include_router(analysis_router)
    app.include_router(chat_router)
    print(f"[{settings.APP_NAME}] All routers registered. Server is fully ready.")

    # Seed 5 demo projects in background so server binds port immediately (fast cold start)
    import threading

    def _background_seed():
        try:
            from app.db.seed_demo import ensure_demo_projects_seeded
            ensure_demo_projects_seeded()
        except Exception as exc:
            print(f"[{settings.APP_NAME}] Demo seed skipped/warning: {exc}")

    threading.Thread(target=_background_seed, daemon=True).start()

    yield
    print(f"[{settings.APP_NAME}] Shutting down.")


settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "An offline-first, agentic code analysis and architecture visualization engine. "
        "Deterministically inspects repositories, extracts AST entities, constructs dependency graphs, "
        "runs static checks, and provides grounded local LLM explanations."
    ),
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Configure Cross-Origin Resource Sharing (CORS) for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS if isinstance(settings.CORS_ORIGINS, list) else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register lightweight routers eagerly
# Heavy routers (llm, analysis, chat) are registered inside lifespan() above
app.include_router(health_router)
app.include_router(projects_router)
app.include_router(graph_router)
app.include_router(findings_router)



@app.get("/", tags=["General"])
async def root():
    """Root endpoint providing quick navigation links."""
    return JSONResponse(
        content={
            "app_name": settings.APP_NAME,
            "version": "0.1.0",
            "status": "running",
            "documentation": "/docs",
            "health_check": "/health",
            "upload_endpoint": "POST /projects/upload",
        }
    )

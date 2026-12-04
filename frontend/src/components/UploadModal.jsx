import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import JSZip from 'jszip';
import {
  UploadCloud,
  FileArchive,
  FolderOpen,
  GitBranch,
  GitFork,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../api/client';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '__pycache__',
  '.venv',
  'venv',
  'dist',
  'build',
  '.next',
  '.pytest_cache',
]);

function shouldIgnorePath(relPath) {
  const parts = relPath.split('/');
  return parts.some((part) => IGNORED_DIRS.has(part)) || relPath.endsWith('.DS_Store');
}

/**
 * Recursively read files from a dropped directory entry.
 */
async function readEntryFiles(entry, basePath = '') {
  if (entry.isFile) {
    return new Promise((resolve) => {
      entry.file(
        (file) => {
          const relPath = basePath ? `${basePath}/${file.name}` : file.name;
          resolve([{ file, relPath }]);
        },
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory) {
    if (IGNORED_DIRS.has(entry.name)) return [];
    const reader = entry.createReader();
    const entries = await new Promise((resolve) => {
      const all = [];
      const readBatch = () => {
        reader.readEntries((batch) => {
          if (!batch.length) resolve(all);
          else {
            all.push(...batch);
            readBatch();
          }
        }, () => resolve(all));
      };
      readBatch();
    });
    const nextBase = basePath ? `${basePath}/${entry.name}` : entry.name;
    const nested = await Promise.all(entries.map((e) => readEntryFiles(e, nextBase)));
    return nested.flat();
  }
  return [];
}

const PIPELINE_STEPS = [
  'Preparing source',
  'Transferring to server',
  'Scanning & AST parsing',
  'Saving to database',
];

const QUICK_GITHUB_EXAMPLES = [
  { label: 'pallets/click', url: 'https://github.com/pallets/click' },
  { label: 'fastapi/typer', url: 'https://github.com/fastapi/typer' },
  { label: 'psf/requests', url: 'https://github.com/psf/requests' },
];

export default function UploadModal({ onUploadSuccess, onCancel }) {
  // 'local' (ZIP or Folder) | 'github'
  const [mode, setMode] = useState('local');

  // Local ZIP / Folder state
  const [zipFile, setZipFile] = useState(null);
  const [folderSummary, setFolderSummary] = useState(null); // { name, fileCount, skippedCount }
  const [isDragging, setIsDragging] = useState(false);

  // GitHub Clone state
  const [githubUrl, setGithubUrl] = useState('');
  const [githubBranch, setGithubBranch] = useState('');

  // Progress & status
  const [submitting, setSubmitting] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [error, setError] = useState(null);

  const zipInputRef = useRef(null);
  const folderInputRef = useRef(null);

  const packFilesIntoZip = async (fileEntries, rootName) => {
    const zip = new JSZip();
    let included = 0;
    let skipped = 0;

    for (const { file, relPath } of fileEntries) {
      if (shouldIgnorePath(relPath)) {
        skipped += 1;
        continue;
      }
      zip.file(relPath, file);
      included += 1;
    }

    if (included === 0) {
      throw new Error('No source files found in the selected folder.');
    }

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    const safeName = (rootName || 'repository').replace(/[^a-zA-Z0-9._-]/g, '_');
    const packedFile = new File([blob], `${safeName}.zip`, { type: 'application/zip' });

    setZipFile(packedFile);
    setFolderSummary({ name: rootName || 'repository', fileCount: included, skippedCount: skipped });
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);
    setError(null);

    const items = e.dataTransfer?.items;
    if (items && items.length > 0) {
      const firstEntry = items[0].webkitGetAsEntry ? items[0].webkitGetAsEntry() : null;
      if (firstEntry && firstEntry.isDirectory) {
        try {
          const collected = await readEntryFiles(firstEntry);
          await packFilesIntoZip(collected, firstEntry.name);
        } catch (err) {
          setError(err.message || 'Failed to read dropped folder.');
        }
        return;
      }
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSetZip(e.dataTransfer.files[0]);
    }
  };

  const validateAndSetZip = (selectedFile) => {
    setError(null);
    setFolderSummary(null);
    if (!selectedFile.name.toLowerCase().endsWith('.zip')) {
      setError('Please select a valid .zip archive or use "Select Folder".');
      return;
    }
    setZipFile(selectedFile);
  };

  const handleZipChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetZip(e.target.files[0]);
    }
  };

  const handleFolderChange = async (e) => {
    setError(null);
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const firstRel = files[0].webkitRelativePath || files[0].name;
    const rootName = firstRel.includes('/') ? firstRel.split('/')[0] : 'folder_project';

    const entries = files.map((file) => ({
      file,
      relPath: file.webkitRelativePath || file.name,
    }));

    try {
      await packFilesIntoZip(entries, rootName);
    } catch (err) {
      setError(err.message || 'Failed to package folder.');
    }
  };

  const handleStart = async () => {
    setError(null);
    setSubmitting(true);
    setActiveStep(0);

    const timer1 = setTimeout(() => setActiveStep(1), 350);
    const timer2 = setTimeout(() => setActiveStep(2), 1100);
    const timer3 = setTimeout(() => setActiveStep(3), 2200);

    try {
      let result;
      if (mode === 'local') {
        if (!zipFile) return;
        result = await api.uploadProject(zipFile);
      } else {
        if (!githubUrl.trim()) {
          throw new Error('Please enter a public GitHub repository URL.');
        }
        result = await api.cloneGitHubProject(githubUrl.trim(), githubBranch.trim() || null);
      }
      onUploadSuccess(result);
    } catch (err) {
      setError(err.message || 'Import failed. Check your connection and try again.');
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      setSubmitting(false);
    }
  };

  const canSubmit =
    !submitting && (mode === 'local' ? Boolean(zipFile) : Boolean(githubUrl.trim()));

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8 sm:py-10">
      <div className="max-w-3xl mx-auto">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-5 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Projects</span>
        </button>

        <div className="rounded-3xl bg-[var(--bg-surface-1)] border border-[var(--border-default)] p-6 sm:p-8 shadow-2xl space-y-6">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] font-semibold text-[var(--accent-hover)] mb-1">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Multi-Source Repository Ingestion</span>
            </div>
            <h2 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              Import Code Repository
            </h2>
            <p className="text-sm text-[var(--text-muted)] max-w-lg mx-auto">
              Upload a local ZIP archive, select a project folder directly, or clone any public GitHub repository.
            </p>
          </div>

          {/* Interactive 2-Mode Switcher */}
          <div className="grid grid-cols-2 gap-3 p-1.5 rounded-2xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMode('local');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                mode === 'local'
                  ? 'bg-[var(--accent-primary)] text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)]/50'
              }`}
            >
              <UploadCloud className="h-4 w-4" />
              <span>ZIP / Folder Upload</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('github');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                mode === 'github'
                  ? 'bg-[var(--accent-primary)] text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)]/50'
              }`}
            >
              <GitFork className="h-4 w-4" />
              <span>Clone GitHub URL</span>
            </button>
          </div>

          {/* Mode Body */}
          <AnimatePresence mode="wait">
            {mode === 'local' ? (
              <motion.div
                key="local-mode"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-200 ${
                    isDragging
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] scale-[1.01]'
                      : 'border-[var(--border-default)] bg-[var(--bg-canvas)]/60 hover:border-[var(--accent-border)]'
                  }`}
                >
                  <input
                    type="file"
                    ref={zipInputRef}
                    onChange={handleZipChange}
                    accept=".zip"
                    className="hidden"
                  />
                  <input
                    type="file"
                    ref={folderInputRef}
                    onChange={handleFolderChange}
                    webkitdirectory=""
                    directory=""
                    multiple
                    className="hidden"
                  />

                  <div className="h-14 w-14 mx-auto rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-hover)] flex items-center justify-center mb-4">
                    <UploadCloud className="h-7 w-7" />
                  </div>

                  <p className="text-base font-semibold text-[var(--text-primary)]">
                    Drag & drop a <span className="text-[var(--accent-hover)]">.zip</span> or{' '}
                    <span className="text-[var(--accent-hover)]">project folder</span> here
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1 max-w-md mx-auto">
                    Automatically skips <code className="font-mono">node_modules</code>,{' '}
                    <code className="font-mono">.git</code>, <code className="font-mono">.venv</code>, and build caches.
                  </p>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => zipInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
                    >
                      <FileArchive className="h-4 w-4 text-[var(--accent-hover)]" />
                      <span>Browse ZIP File</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => folderInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
                    >
                      <FolderOpen className="h-4 w-4 text-emerald-400" />
                      <span>Select Project Folder</span>
                    </button>
                  </div>
                </div>

                {/* Selected ZIP / Folder Card */}
                {zipFile && (
                  <div className="p-4 rounded-2xl bg-[var(--bg-surface-2)] border border-[var(--border-default)] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-hover)] flex items-center justify-center shrink-0">
                        {folderSummary ? (
                          <FolderOpen className="h-5 w-5" />
                        ) : (
                          <FileArchive className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {folderSummary ? `${folderSummary.name}/` : zipFile.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {(zipFile.size / (1024 * 1024)).toFixed(2)} MB
                          {folderSummary &&
                            ` • ${folderSummary.fileCount} files packed (${folderSummary.skippedCount} ignored)`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      <button
                        type="button"
                        onClick={() => {
                          setZipFile(null);
                          setFolderSummary(null);
                        }}
                        aria-label="Remove selected file"
                        className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="github-mode"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                <div className="p-5 rounded-2xl bg-[var(--bg-canvas)]/60 border border-[var(--border-default)] space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Public GitHub Repository URL
                    </label>
                    <div className="relative">
                      <GitFork className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        placeholder="https://github.com/owner/repository"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg-surface-1)] border border-[var(--border-default)] text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Branch <span className="text-[var(--text-muted)] font-normal">(optional — defaults to repo default branch)</span>
                    </label>
                    <div className="relative">
                      <GitBranch className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={githubBranch}
                        onChange={(e) => setGithubBranch(e.target.value)}
                        placeholder="main"
                        className="w-full pl-10 pr-4 py-2 rounded-xl bg-[var(--bg-surface-1)] border border-[var(--border-default)] text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>
                  </div>

                  {/* Quick Demo Repo Chips */}
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-[var(--text-muted)]">Quick test:</span>
                    {QUICK_GITHUB_EXAMPLES.map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => setGithubUrl(ex.url)}
                        className="px-2.5 py-1 rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--accent-soft)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--accent-hover)] transition-colors"
                      >
                        {ex.label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Live Pipeline Stepper (visible while submitting) */}
          {submitting && (
            <div className="p-4 rounded-2xl bg-[var(--bg-surface-2)] border border-[var(--accent-border)] space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                <span>{mode === 'github' ? 'Cloning & Scanning Repository...' : 'Uploading & Scanning Repository...'}</span>
                <span className="font-mono text-[var(--accent-hover)]">
                  Step {activeStep + 1} / {PIPELINE_STEPS.length}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PIPELINE_STEPS.map((label, idx) => {
                  const done = idx < activeStep;
                  const current = idx === activeStep;
                  return (
                    <div
                      key={label}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-medium flex items-center gap-1.5 ${
                        done
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : current
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-hover)]'
                          : 'bg-[var(--bg-surface-1)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {current ? (
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                      ) : done ? (
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-current opacity-40 shrink-0" />
                      )}
                      <span className="truncate">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="p-4 rounded-2xl bg-[var(--status-danger-bg)] border border-[var(--sev-critical-border)] flex items-start gap-3 text-sm">
              <AlertTriangle className="h-5 w-5 text-[var(--sev-critical)] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[var(--sev-critical)]">Import Failed</p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleStart}
              disabled={!canSubmit}
              className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold shadow-lg transition-all ${
                !canSubmit
                  ? 'bg-[var(--bg-surface-3)] text-[var(--text-muted)] cursor-not-allowed'
                  : 'bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white active:scale-95'
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'github' ? 'Cloning & Scanning...' : 'Uploading & Scanning...'}</span>
                </>
              ) : (
                <span>{mode === 'github' ? 'Clone & Analyze' : 'Upload & Analyze'}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

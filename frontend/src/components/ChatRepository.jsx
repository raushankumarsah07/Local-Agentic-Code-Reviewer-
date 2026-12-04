import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  Trash2,
  FileCode,
  ChevronDown,
  ChevronUp,
  Sparkles,
  AlertTriangle,
  Network,
  Copy,
  Check,
  Bot,
  User,
  Code2,
  ShieldAlert,
  Layers,
  Terminal,
} from 'lucide-react';
import { api } from '../api/client';

const QUICK_PROMPTS = [
  { label: 'Summarize architecture', icon: Layers },
  { label: 'What bugs or security issues exist?', icon: ShieldAlert },
  { label: 'List key files and languages', icon: FileCode },
  { label: 'Explain main functions & classes', icon: Code2 },
];

/**
 * Code block card with language badge and 1-click Copy button.
 */
function CodeSnippetBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-[var(--border-default)] bg-[var(--bg-canvas)] shadow-sm">
      <div className="px-3 py-1.5 bg-[var(--bg-surface-2)] border-b border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
        <span className="font-mono font-semibold text-[var(--accent-hover)] flex items-center gap-1.5">
          <Terminal className="h-3 w-3" />
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-surface-3)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 text-xs font-mono text-[var(--text-secondary)] overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Render inline markdown (**bold**, `code`, and clickable [file:start-end] citations).
 */
function renderInlineTokens(text, onOpenSourceViewer) {
  const pattern = /(\[[^\]\s]+:\d+(?:-\d+)?\]|\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    const citMatch = part.match(/^\[([^\]\s]+):(\d+)(?:-(\d+))?\]$/);
    if (citMatch) {
      const filePath = citMatch[1];
      const start = parseInt(citMatch[2], 10);
      const end = citMatch[3] ? parseInt(citMatch[3], 10) : start;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onOpenSourceViewer && onOpenSourceViewer(filePath, { start, end })}
          className="inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded-md bg-[var(--accent-soft)] hover:bg-[var(--accent-primary)] text-[var(--accent-hover)] hover:text-white border border-[var(--accent-border)] font-mono text-[11px] font-medium transition-colors"
          title={`Open ${filePath} lines ${start}-${end}`}
        >
          <FileCode className="h-3 w-3" />
          <span>{filePath}:{start}{end !== start ? `-${end}` : ''}</span>
        </button>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] font-mono text-[11px] text-[var(--accent-hover)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/**
 * Render assistant markdown message with fenced code blocks, headings, and lists.
 */
function FormattedAnswer({ content, onOpenSourceViewer }) {
  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : 'code';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return <CodeSnippetBlock key={bIdx} language={lang} code={code.trimEnd()} />;
        }

        const lines = block.split('\n').filter((l) => l.trim() !== '');
        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              if (line.startsWith('### ')) {
                return (
                  <div
                    key={lIdx}
                    className="flex items-center gap-2 pt-2 pb-1 border-b border-[var(--border-subtle)]"
                  >
                    <span className="h-4 w-1 rounded-full bg-[var(--accent-primary)] shrink-0" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                      {renderInlineTokens(line.slice(4), onOpenSourceViewer)}
                    </h4>
                  </div>
                );
              }
              if (line.startsWith('- ')) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-hover)] mt-2 shrink-0" />
                    <div className="flex-1">
                      {renderInlineTokens(line.slice(2), onOpenSourceViewer)}
                    </div>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInlineTokens(line, onOpenSourceViewer)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function ChatRepository({ projectId, onOpenSourceViewer }) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hi! I am your **Repository AI Assistant**. Ask me anything about this codebase — its architecture, files, security findings, functions, or specific code snippets — and I will answer with clickable `[file:line]` citations.',
      citations: [],
      retrievedChunks: [],
      graphSummary: '',
      hasSufficientContext: true,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [enableGraphExpansion, setEnableGraphExpansion] = useState(true);
  const [expandedContexts, setExpandedContexts] = useState({});

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const toggleContextDrawer = (msgId) => {
    setExpandedContexts((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }));
  };

  const handleSendMessage = async (textToSend = null) => {
    const query = (textToSend || inputMessage).trim();
    if (!query || loading) return;

    setError(null);
    setInputMessage('');

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    setLoading(true);

    try {
      const chatHistoryPayload = updatedHistory
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const res = await api.chatWithRepository(projectId, {
        message: query,
        history: chatHistoryPayload,
        topK: 5,
        enableGraphExpansion,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          citations: res.citations || [],
          retrievedChunks: res.retrieved_chunks || [],
          graphSummary: res.graph_context_summary || '',
          hasSufficientContext: res.has_sufficient_context,
          latencyMs: res.latency_ms,
          tokensUsed: res.tokens_used,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setError(err.message || 'Failed to get answer from repository assistant.');
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content: 'Conversation cleared. Ask anything about this repository!',
        citations: [],
        retrievedChunks: [],
        hasSufficientContext: true,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setError(null);
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      {/* Header Bar */}
      <div className="px-5 py-3.5 bg-[var(--bg-surface-1)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center shadow-md">
            <Bot className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Repository AI Assistant
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                RAG + AST + Graph
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Ask about architecture, files, security issues, or code snippets
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEnableGraphExpansion((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
              enableGraphExpansion
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-hover)]'
                : 'bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
            title="Expand retrieval using dependency call-graph neighbors"
          >
            <Network className="h-3.5 w-3.5" />
            <span>Graph Expansion</span>
          </button>

          <button
            type="button"
            onClick={handleClearChat}
            aria-label="Clear chat history"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isExpanded = Boolean(expandedContexts[msg.id]);

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-hover)] flex items-center justify-center shrink-0 mt-1">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3.5 shadow-sm ${
                    isUser
                      ? 'bg-[var(--accent-primary)] text-white rounded-tr-sm'
                      : 'bg-[var(--bg-surface-1)] border border-[var(--border-default)] rounded-tl-sm'
                  }`}
                >
                  {/* Meta Header */}
                  <div
                    className={`flex items-center gap-2 text-[10px] mb-1.5 ${
                      isUser ? 'text-indigo-100/80 justify-end' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="font-semibold">
                      {isUser ? 'You' : 'Repository Agent'}
                    </span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                    {!isUser && msg.latencyMs !== undefined && (
                      <>
                        <span>•</span>
                        <span className="font-mono">{msg.latencyMs}ms</span>
                      </>
                    )}
                  </div>

                  {/* Content */}
                  {isUser ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <FormattedAnswer
                      content={msg.content}
                      onOpenSourceViewer={onOpenSourceViewer}
                    />
                  )}

                  {/* Retrieved Chunks Evidence Toggle */}
                  {!isUser && msg.retrievedChunks?.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)]">
                      <button
                        type="button"
                        onClick={() => toggleContextDrawer(msg.id)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-hover)] transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        <span>Inspect Retrieved Evidence ({msg.retrievedChunks.length} chunks)</span>
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 space-y-2">
                          {msg.retrievedChunks.map((chunk, idx) => (
                            <div
                              key={chunk.chunk_id || idx}
                              className="p-2.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs"
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenSourceViewer &&
                                    onOpenSourceViewer(chunk.file_path, {
                                      start: chunk.start_line,
                                      end: chunk.end_line,
                                    })
                                  }
                                  className="font-mono text-[11px] text-[var(--accent-hover)] hover:underline truncate"
                                >
                                  {chunk.file_path}:{chunk.start_line}-{chunk.end_line}
                                </button>
                                <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                                  {chunk.entity_type}
                                </span>
                              </div>
                              <pre className="text-[11px] font-mono text-[var(--text-muted)] overflow-x-auto max-h-28">
                                {chunk.content}
                              </pre>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="h-8 w-8 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-default)] text-[var(--text-secondary)] flex items-center justify-center shrink-0 mt-1">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Streaming-style Typing Indicator */}
        {loading && (
          <div className="flex items-start gap-3">
            <div className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-hover)] flex items-center justify-center shrink-0">
              <Bot className="h-4 w-4" />
            </div>
            <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-[var(--bg-surface-1)] border border-[var(--border-default)] flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-hover)] animate-bounce" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-hover)] animate-bounce [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-hover)] animate-bounce [animation-delay:300ms]" />
              </span>
              <span>Analyzing codebase & graph context...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="max-w-2xl mx-auto p-3 rounded-xl bg-[var(--status-danger-bg)] border border-[var(--sev-critical-border)] flex items-center gap-2.5 text-xs text-[var(--sev-critical)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Quick Chips & Input Composer */}
      <div className="px-4 sm:px-6 py-3.5 bg-[var(--bg-surface-1)] border-t border-[var(--border-subtle)] space-y-2.5 shrink-0">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] shrink-0">
            <Sparkles className="h-3 w-3 text-[var(--accent-hover)]" />
            Try asking:
          </span>
          {QUICK_PROMPTS.map((q) => {
            const Icon = q.icon;
            return (
              <button
                key={q.label}
                type="button"
                disabled={loading}
                onClick={() => handleSendMessage(q.label)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--accent-soft)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-hover)] whitespace-nowrap transition-colors disabled:opacity-50"
              >
                <Icon className="h-3 w-3" />
                <span>{q.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything about this repository (architecture, bugs, functions, code)..."
            aria-label="Chat message input"
            className="flex-1 resize-none px-4 py-2.5 rounded-2xl bg-[var(--bg-surface-2)] border border-[var(--border-default)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-all"
          />
          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={!inputMessage.trim() || loading}
            aria-label="Send message"
            className="h-10 px-4 rounded-2xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold inline-flex items-center gap-1.5 shadow-md transition-all disabled:opacity-45 disabled:cursor-not-allowed active:scale-95"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </div>
    </div>
  );
}

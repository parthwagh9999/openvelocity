import React, { useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { useAppStore } from '@renderer/store/useAppStore';

export const AIDrawer: React.FC = () => {
  const {
    activeWorkspaceId,
    aiDrawerOpen,
    aiProviders,
    selectedObjectIds,
    setAIDrawerOpen,
    setSidebarSection,
    createCanvasNote
  } = useAppStore();

  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; citations?: Array<{ title: string; url: string }> }>
  >([]);

  if (!aiDrawerOpen) return null;

  const sendPrompt = async (textOverride?: string) => {
    const q = (textOverride ?? prompt).trim();
    if (!q || loading) return;
    setPrompt('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await window.openvelocity.askAI({
        workspaceId: activeWorkspaceId,
        objectIds: selectedObjectIds,
        prompt: q,
        includePageContent: true
      });
      setMessages((m) => [...m, { role: 'assistant', text: res.reply, citations: res.citations }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: err instanceof Error ? err.message : String(err) }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed top-12 right-0 bottom-0 z-50 flex w-96 max-w-full flex-col border-l shadow-2xl"
      style={{
        backgroundColor: 'var(--ov-surface-elevated)',
        borderColor: 'var(--ov-border-primary)',
        color: 'var(--ov-text-primary)'
      }}
    >
      <div className="flex h-11 items-center justify-between border-b px-4" style={{ borderColor: 'var(--ov-border-primary)' }}>
        <div className="flex items-center gap-2 text-xs font-bold">
          <Sparkles size={15} style={{ color: 'var(--ov-accent-primary)' }} />
          <span>OPENVELOCITY AI Assistant</span>
        </div>
        <button type="button" onClick={() => setAIDrawerOpen(false)} className="rounded p-1 hover:bg-white/10">
          <X size={15} />
        </button>
      </div>

      {aiProviders.length === 0 && (
        <div className="m-3 rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--ov-warning)', backgroundColor: 'var(--ov-surface-primary)' }}>
          No AI provider configured yet. OPENVELOCITY works locally without AI, or you can connect Ollama, OpenAI, Anthropic, or Gemini in{' '}
          <button
            type="button"
            onClick={() => {
              setAIDrawerOpen(false);
              setSidebarSection('settings');
            }}
            className="underline"
            style={{ color: 'var(--ov-accent-primary)' }}
          >
            Settings
          </button>.
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-b px-3 py-2" style={{ borderColor: 'var(--ov-border-primary)' }}>
        {[
          'Summarize selected pages',
          'Extract key facts & dates',
          'Compare specifications',
          'Synthesize workspace report'
        ].map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => void sendPrompt(qp)}
            className="rounded-full border px-2.5 py-1 text-[11px] hover:bg-white/10"
            style={{ borderColor: 'var(--ov-border-primary)' }}
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Chat Log */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className="rounded-xl border p-3"
            style={{
              backgroundColor:
                msg.role === 'user' ? 'var(--ov-accent-secondary)' : 'var(--ov-surface-primary)',
              borderColor: 'var(--ov-border-primary)'
            }}
          >
            <div className="mb-1 text-[10px] font-bold uppercase" style={{ color: 'var(--ov-text-muted)' }}>
              {msg.role === 'user' ? 'You' : 'Assistant'}
            </div>
            <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
            {msg.citations && msg.citations.length > 0 && (
              <div className="mt-2 border-t pt-2 text-[11px]" style={{ borderColor: 'var(--ov-border-primary)', color: 'var(--ov-text-muted)' }}>
                Sources: {msg.citations.map((c) => c.title).join(' · ')}
              </div>
            )}
            {msg.role === 'assistant' && (
              <button
                type="button"
                onClick={async () => {
                  const note = await createCanvasNote('summary');
                  await window.openvelocity.updateObject({
                    id: note.id,
                    title: 'AI Summary',
                    data: { content: msg.text }
                  });
                }}
                className="mt-2 text-[11px] font-semibold"
                style={{ color: 'var(--ov-accent-primary)' }}
              >
                + Pin to Canvas
              </button>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
            Analyzing workspace context...
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt();
        }}
        className="flex gap-2 border-t p-3"
        style={{ borderColor: 'var(--ov-border-primary)' }}
      >
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            selectedObjectIds.length
              ? `Ask about ${selectedObjectIds.length} selected card(s)...`
              : 'Ask about this workspace...'
          }
          className="flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
          style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg px-3 py-2"
          style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
};

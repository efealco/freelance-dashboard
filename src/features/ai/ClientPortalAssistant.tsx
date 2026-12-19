'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import { runAi } from '@/ai/service';
import { isAbortError } from '@/ai/errors';
import { useAiState } from '@/ai/store';
import type { ToolTrace } from '@/ai/types';
import { errorMessage } from '@/features/dashboard/format';
import type { Invoice, Project } from '@/features/dashboard/types';

const SUGGESTIONS = [
  'Which invoices are unpaid?',
  'What is the status of my projects?',
  'Show invoice i3',
];

type ChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  toolCalls?: ToolTrace[];
  error?: boolean;
};

type Props = {
  clientName: string;
  projects: Project[];
  invoices: Invoice[];
};

/**
 * Client-facing chat over the client's own data. The assistant can only run
 * the read-only tools in src/ai/portal.ts, and those tools decide what data is
 * visible. The chat itself never gets authority to change anything.
 */
export default function ClientPortalAssistant({ clientName, projects, invoices }: Props) {
  const { mode } = useAiState();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || busy) return;

    const history = messages.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    const userId = nextId.current++;
    const assistantId = nextId.current++;
    setMessages((current) => [
      ...current,
      { id: userId, role: 'user', text: trimmed },
      { id: assistantId, role: 'assistant', text: '' },
    ]);
    setInput('');
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await runAi('portal', (provider) =>
        provider.answerPortal(
          {
            messages: [...history, { role: 'user', text: trimmed }],
            scope: { role: 'client', clientName },
            data: { projects, invoices },
          },
          {
            signal: controller.signal,
            onText: (delta) =>
              setMessages((current) =>
                current.map((m) => (m.id === assistantId ? { ...m, text: m.text + delta } : m)),
              ),
          },
        ),
      );
      setMessages((current) =>
        current.map((m) =>
          m.id === assistantId ? { ...m, text: result.value.text, toolCalls: result.value.toolCalls } : m,
        ),
      );
    } catch (err) {
      if (isAbortError(err)) {
        setMessages((current) => current.filter((m) => m.id !== assistantId));
      } else {
        const message = errorMessage(err);
        setMessages((current) =>
          current.map((m) => (m.id === assistantId ? { ...m, text: message, error: true } : m)),
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void ask(input);
  };

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }} component="section" aria-labelledby="portal-assistant-title">
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography variant="h6" component="h2" id="portal-assistant-title">
          Portal assistant
        </Typography>
        <Chip size="small" label={mode === 'demo' ? 'Demo mode' : 'Live mode'} variant="outlined" />
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ask about your projects and invoices. It is read-only: it cannot change data or make payments, and it only sees
        your own records.
      </Typography>

      <Box
        role="log"
        aria-live="polite"
        aria-label="Assistant conversation"
        sx={{ minHeight: 120, maxHeight: 360, overflowY: 'auto', mb: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
      >
        {messages.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            Try one of the suggestions below.
          </Typography>
        )}
        {messages.map((message) => (
          <Box
            key={message.id}
            sx={{
              alignSelf: message.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
              px: 1.5,
              py: 1,
              borderRadius: 2,
              bgcolor: message.role === 'user' ? 'primary.main' : 'action.hover',
              color: message.role === 'user' ? 'primary.contrastText' : 'text.primary',
            }}
          >
            <Typography variant="caption" component="p" sx={{ opacity: 0.8 }}>
              {message.role === 'user' ? 'You' : 'Assistant'}
            </Typography>
            <Typography variant="body2" component="p" sx={{ whiteSpace: 'pre-wrap', color: message.error ? 'error.main' : undefined }}>
              {message.text || (busy ? '...' : '')}
            </Typography>
            {message.toolCalls && message.toolCalls.length > 0 && (
              <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, flexWrap: 'wrap' }}>
                {message.toolCalls.map((call, index) => (
                  <Chip
                    key={`${call.name}-${index}`}
                    size="small"
                    variant="outlined"
                    color={call.ok ? 'default' : 'error'}
                    label={`${call.name}: ${call.summary}`}
                  />
                ))}
              </Stack>
            )}
          </Box>
        ))}
      </Box>

      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}>
        {SUGGESTIONS.map((suggestion) => (
          <Button key={suggestion} size="small" variant="outlined" onClick={() => void ask(suggestion)} disabled={busy}>
            {suggestion}
          </Button>
        ))}
      </Stack>

      <Stack component="form" onSubmit={handleSubmit} direction="row" spacing={1} noValidate>
        <TextField
          label="Ask about your projects or invoices"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          fullWidth
          size="small"
          slotProps={{ htmlInput: { maxLength: 500 } }}
          disabled={busy}
        />
        <Button type="submit" variant="contained" disabled={busy || !input.trim()}>
          Send
        </Button>
      </Stack>
      {mode === 'live' && !busy && messages.length === 0 && (
        <Alert severity="info" sx={{ mt: 2 }}>
          Live mode sends your question and the matching tool results to Anthropic using the key in Settings.
        </Alert>
      )}
    </Paper>
  );
}

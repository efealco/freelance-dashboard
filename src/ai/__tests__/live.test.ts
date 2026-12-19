/**
 * @jest-environment node
 */
// Live provider tests. The SDK client is replaced by a fake, so no request leaves the test.
import type { PortalRequest } from '@/ai/types';
import { DEMO_DATA } from '@/test-utils/aiFixtures';

const mockStream = jest.fn();

jest.mock('@anthropic-ai/sdk', () => {
  const actual = jest.requireActual('@anthropic-ai/sdk');
  class FakeAnthropic {
    static APIError = actual.default.APIError;
    static APIUserAbortError = actual.default.APIUserAbortError;
    static APIConnectionError = actual.default.APIConnectionError;
    static AuthenticationError = actual.default.AuthenticationError;
    static PermissionDeniedError = actual.default.PermissionDeniedError;
    static RateLimitError = actual.default.RateLimitError;
    messages = { stream: (...args: unknown[]) => mockStream(...args) };
    constructor(readonly options: unknown) {
      mockCtor(options);
    }
  }
  return { __esModule: true, default: FakeAnthropic };
});

const mockCtor = jest.fn();

import Anthropic from '@anthropic-ai/sdk';
import { createLiveProvider } from '@/ai/providers/live';
import { CLAUDE_MODEL } from '@/ai/config';

/** The tool_result blocks the provider sent back to the model in a given round. */
function toolResultsSentIn(callIndex: number): { type: string; tool_use_id: string; is_error: boolean; content: string }[] {
  const messages = mockStream.mock.calls[callIndex][0].messages as { role: string; content: unknown }[];
  const reply = messages.find(
    (m) => m.role === 'user' && Array.isArray(m.content) && (m.content[0] as { type?: string })?.type === 'tool_result',
  );
  return reply?.content as never;
}

/** Minimal stand-in for the SDK's MessageStream: emits text deltas, then resolves the final message. */
function streamOf(message: unknown, deltas: string[] = []) {
  let onText: ((text: string) => void) | undefined;
  return {
    on(event: string, handler: (text: string) => void) {
      if (event === 'text') onText = handler;
      return this;
    },
    async finalMessage() {
      deltas.forEach((d) => onText?.(d));
      return message;
    },
  };
}

const usage = { input_tokens: 1200, output_tokens: 800, cache_creation_input_tokens: null, cache_read_input_tokens: null };

const proposal = {
  summary: 'A site.',
  scope: ['Pages'],
  milestones: [{ title: 'Design', days: 5, price: 1500 }],
  totalPrice: 1500,
  assumptions: [],
  risks: [],
};

beforeEach(() => {
  mockStream.mockReset();
  mockCtor.mockReset();
});

describe('createLiveProvider: proposals', () => {
  test('sends only supported parameters and returns the parsed proposal and usage', async () => {
    mockStream.mockReturnValueOnce(
      streamOf({ model: CLAUDE_MODEL, stop_reason: 'end_turn', usage, parsed_output: proposal, content: [] }, ['{"summary"']),
    );
    const onText = jest.fn();
    const provider = createLiveProvider('sk-ant-test');

    const result = await provider.generateProposal({ brief: 'A brochure site for a cafe.', clientName: 'Cafe' }, { onText });

    expect(mockCtor).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'sk-ant-test', dangerouslyAllowBrowser: true }));
    const params = mockStream.mock.calls[0][0];
    expect(params).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'high' } });
    expect(params.output_config.format).toBeDefined();
    // Parameters that Claude Opus 5.5 rejects must never be sent.
    for (const forbidden of ['temperature', 'top_p', 'top_k', 'budget_tokens']) {
      expect(JSON.stringify(params)).not.toContain(forbidden);
    }
    expect(params.thinking).toBeUndefined();
    expect(params.tool_choice).toBeUndefined();

    expect(result.value).toEqual(proposal);
    expect(result.usage).toEqual({ inputTokens: 1200, outputTokens: 800, simulated: false });
    expect(onText).toHaveBeenCalledWith('{"summary"');
  });

  test('a refusal stop reason becomes a refusal error', async () => {
    mockStream.mockReturnValueOnce(streamOf({ model: CLAUDE_MODEL, stop_reason: 'refusal', usage, parsed_output: null }));
    await expect(createLiveProvider('k').generateProposal({ brief: 'x'.repeat(30), clientName: 'C' })).rejects.toMatchObject({
      kind: 'refusal',
    });
  });

  test('a max_tokens stop reason becomes a truncated error', async () => {
    mockStream.mockReturnValueOnce(streamOf({ model: CLAUDE_MODEL, stop_reason: 'max_tokens', usage, parsed_output: null }));
    await expect(createLiveProvider('k').generateProposal({ brief: 'x'.repeat(30), clientName: 'C' })).rejects.toMatchObject({
      kind: 'truncated',
    });
  });

  test('a reply that does not match the schema becomes an invalid_output error', async () => {
    mockStream.mockReturnValueOnce(
      streamOf({ model: CLAUDE_MODEL, stop_reason: 'end_turn', usage, parsed_output: { summary: 1 } }),
    );
    await expect(createLiveProvider('k').generateProposal({ brief: 'x'.repeat(30), clientName: 'C' })).rejects.toMatchObject({
      kind: 'invalid_output',
    });
  });
});

describe('createLiveProvider: errors', () => {
  test('an invalid key is reported as an auth error with a friendly message', async () => {
    const error = new Anthropic.AuthenticationError(401, undefined, 'invalid x-api-key', undefined as never);
    mockStream.mockImplementationOnce(() => {
      throw error;
    });
    await expect(createLiveProvider('bad').draftReminder({
      freelancerName: 'A',
      clientName: 'B',
      projectName: 'P',
      invoiceId: 'i2',
      amount: 1,
      issuedOn: '2026-12-01',
      daysOverdue: 3,
      tone: 'friendly',
    })).rejects.toMatchObject({ kind: 'auth', message: expect.stringContaining('Check it in Settings') });
  });

  test('rate limits are reported as rate_limit', async () => {
    const error = new Anthropic.RateLimitError(429, undefined, 'slow down', undefined as never);
    mockStream.mockImplementationOnce(() => {
      throw error;
    });
    await expect(createLiveProvider('k').generateProposal({ brief: 'x'.repeat(30), clientName: 'C' })).rejects.toMatchObject({
      kind: 'rate_limit',
    });
  });
});

describe('createLiveProvider: portal tool loop', () => {
  const request: PortalRequest = {
    messages: [{ role: 'user', text: 'Which invoices are unpaid?' }],
    scope: { role: 'client', clientName: 'Northwind Studio' },
    data: DEMO_DATA,
  };

  test('runs the requested read-only tool with scoped data and feeds the result back', async () => {
    mockStream
      .mockReturnValueOnce(
        streamOf({
          model: CLAUDE_MODEL,
          stop_reason: 'tool_use',
          usage,
          content: [
            { type: 'thinking', thinking: '', signature: 'sig' },
            { type: 'tool_use', id: 'toolu_1', name: 'get_invoices', input: { status: 'unpaid' } },
          ],
        }),
      )
      .mockReturnValueOnce(
        streamOf(
          {
            model: CLAUDE_MODEL,
            stop_reason: 'end_turn',
            usage: { ...usage, input_tokens: 300, output_tokens: 40 },
            content: [{ type: 'text', text: 'You have two unpaid invoices.' }],
          },
          ['You have two', ' unpaid invoices.'],
        ),
      );

    const result = await createLiveProvider('k').answerPortal(request);

    // The tool_result sent back holds only this client's unpaid invoices.
    const toolResults = toolResultsSentIn(1);
    expect(toolResults[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'toolu_1', is_error: false });
    const payload = JSON.parse(toolResults[0].content);
    expect(payload.invoices.map((i: { id: string }) => i.id)).toEqual(['i2', 'i3']);

    // Tools are declared as strict and without forced tool choice.
    const declared = mockStream.mock.calls[0][0].tools;
    expect(declared.map((t: { name: string }) => t.name)).toEqual(['get_projects', 'get_invoices', 'get_invoice']);
    expect(declared.every((t: { strict: boolean }) => t.strict === true)).toBe(true);
    expect(mockStream.mock.calls[0][0].tool_choice).toBeUndefined();

    expect(result.value.text).toBe('You have two unpaid invoices.');
    expect(result.value.toolCalls).toEqual([
      { name: 'get_invoices', input: { status: 'unpaid' }, ok: true, summary: '2 invoice(s)' },
    ]);
    // Usage is summed over both rounds.
    expect(result.usage).toEqual({ inputTokens: 1500, outputTokens: 840, simulated: false });
  });

  test('a model request for another client invoice returns an error result, not data', async () => {
    mockStream
      .mockReturnValueOnce(
        streamOf({
          model: CLAUDE_MODEL,
          stop_reason: 'tool_use',
          usage,
          content: [{ type: 'tool_use', id: 'toolu_2', name: 'get_invoice', input: { invoiceId: 'i4' } }],
        }),
      )
      .mockReturnValueOnce(
        streamOf({ model: CLAUDE_MODEL, stop_reason: 'end_turn', usage, content: [{ type: 'text', text: 'Not found.' }] }),
      );

    const result = await createLiveProvider('k').answerPortal({ ...request, messages: [{ role: 'user', text: 'show i4' }] });
    const toolResult = toolResultsSentIn(1)[0];
    expect(toolResult.is_error).toBe(true);
    expect(toolResult.content).not.toContain('4000');
    expect(result.value.toolCalls[0]).toMatchObject({ name: 'get_invoice', ok: false });
  });

  test('stops after the tool round limit instead of looping forever', async () => {
    mockStream.mockImplementation(() =>
      streamOf({
        model: CLAUDE_MODEL,
        stop_reason: 'tool_use',
        usage,
        content: [{ type: 'tool_use', id: 'loop', name: 'get_projects', input: { status: 'any' } }],
      }),
    );
    await expect(createLiveProvider('k').answerPortal(request)).rejects.toMatchObject({ kind: 'unknown' });
    expect(mockStream).toHaveBeenCalledTimes(5);
  });
});

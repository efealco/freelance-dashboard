import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { CLAUDE_MODEL, LIMITS } from '../config';
import { AiError } from '../errors';
import { executePortalTool, PORTAL_TOOLS } from '../portal';
import { PROPOSAL_SYSTEM, portalSystem, proposalPrompt, REMINDER_SYSTEM, reminderPrompt } from '../prompts';
import { proposalSchema, type Proposal } from '../schemas';
import type {
  AiProvider,
  AiResult,
  AiUsage,
  PortalAnswer,
  PortalRequest,
  ProposalRequest,
  ReminderRequest,
  StreamOptions,
  ToolTrace,
} from '../types';

/*
 * Live provider: calls the Anthropic Messages API directly from the browser.
 *
 * The visitor's own key is passed in at construction and is never stored here
 * or bundled into the site. `dangerouslyAllowBrowser` is required for browser
 * use: anyone who can read the key in this tab can use it. For a shared
 * deployment, move this module behind a server route handler that holds the key.
 */

type Message = Anthropic.Message;

/** Converts SDK and provider failures into AiError kinds the UI understands. */
export function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error;
  if (error instanceof Anthropic.APIUserAbortError) return new AiError('aborted', 'The request was cancelled.');
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AiError('auth', 'Anthropic rejected the API key. Check it in Settings.');
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new AiError('rate_limit', 'Rate limit reached. Wait a moment and try again.');
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AiError('network', "Could not reach api.anthropic.com. Check your connection and try again.");
  }
  if (error instanceof Anthropic.APIError) {
    return new AiError('unknown', `The AI service returned an error (${error.status ?? 'unknown status'}). Try again.`);
  }
  return new AiError('unknown', 'Something went wrong while contacting the AI service.');
}

/** Refusals and truncation are returned by the API as stop reasons, not as HTTP errors. */
function assertComplete(message: Message): void {
  if (message.stop_reason === 'refusal') {
    throw new AiError('refusal', 'The model declined this request. Try rewording the brief or the question.');
  }
  if (message.stop_reason === 'max_tokens') {
    throw new AiError('truncated', 'The response was cut off before it finished. Shorten the input and try again.');
  }
}

const usageOf = (message: Message): AiUsage => ({
  inputTokens:
    message.usage.input_tokens +
    (message.usage.cache_creation_input_tokens ?? 0) +
    (message.usage.cache_read_input_tokens ?? 0),
  outputTokens: message.usage.output_tokens,
  simulated: false,
});

const addUsage = (a: AiUsage, b: AiUsage): AiUsage => ({
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
  simulated: false,
});

const textOf = (message: Message): string =>
  message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');

/**
 * Request parameters are deliberately minimal. Claude Opus 5.5 always thinks
 * (adaptive), so `thinking` is omitted; `temperature`, `budget_tokens`, prefill
 * and forced tool_choice are never sent because the model rejects them.
 */
export function createLiveProvider(apiKey: string): AiProvider {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 90_000 });

  return {
    mode: 'live',

    async generateProposal(request: ProposalRequest, options: StreamOptions = {}): Promise<AiResult<Proposal>> {
      try {
        const stream = client.messages.stream(
          {
            model: CLAUDE_MODEL,
            max_tokens: LIMITS.proposalMaxTokens,
            system: PROPOSAL_SYSTEM,
            messages: [{ role: 'user', content: proposalPrompt(request) }],
            output_config: { effort: 'high', format: zodOutputFormat(proposalSchema) },
          },
          { signal: options.signal },
        );
        stream.on('text', (delta) => options.onText?.(delta));
        const message = await stream.finalMessage();
        assertComplete(message);
        const parsed = proposalSchema.safeParse(message.parsed_output);
        if (!parsed.success) {
          throw new AiError('invalid_output', 'The proposal did not match the expected format. Try again.');
        }
        return { value: parsed.data, usage: usageOf(message), model: message.model };
      } catch (error) {
        throw toAiError(error);
      }
    },

    async draftReminder(request: ReminderRequest, options: StreamOptions = {}): Promise<AiResult<string>> {
      try {
        const stream = client.messages.stream(
          {
            model: CLAUDE_MODEL,
            max_tokens: LIMITS.reminderMaxTokens,
            system: REMINDER_SYSTEM,
            messages: [{ role: 'user', content: reminderPrompt(request) }],
            output_config: { effort: 'low' },
          },
          { signal: options.signal },
        );
        stream.on('text', (delta) => options.onText?.(delta));
        const message = await stream.finalMessage();
        assertComplete(message);
        const text = textOf(message).trim();
        if (!text) throw new AiError('invalid_output', 'The model returned an empty reminder. Try again.');
        return { value: text, usage: usageOf(message), model: message.model };
      } catch (error) {
        throw toAiError(error);
      }
    },

    async answerPortal(request: PortalRequest, options: StreamOptions = {}): Promise<AiResult<PortalAnswer>> {
      try {
        const messages: Anthropic.MessageParam[] = request.messages.map((turn) => ({
          role: turn.role,
          content: turn.text,
        }));
        const toolCalls: ToolTrace[] = [];
        let usage: AiUsage = { inputTokens: 0, outputTokens: 0, simulated: false };

        for (let round = 0; round < LIMITS.portalMaxToolRounds; round++) {
          const stream = client.messages.stream(
            {
              model: CLAUDE_MODEL,
              max_tokens: LIMITS.portalMaxTokens,
              system: portalSystem(request.scope),
              tools: PORTAL_TOOLS as Anthropic.Tool[],
              messages,
              output_config: { effort: 'medium' },
            },
            { signal: options.signal },
          );
          stream.on('text', (delta) => options.onText?.(delta));
          const message = await stream.finalMessage();
          assertComplete(message);
          usage = addUsage(usage, usageOf(message));
          // Keep the full assistant content, including any thinking blocks, for the next round.
          messages.push({ role: 'assistant', content: message.content });

          if (message.stop_reason !== 'tool_use') {
            return { value: { text: textOf(message).trim(), toolCalls }, usage, model: message.model };
          }

          const results: Anthropic.ToolResultBlockParam[] = [];
          for (const block of message.content) {
            if (block.type !== 'tool_use') continue;
            // Authorization and input validation happen in executePortalTool, never in the prompt.
            const outcome = executePortalTool(block.name, block.input, request.scope, request.data);
            toolCalls.push({ name: block.name, input: block.input, ok: outcome.ok, summary: outcome.summary });
            results.push({
              type: 'tool_result',
              tool_use_id: block.id,
              content: JSON.stringify(outcome.content),
              is_error: !outcome.ok,
            });
          }
          messages.push({ role: 'user', content: results });
        }
        throw new AiError('unknown', 'That question needed too many lookups. Try a narrower question.');
      } catch (error) {
        throw toAiError(error);
      }
    },
  };
}

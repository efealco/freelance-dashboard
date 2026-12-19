export type AiErrorKind =
  | 'no_key'
  | 'auth'
  | 'rate_limit'
  | 'network'
  | 'refusal'
  | 'truncated'
  | 'invalid_output'
  | 'aborted'
  | 'unknown';

/**
 * Error type the UI handles. Provider code converts SDK errors into this, so
 * components never match on error messages or import SDK classes.
 */
export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'AiError';
  }
}

export const isAbortError = (error: unknown): boolean =>
  error instanceof AiError ? error.kind === 'aborted' : error instanceof DOMException && error.name === 'AbortError';

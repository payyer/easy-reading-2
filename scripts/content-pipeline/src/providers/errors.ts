import { APIError } from '@anthropic-ai/sdk';

/** A received rejection proves no batch was accepted; network/server failures do not. */
export function isDefinitiveRejection(error: unknown): boolean {
  return (
    error instanceof APIError &&
    error.status !== undefined &&
    error.status >= 400 &&
    error.status < 500 &&
    ![408, 409, 499].includes(error.status)
  );
}

export function safeErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Unknown error';
  const name = error.name;
  const status =
    error instanceof APIError && error.status !== undefined
      ? ` HTTP ${error.status}`
      : '';
  // Use the API's explanation, never stringify the response, headers, request or causes.
  const message =
    error instanceof APIError
      ? (error.apiMessage ?? 'Provider request failed; check Console.')
      : error.message;
  return `${name}${status}: ${message}`
    .replace(/sk-[a-zA-Z0-9_-]+/g, '[REDACTED]')
    .replace(
      /((?:x-api-key|api[ _-]?key|authorization)\s*["']?\s*[:=]\s*["']?)(?:Bearer\s+)?[^\s"',;]+/gi,
      '$1[REDACTED]',
    )
    .replace(/Bearer\s+[^\s"',;]+/gi, 'Bearer [REDACTED]')
    .replace(/(postgres(?:ql)?:\/\/)[^@\s]+@/gi, '$1[REDACTED]@')
    .replace(/\p{Cc}/gu, ' ')
    .slice(0, 1500);
}

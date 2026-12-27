import { randomUUID } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export const CORRELATION_ID_HEADER = 'x-correlation-id';

const VALID_CORRELATION_ID_PATTERN = /^[a-zA-Z0-9._:-]{1,128}$/;
const CORRELATION_ID_SYMBOL = Symbol.for('the-legacy.correlation-id');

type RequestWithCorrelationId = IncomingMessage & {
  [CORRELATION_ID_SYMBOL]?: string;
  id?: unknown;
};

export function resolveCorrelationId(
  headerValue: string | string[] | undefined,
  generateId: () => string = randomUUID,
): string {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (VALID_CORRELATION_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }

  return generateId();
}

export function getOrCreateRequestCorrelationId(
  req: IncomingMessage,
  res?: ServerResponse,
  generateId: () => string = randomUUID,
): string {
  const typedReq = req as RequestWithCorrelationId;
  const existing = typedReq[CORRELATION_ID_SYMBOL];

  if (typeof existing === 'string' && existing.length > 0) {
    if (res && !res.headersSent && !res.getHeader(CORRELATION_ID_HEADER)) {
      res.setHeader(CORRELATION_ID_HEADER, existing);
    }
    return existing;
  }

  const resolved = resolveCorrelationId(
    req.headers?.[CORRELATION_ID_HEADER],
    generateId,
  );
  typedReq[CORRELATION_ID_SYMBOL] = resolved;

  if (res && !res.headersSent) {
    res.setHeader(CORRELATION_ID_HEADER, resolved);
  }

  return resolved;
}

export function readRequestCorrelationId(req: IncomingMessage): string | null {
  const typedReq = req as RequestWithCorrelationId;
  const stored = typedReq[CORRELATION_ID_SYMBOL];
  if (typeof stored === 'string' && stored.length > 0) {
    return stored;
  }

  if (typeof typedReq.id === 'string' && typedReq.id.trim().length > 0) {
    return typedReq.id.trim();
  }

  return null;
}

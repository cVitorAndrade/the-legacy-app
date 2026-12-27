import type { IncomingMessage, ServerResponse } from 'http';
import {
  CORRELATION_ID_HEADER,
  getOrCreateRequestCorrelationId,
  readRequestCorrelationId,
  resolveCorrelationId,
} from './correlation-id';

describe('correlation-id utilities', () => {
  it('reutiliza x-correlation-id válido da requisição e sanitiza valores malformados ou longos demais', () => {
    const generated = () => 'generated-uuid-1';

    expect(resolveCorrelationId('  req_123:abc-9.0  ', generated)).toBe(
      'req_123:abc-9.0',
    );
    expect(resolveCorrelationId(['first-id', 'second-id'], generated)).toBe(
      'first-id',
    );
    expect(resolveCorrelationId(undefined, generated)).toBe('generated-uuid-1');
    expect(resolveCorrelationId('', generated)).toBe('generated-uuid-1');
    expect(resolveCorrelationId('bad header with spaces', generated)).toBe(
      'generated-uuid-1',
    );
    expect(resolveCorrelationId('a'.repeat(129), generated)).toBe(
      'generated-uuid-1',
    );
    expect(resolveCorrelationId('id\r\nInjected: 1', generated)).toBe(
      'generated-uuid-1',
    );
  });

  it('garante o mesmo correlationId entre múltiplas chamadas no mesmo request e grava o header na resposta', () => {
    const setHeader = jest.fn();
    const getHeader = jest.fn().mockReturnValue(undefined);
    const req = {
      headers: {},
    } as unknown as IncomingMessage;
    const res = {
      headersSent: false,
      setHeader,
      getHeader,
    } as unknown as ServerResponse;

    const first = getOrCreateRequestCorrelationId(req, res, () => 'uuid-1');
    const second = getOrCreateRequestCorrelationId(req, res, () => 'uuid-2');

    expect(first).toBe('uuid-1');
    expect(second).toBe('uuid-1');
    expect(readRequestCorrelationId(req)).toBe('uuid-1');
    expect(setHeader).toHaveBeenCalledWith(CORRELATION_ID_HEADER, 'uuid-1');
  });
});

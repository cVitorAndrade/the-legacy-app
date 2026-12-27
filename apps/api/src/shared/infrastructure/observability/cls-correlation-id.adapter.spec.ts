import type { ClsService } from 'nestjs-cls';
import { ClsCorrelationIdAdapter } from './cls-correlation-id.adapter';

describe('ClsCorrelationIdAdapter', () => {
  it('retorna null quando ClsService está ausente ou inativo', () => {
    expect(new ClsCorrelationIdAdapter().getCorrelationId()).toBeNull();

    const inactiveCls = {
      isActive: jest.fn().mockReturnValue(false),
      getId: jest.fn(),
    } as unknown as ClsService;
    expect(
      new ClsCorrelationIdAdapter(inactiveCls).getCorrelationId(),
    ).toBeNull();
  });

  it('retorna correlationId normalizado quando contexto CLS está ativo', () => {
    const activeCls = {
      isActive: jest.fn().mockReturnValue(true),
      getId: jest.fn().mockReturnValue('  corr-cls-77  '),
    } as unknown as ClsService;

    expect(new ClsCorrelationIdAdapter(activeCls).getCorrelationId()).toBe(
      'corr-cls-77',
    );
  });

  it('retorna null quando CLS ativo possui id vazio', () => {
    const emptyCls = {
      isActive: jest.fn().mockReturnValue(true),
      getId: jest.fn().mockReturnValue('   '),
    } as unknown as ClsService;

    expect(new ClsCorrelationIdAdapter(emptyCls).getCorrelationId()).toBeNull();
  });
});

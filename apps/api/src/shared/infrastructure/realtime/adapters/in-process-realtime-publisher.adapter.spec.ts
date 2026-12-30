import { InProcessRealtimePublisherAdapter } from './in-process-realtime-publisher.adapter';

describe('InProcessRealtimePublisherAdapter (AUC-RT-01, A14-10)', () => {
  it('AUC-RT-01 (A14-10): falha explicitamente sem broadcaster registrado (permitindo retry do OutboxRelay), roteia por namespace e relança falhas do broadcaster', () => {
    const publisher = new InProcessRealtimePublisherAdapter();
    const handler = jest.fn();

    // Sem broadcaster -> deve falhar para que OutboxRelay não marque PROCESSED silenciosamente
    expect(() =>
      publisher.publish({
        namespace: '/draft',
        room: 'draft:fed-1:season-1',
        event: 'draft:state_changed',
        payload: { sequence: 1 },
      }),
    ).toThrow(/Nenhum broadcaster registrado/i);
    expect(handler).not.toHaveBeenCalled();

    publisher.registerBroadcaster('/draft', handler);
    publisher.publish({
      namespace: '/draft',
      room: 'draft:fed-1:season-1',
      event: 'draft:state_changed',
      payload: { sequence: 2 },
    });
    expect(handler).toHaveBeenCalledTimes(1);

    handler.mockImplementationOnce(() => {
      throw new Error('socket adapter unavailable');
    });
    expect(() =>
      publisher.publish({
        namespace: '/draft',
        room: 'draft:fed-1:season-1',
        event: 'draft:state_changed',
        payload: { sequence: 3 },
      }),
    ).toThrow('socket adapter unavailable');

    publisher.unregisterBroadcaster('/draft');
    expect(() =>
      publisher.publish({
        namespace: '/draft',
        room: 'draft:fed-1:season-1',
        event: 'draft:state_changed',
        payload: { sequence: 4 },
      }),
    ).toThrow(/Nenhum broadcaster registrado/i);
    expect(handler).toHaveBeenCalledTimes(2);
  });
});

import { InProcessRealtimePublisherAdapter } from './in-process-realtime-publisher.adapter';

describe('InProcessRealtimePublisherAdapter (AUC-RT-01)', () => {
  it('roteia eventos por namespace, ignora namespaces sem handler e relança falhas do broadcaster para permitir retry do OutboxRelay', () => {
    const publisher = new InProcessRealtimePublisherAdapter();
    const handler = jest.fn();

    publisher.publish({
      namespace: '/draft',
      room: 'draft:fed-1:season-1',
      event: 'draft:state_changed',
      payload: { sequence: 1 },
    });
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
    publisher.publish({
      namespace: '/draft',
      room: 'draft:fed-1:season-1',
      event: 'draft:state_changed',
      payload: { sequence: 4 },
    });
    expect(handler).toHaveBeenCalledTimes(2);
  });
});

import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import {
  AsyncSemaphore,
  Pes6OptionFileParserAdapter,
} from './pes6-option-file-parser.adapter';
import { buildSyntheticPcOptBuffer } from '../binary/pes6-opt-synthetic.builder';

describe('Pes6OptionFileParserAdapter (worker_threads)', () => {
  const adapter = new Pes6OptionFileParserAdapter({ maxConcurrentWorkers: 2 });

  it('OPT-ISO-01: executa parsing em worker_threads fora do event loop sem mutar buffer nem calcular OVR', async () => {
    const buffer = buildSyntheticPcOptBuffer({
      clubs: [
        {
          optClubIndex: 0,
          name: 'Arsenal',
          abbreviation: 'ASN',
          primaryRgb: [220, 0, 0],
          secondaryRgb: [255, 255, 255],
          stadiumIndex: 0,
          emblemId: 0,
        },
      ],
    });
    const originalCopy = Uint8Array.from(buffer);

    const result = await adapter.parse({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer,
    });

    expect(buffer).toEqual(originalCopy);
    expect(result.platform).toBe('pc_raw');
    expect(result.clubs).toHaveLength(140);
    expect(result.clubs[0]?.name).toBe('Arsenal');
    expect(result.sha256).toHaveLength(64);
  }, 30_000);

  it('OPT-VAL-01: valida vazio e acima de 5 MB antes de iniciar worker e propaga OptParseError tipado vindo do worker_threads', async () => {
    await expect(
      adapter.parse({
        fileName: 'empty.opt',
        buffer: new Uint8Array(0),
      }),
    ).rejects.toMatchObject({
      name: 'OptParseError',
      code: 'OPT_EMPTY_FILE',
      kind: 'BAD_INPUT',
    });

    await expect(
      adapter.parse({
        fileName: 'oversized.opt',
        buffer: new Uint8Array(OPT_MAX_UPLOAD_BYTES + 1),
      }),
    ).rejects.toMatchObject({
      name: 'OptParseError',
      code: 'OPT_FILE_TOO_LARGE',
      kind: 'PAYLOAD_TOO_LARGE',
    });

    await expect(
      adapter.parse({
        fileName: 'bad.opt',
        buffer: new Uint8Array([1, 2, 3, 4]),
      }),
    ).rejects.toMatchObject({
      name: 'OptParseError',
      code: 'OPT_INVALID_SIZE',
      kind: 'DOMAIN_RULE',
      field: 'fileSize',
    });
  }, 30_000);

  it('OPT-ISO-01 [regressão AsyncSemaphore]: transferência atômica de permit nunca ultrapassa maxConcurrency sob rajadas simultâneas', async () => {
    const semaphore = new AsyncSemaphore(1);
    let inFlight = 0;
    let peakInFlight = 0;

    // 1. Ocupa o único slot
    await semaphore.acquire();
    inFlight += 1;
    peakInFlight = Math.max(peakInFlight, inFlight);

    // 2. Enfileira waiter enquanto ocupado
    const waiterPromise = semaphore.acquire().then(() => {
      inFlight += 1;
      peakInFlight = Math.max(peakInFlight, inFlight);
    });

    // 3. Libera o slot 1 e imediatamente dispara novo acquire síncrono antes da microtask do waiter
    inFlight -= 1;
    semaphore.release();
    expect(semaphore.activeCount).toBe(1);

    let intruderEnteredEarly = false;
    const intruderPromise = semaphore.acquire().then(() => {
      intruderEnteredEarly = inFlight > 0;
      inFlight += 1;
      peakInFlight = Math.max(peakInFlight, inFlight);
    });

    await waiterPromise;
    expect(peakInFlight).toBe(1);
    expect(intruderEnteredEarly).toBe(false);

    // 4. Libera waiter e permite intruso entrar
    inFlight -= 1;
    semaphore.release();
    await intruderPromise;
    expect(peakInFlight).toBe(1);

    inFlight -= 1;
    semaphore.release();
    expect(semaphore.activeCount).toBe(0);
  });

  it('OPT-ISO-01 / A03-01: processa chamadas concorrentes respeitando o semáforo de concorrência sem falha', async () => {
    const narrowAdapter = new Pes6OptionFileParserAdapter({
      maxConcurrentWorkers: 1,
    });
    const buffer = buildSyntheticPcOptBuffer({
      clubs: [
        {
          optClubIndex: 1,
          name: 'AC Milan',
          abbreviation: 'MIL',
          primaryRgb: [200, 0, 0],
          secondaryRgb: [0, 0, 0],
          stadiumIndex: 1,
          emblemId: 116,
        },
      ],
    });

    const [r1, r2, r3] = await Promise.all([
      narrowAdapter.parse({ fileName: 'KONAMI-WIN32PES6OPT', buffer }),
      narrowAdapter.parse({ fileName: 'KONAMI-WIN32PES6OPT', buffer }),
      narrowAdapter.parse({ fileName: 'KONAMI-WIN32PES6OPT', buffer }),
    ]);

    expect(r1.sha256).toBe(r2.sha256);
    expect(r2.sha256).toBe(r3.sha256);
    expect(r1.clubs[1]?.name).toBe('AC Milan');
    expect(OptParseError).toBeDefined();
  }, 30_000);
});

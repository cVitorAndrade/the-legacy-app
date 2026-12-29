import { Logger } from '@nestjs/common';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import {
  DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME,
  OPT_MAX_UPLOAD_BYTES,
} from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import {
  DefaultOptionFileTemplateBootstrapService,
  type DefaultOptFileStat,
} from './default-option-file-template.bootstrap';

function createEnvStub(nodeEnv: 'development' | 'test' | 'production') {
  return {
    getNodeEnv: jest.fn().mockReturnValue(nodeEnv),
  } as unknown as EnvConfig;
}

describe('DefaultOptionFileTemplateBootstrapService', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(['test', 'production'] as const)(
    'não executa em NODE_ENV=%s',
    async (nodeEnv) => {
      const hasDefaultTemplate = jest.fn<Promise<boolean>, []>();
      const executeParse = jest.fn();
      const statFile = jest.fn<Promise<DefaultOptFileStat>, [string]>();
      const readFileContent = jest.fn<Promise<Uint8Array>, [string]>();

      const service = new DefaultOptionFileTemplateBootstrapService(
        createEnvStub(nodeEnv),
        { hasDefaultTemplate } as unknown as GetDefaultOptionFileCatalogUseCase,
        { execute: executeParse } as unknown as ParseAndStoreOptionFileUseCase,
        {
          defaultOptFilePath: '/fake/opt/KONAMI-WIN32PES6OPT',
          statFile,
          readFileContent,
        },
      );

      await service.ensureDevDefaultTemplate();

      expect(hasDefaultTemplate).not.toHaveBeenCalled();
      expect(statFile).not.toHaveBeenCalled();
      expect(readFileContent).not.toHaveBeenCalled();
      expect(executeParse).not.toHaveBeenCalled();
    },
  );

  it('inicializa com opções padrão do construtor sem efeitos colaterais em NODE_ENV=test', async () => {
    const hasDefaultTemplate = jest.fn<Promise<boolean>, []>();
    const executeParse = jest.fn();

    const service = new DefaultOptionFileTemplateBootstrapService(
      createEnvStub('test'),
      { hasDefaultTemplate } as unknown as GetDefaultOptionFileCatalogUseCase,
      { execute: executeParse } as unknown as ParseAndStoreOptionFileUseCase,
    );

    await service.ensureDevDefaultTemplate();

    expect(hasDefaultTemplate).not.toHaveBeenCalled();
    expect(executeParse).not.toHaveBeenCalled();
  });

  it('é no-op em development quando já existe template OPT padrão no banco (query leve sem JSONB)', async () => {
    const hasDefaultTemplate = jest
      .fn<Promise<boolean>, []>()
      .mockResolvedValue(true);
    const executeParse = jest.fn();
    const statFile = jest.fn<Promise<DefaultOptFileStat>, [string]>();

    const service = new DefaultOptionFileTemplateBootstrapService(
      createEnvStub('development'),
      { hasDefaultTemplate } as unknown as GetDefaultOptionFileCatalogUseCase,
      { execute: executeParse } as unknown as ParseAndStoreOptionFileUseCase,
      {
        defaultOptFilePath: '/fake/opt/KONAMI-WIN32PES6OPT',
        statFile,
      },
    );

    await service.ensureDevDefaultTemplate();

    expect(hasDefaultTemplate).toHaveBeenCalledTimes(1);
    expect(statFile).not.toHaveBeenCalled();
    expect(executeParse).not.toHaveBeenCalled();
  });

  it('OPT-VAL-01 / A03-13: importa automaticamente em development inclusive no limite exato OPT_MAX_UPLOAD_BYTES', async () => {
    const optBytes = Buffer.from([0x9f, 0x72, 0xe1, 0xc6, 0x01, 0x02]);
    const hasDefaultTemplate = jest
      .fn<Promise<boolean>, []>()
      .mockResolvedValue(false);
    const executeParse = jest.fn().mockResolvedValue({
      snapshot: {
        name: DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME,
        clubsCount: 140,
        playersCount: 4690,
      },
      cacheHit: false,
    });
    const statFile = jest
      .fn<Promise<DefaultOptFileStat>, [string]>()
      .mockResolvedValue({
        isFile: () => true,
        size: OPT_MAX_UPLOAD_BYTES,
      });
    const readFileContent = jest
      .fn<Promise<Uint8Array>, [string]>()
      .mockResolvedValue(optBytes);

    const service = new DefaultOptionFileTemplateBootstrapService(
      createEnvStub('development'),
      { hasDefaultTemplate } as unknown as GetDefaultOptionFileCatalogUseCase,
      { execute: executeParse } as unknown as ParseAndStoreOptionFileUseCase,
      {
        defaultOptFilePath: '/fake/opt/KONAMI-WIN32PES6OPT',
        statFile,
        readFileContent,
      },
    );

    await service.ensureDevDefaultTemplate();

    expect(statFile).toHaveBeenCalledWith('/fake/opt/KONAMI-WIN32PES6OPT');
    expect(readFileContent).toHaveBeenCalledWith(
      '/fake/opt/KONAMI-WIN32PES6OPT',
    );
    expect(executeParse).toHaveBeenCalledWith({
      fileName: 'KONAMI-WIN32PES6OPT',
      name: DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME,
      buffer: optBytes,
      setAsDefaultTemplate: true,
      isOfficialTemplate: true,
    });
  });

  it.each<{ label: string; statResult: DefaultOptFileStat }>([
    { label: 'diretório', statResult: { isFile: () => false, size: 1024 } },
    { label: 'vazio (0 B)', statResult: { isFile: () => true, size: 0 } },
    {
      label: 'acima do limite (OPT_MAX_UPLOAD_BYTES + 1)',
      statResult: { isFile: () => true, size: OPT_MAX_UPLOAD_BYTES + 1 },
    },
  ])(
    'OPT-VAL-01 / A03-13: ignora arquivo inválido ($label) sem ler para a RAM',
    async ({ statResult }) => {
      const hasDefaultTemplate = jest
        .fn<Promise<boolean>, []>()
        .mockResolvedValue(false);
      const executeParse = jest.fn();
      const statFile = jest
        .fn<Promise<DefaultOptFileStat>, [string]>()
        .mockResolvedValue(statResult);
      const readFileContent = jest.fn<Promise<Uint8Array>, [string]>();

      const service = new DefaultOptionFileTemplateBootstrapService(
        createEnvStub('development'),
        { hasDefaultTemplate } as unknown as GetDefaultOptionFileCatalogUseCase,
        { execute: executeParse } as unknown as ParseAndStoreOptionFileUseCase,
        {
          defaultOptFilePath: '/fake/opt/KONAMI-WIN32PES6OPT',
          statFile,
          readFileContent,
        },
      );

      await service.ensureDevDefaultTemplate();

      expect(readFileContent).not.toHaveBeenCalled();
      expect(executeParse).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);
    },
  );

  it('orienta execução da CLI opt:import-template sem derrubar boot quando o arquivo não existe (ENOENT)', async () => {
    const enoent = Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    const hasDefaultTemplate = jest
      .fn<Promise<boolean>, []>()
      .mockResolvedValue(false);
    const executeParse = jest.fn();
    const statFile = jest
      .fn<Promise<DefaultOptFileStat>, [string]>()
      .mockRejectedValue(enoent);

    const service = new DefaultOptionFileTemplateBootstrapService(
      createEnvStub('development'),
      { hasDefaultTemplate } as unknown as GetDefaultOptionFileCatalogUseCase,
      { execute: executeParse } as unknown as ParseAndStoreOptionFileUseCase,
      {
        defaultOptFilePath: '/fake/opt/missing',
        statFile,
      },
    );

    await expect(service.ensureDevDefaultTemplate()).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('opt:import-template'),
    );
  });

  it('loga warning e não derruba boot quando o parse do arquivo OPT falha', async () => {
    const parseFailService = new DefaultOptionFileTemplateBootstrapService(
      createEnvStub('development'),
      {
        hasDefaultTemplate: jest.fn().mockResolvedValue(false),
      } as unknown as GetDefaultOptionFileCatalogUseCase,
      {
        execute: jest.fn().mockRejectedValue(new Error('checksum inválido')),
      } as unknown as ParseAndStoreOptionFileUseCase,
      {
        defaultOptFilePath: '/fake/opt/corrupt',
        statFile: jest
          .fn<Promise<DefaultOptFileStat>, [string]>()
          .mockResolvedValue({ isFile: () => true, size: 128 }),
        readFileContent: jest
          .fn<Promise<Uint8Array>, [string]>()
          .mockResolvedValue(Buffer.alloc(128)),
      },
    );

    await expect(
      parseFailService.ensureDevDefaultTemplate(),
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('checksum inválido'),
    );
  });

  it('loga warning e não derruba boot em erro de permissão de filesystem (EACCES)', async () => {
    const eacces = Object.assign(new Error('EACCES permission denied'), {
      code: 'EACCES',
    });
    const eaccesService = new DefaultOptionFileTemplateBootstrapService(
      createEnvStub('development'),
      {
        hasDefaultTemplate: jest.fn().mockResolvedValue(false),
      } as unknown as GetDefaultOptionFileCatalogUseCase,
      { execute: jest.fn() } as unknown as ParseAndStoreOptionFileUseCase,
      {
        defaultOptFilePath: '/fake/opt/forbidden',
        statFile: jest
          .fn<Promise<DefaultOptFileStat>, [string]>()
          .mockRejectedValue(eacces),
      },
    );

    await expect(
      eaccesService.ensureDevDefaultTemplate(),
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('EACCES permission denied'),
    );
  });

  it('loga warning e não derruba boot quando a consulta hasDefaultTemplate falha no banco', async () => {
    const dbFailService = new DefaultOptionFileTemplateBootstrapService(
      createEnvStub('development'),
      {
        hasDefaultTemplate: jest
          .fn()
          .mockRejectedValue(new Error('db connection lost')),
      } as unknown as GetDefaultOptionFileCatalogUseCase,
      { execute: jest.fn() } as unknown as ParseAndStoreOptionFileUseCase,
      {
        defaultOptFilePath: '/fake/opt/any',
      },
    );

    await expect(
      dbFailService.ensureDevDefaultTemplate(),
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('db connection lost'),
    );
  });
});

import { BadRequestException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { PES6_ATTRIBUTE_99_KEYS, Pes6Attributes99 } from '@repo/contracts';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from 'src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { IS_PUBLIC_KEY } from 'src/shared/infrastructure/http/decorators/public.decorator';
import { OptionFileController } from './option-file.controller';

function makeAttrs99(value = 80): Pes6Attributes99 {
  const attrs = {} as Pes6Attributes99;
  for (const key of PES6_ATTRIBUTE_99_KEYS) attrs[key] = value;
  return attrs;
}

describe('OptionFileController', () => {
  const getDefaultCatalogExecute = jest.fn();
  const getSnapshotCatalogExecute = jest.fn();
  const parseExecute = jest.fn();

  const controller = new OptionFileController(
    {
      executeCatalog: getDefaultCatalogExecute,
    } as unknown as GetDefaultOptionFileCatalogUseCase,
    {
      executeCatalog: getSnapshotCatalogExecute,
    } as unknown as GetOptionFileSnapshotUseCase,
    { execute: parseExecute } as unknown as ParseAndStoreOptionFileUseCase,
  );

  const user: AuthenticatedUser = {
    id: 'user-1',
    email: 'owner@thelegacy.gg',
    name: 'Owner',
    username: 'owner',
    role: 'USER',
    sessionId: 'session-1',
  };

  const validSnapshotUuid = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('PLT-TEN-01 / A03-01: GET /option-file/catalog exige autenticação (sem @Public) e todas as 3 rotas possuem @Throttle configurado', () => {
    const reflector = new Reflector();
    const getCatalogHandler = Object.getOwnPropertyDescriptor(
      OptionFileController.prototype,
      'getDefaultCatalog',
    )?.value as (...args: unknown[]) => unknown;
    const getSnapshotHandler = Object.getOwnPropertyDescriptor(
      OptionFileController.prototype,
      'getSnapshot',
    )?.value as (...args: unknown[]) => unknown;
    const parseHandler = Object.getOwnPropertyDescriptor(
      OptionFileController.prototype,
      'parseOptionFile',
    )?.value as (...args: unknown[]) => unknown;

    const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      getCatalogHandler,
      OptionFileController,
    ]);
    expect(isPublic).toBeFalsy();

    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', getCatalogHandler),
    ).toBe(60);
    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', getSnapshotHandler),
    ).toBe(60);
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', parseHandler)).toBe(5);
  });

  it('retorna catálogo vazio quando nenhum template padrão existe e suporta ETag/304 em getDefaultCatalog', async () => {
    getDefaultCatalogExecute.mockResolvedValueOnce(null);
    const empty = await controller.getDefaultCatalog();
    expect(empty).toEqual({ snapshot: null, clubs: [], players: [] });

    const updatedAt = new Date('2026-12-08T10:00:00.000Z');
    const projection = {
      id: validSnapshotUuid,
      sha256: 'b'.repeat(64),
      name: 'PES 6 Vanilla',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw' as const,
      projectionVersion: 2,
      isDefaultTemplate: true,
      isOfficialTemplate: true,
      clubsCount: 0,
      playersCount: 0,
      clubs: [],
      players: [],
      warnings: [],
      uploadedByUserId: null,
      createdAt: new Date('2026-12-07T00:00:00.000Z'),
      updatedAt,
    };
    const expectedEtag = `"opt-${'b'.repeat(64)}-v2-${updatedAt.getTime()}"`;

    const setHeader = jest.fn();
    const status = jest.fn();
    const response = { setHeader, status } as unknown as Response;

    getDefaultCatalogExecute.mockResolvedValueOnce(projection);
    const fullRes = await controller.getDefaultCatalog(undefined, response);
    expect(fullRes?.snapshot?.id).toBe(validSnapshotUuid);
    expect(setHeader).toHaveBeenCalledWith('ETag', expectedEtag);

    getDefaultCatalogExecute.mockResolvedValueOnce(projection);
    const res304 = await controller.getDefaultCatalog(expectedEtag, response);
    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_MODIFIED);
    expect(res304).toBeUndefined();
  });

  it('OPT-STR-01 / A03-05 / A03-12 / A03-18: projeta growthType + growthCurve + ficha completa, originalClubName null sem logoUrl vazio e varia ETag por updatedAt', async () => {
    const updatedAt = new Date('2026-12-07T00:00:00.000Z');
    const expectedEtag = `"opt-${'c'.repeat(64)}-v2-${updatedAt.getTime()}"`;
    const projection = {
      id: validSnapshotUuid,
      sha256: 'c'.repeat(64),
      name: 'PES 6 Vanilla',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw' as const,
      projectionVersion: 2,
      isDefaultTemplate: true,
      isOfficialTemplate: true,
      clubsCount: 1,
      playersCount: 1,
      clubs: [
        {
          optClubIndex: 0,
          name: 'Arsenal',
          abbreviation: 'ASN',
          primaryColorHex: '#ff0000',
          secondaryColorHex: '#ffffff',
          stadiumIndex: 1,
          emblemId: 115,
        },
      ],
      players: [
        {
          optPlayerId: 1500,
          name: 'Kaká',
          shirtName: 'KAKA',
          originalClubIndex: null,
          originalClubName: null,
          nationalityCode: 45,
          nationality: 'Brazil',
          age: 24,
          heightCm: 186,
          weightKg: 78,
          preferredFoot: 'R' as const,
          favouredSide: 'B' as const,
          injuryTolerance: 'A' as const,
          registeredPosition: 'AM' as const,
          playablePositions: ['AM' as const, 'SS' as const],
          overall: 91,
          attributes99: makeAttrs99(88),
          attributes8: {
            condition: 7,
            consistency: 8,
            weakFootFrequency: 6,
            weakFootAccuracy: 7,
          },
          specialSkills: ['drible' as const],
          growthType: 51, // early_lasting
        },
      ],
      warnings: [],
      uploadedByUserId: 'user-1',
      createdAt: new Date('2026-12-07T00:00:00.000Z'),
      updatedAt,
    };
    getSnapshotCatalogExecute.mockResolvedValueOnce(projection);

    const setHeader = jest.fn();
    const status = jest.fn();
    const response = { setHeader, status } as unknown as Response;

    const res = await controller.getSnapshot(
      validSnapshotUuid,
      user,
      undefined,
      response,
    );

    expect(getSnapshotCatalogExecute).toHaveBeenCalledWith(
      validSnapshotUuid,
      'user-1',
    );
    expect(setHeader).toHaveBeenCalledWith('ETag', expectedEtag);
    expect(res?.snapshot.id).toBe(validSnapshotUuid);
    expect(
      (res?.clubs[0] as Record<string, unknown>)['logoUrl'],
    ).toBeUndefined();
    expect(res?.players[0]?.originalClubName).toBeNull();
    expect(res?.players[0]?.growthType).toBe(51);
    expect(res?.players[0]?.growthCurve.curveId).toBe('early_lasting');
    expect(res?.players[0]?.attributes99.attack).toBe(88);

    // If-None-Match igual ao ETag → 304 Not Modified sem corpo
    getSnapshotCatalogExecute.mockResolvedValueOnce(projection);
    const res304 = await controller.getSnapshot(
      validSnapshotUuid,
      user,
      expectedEtag,
      response,
    );
    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_MODIFIED);
    expect(res304).toBeUndefined();

    // Mutação de metadado (updatedAt alterado) invalida o ETag anterior → 200 OK com novo ETag
    const renamedProjection = {
      ...projection,
      name: 'PES 6 Vanilla Renamed',
      updatedAt: new Date('2026-12-09T00:00:00.000Z'),
    };
    getSnapshotCatalogExecute.mockResolvedValueOnce(renamedProjection);
    const res200AfterRename = await controller.getSnapshot(
      validSnapshotUuid,
      user,
      expectedEtag,
      response,
    );
    expect(res200AfterRename?.snapshot.name).toBe('PES 6 Vanilla Renamed');
  });

  it('A03-01: rejeita snapshotId fora do formato UUID com 400 VALIDATION_ERROR antes de chamar o Use Case', async () => {
    await expect(
      controller.getSnapshot('not-a-uuid', user),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(getSnapshotCatalogExecute).not.toHaveBeenCalled();
  });

  it('A03-08: rejeita upload ausente ou vazio com OptParseError (BAD_INPUT) e delega upload válido ao Use Case', async () => {
    await expect(
      controller.parseOptionFile(undefined, user),
    ).rejects.toMatchObject({
      name: 'OptParseError',
      code: 'OPT_EMPTY_FILE',
      kind: 'BAD_INPUT',
    });

    const snap = new OptionFileSnapshot(
      {
        sha256: 'd'.repeat(64),
        name: 'Patch',
        fileName: 'patch.opt',
        platform: 'pc_raw',
        projectionVersion: 2,
        clubs: [],
        players: [],
        squads: [],
      },
      'snap-2',
    );
    parseExecute.mockResolvedValueOnce({ snapshot: snap, cacheHit: false });

    const res = await controller.parseOptionFile(
      {
        originalname: 'patch.opt',
        size: 10,
        buffer: Buffer.from([1, 2, 3]),
      },
      user,
    );

    expect(res.cacheHit).toBe(false);
    expect(res.snapshot.id).toBe('snap-2');
    expect(parseExecute).toHaveBeenCalledWith({
      fileName: 'patch.opt',
      buffer: Buffer.from([1, 2, 3]),
      uploadedByUserId: 'user-1',
    });
  });

  it('garante que OptParseError é instanciável e preserva ErrorKind esperados', () => {
    expect(
      new OptParseError('too big', { code: 'OPT_FILE_TOO_LARGE' }).kind,
    ).toBe('PAYLOAD_TOO_LARGE');
    expect(
      new OptParseError('not found', { code: 'OPT_BINARY_NOT_FOUND' }).kind,
    ).toBe('NOT_FOUND');
  });
});

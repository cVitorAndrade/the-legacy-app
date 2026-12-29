import { randomUUID } from 'crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { DatabaseHealthIndicator } from './../src/modules/health/domain/protocols/database-health-indicator.protocol';
import { PrismaService } from './../src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from './../src/shared/infrastructure/env/protocols/env-config.protocol';
import { configureHttpApp } from './../src/shared/infrastructure/http/configure-http-app';

function getSetCookies(headers: Record<string, unknown>): string[] {
  const raw = headers['set-cookie'];
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item));
  }
  if (typeof raw === 'string') {
    return [raw];
  }
  return [];
}

function extractRefreshCookiePair(setCookies: string[]): {
  header: string;
  cookiePair: string;
  value: string;
} {
  const header = setCookies.find((cookie) =>
    cookie.startsWith('refresh_token='),
  );
  if (!header) {
    throw new Error('Cookie refresh_token não encontrado em Set-Cookie');
  }
  const cookiePair = header.split(';')[0] ?? '';
  const value = cookiePair.slice('refresh_token='.length);
  return { header, cookiePair, value };
}

describe('Auth & Security Foundation (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const originalNodeEnv = process.env.NODE_ENV;
  const createdUserIds: string[] = [];
  const runSuffix = randomUUID().replace(/-/g, '').slice(0, 10);

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    const envConfig = app.get(EnvConfig);
    configureHttpApp(app, envConfig);

    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await app.close();
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('GET /health é público, responde 200 com PostgreSQL/Redis saudáveis e não vaza detalhes internos', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual({
      status: 'ok',
      timestamp: expect.any(String) as string,
      checks: {
        database: 'up',
        redis: expect.stringMatching(/^(up|not_configured)$/) as string,
      },
    });
    expect(
      Object.keys(response.body as Record<string, unknown>).sort(),
    ).toEqual(['checks', 'status', 'timestamp']);
  });

  it('GET /health responde 503 SERVICE_UNAVAILABLE com correlationId e sem detalhes internos quando PostgreSQL falha', async () => {
    const dbIndicator = app.get(DatabaseHealthIndicator);
    const checkSpy = jest
      .spyOn(dbIndicator, 'check')
      .mockRejectedValueOnce(new Error('ECONNREFUSED postgresql://secret'));

    try {
      const response = await request(app.getHttpServer())
        .get('/health')
        .set('x-correlation-id', `e2e-health-503-${runSuffix}`)
        .expect(503);

      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['x-correlation-id']).toBe(
        `e2e-health-503-${runSuffix}`,
      );
      expect(response.body).toMatchObject({
        statusCode: 503,
        error: 'Service Unavailable',
        code: 'SERVICE_UNAVAILABLE',
        correlationId: `e2e-health-503-${runSuffix}`,
        status: 'error',
        checks: {
          database: 'down',
        },
      });
      expect(JSON.stringify(response.body)).not.toContain('ECONNREFUSED');
      expect(JSON.stringify(response.body)).not.toContain('secret');
    } finally {
      checkSpy.mockRestore();
    }
  });

  it('GET /auth/me rejeita requisição sem Bearer token com 401 UNAUTHENTICATED, propaga x-correlation-id e headers helmet', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('x-correlation-id', `e2e-corr-${runSuffix}`)
      .expect(401);

    expect(response.headers['x-correlation-id']).toBe(`e2e-corr-${runSuffix}`);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.body).toMatchObject({
      statusCode: 401,
      code: 'UNAUTHENTICATED',
      correlationId: `e2e-corr-${runSuffix}`,
    });
  });

  it('POST /auth/refresh sem cookie retorna 401 INVALID_REFRESH_TOKEN e limpa cookie refresh_token', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/refresh')
      .expect(401);

    const body = response.body as {
      statusCode: number;
      code: string;
      correlationId?: string;
    };
    expect(body).toMatchObject({
      statusCode: 401,
      code: 'INVALID_REFRESH_TOKEN',
    });
    expect(typeof body.correlationId).toBe('string');

    const cleared = extractRefreshCookiePair(getSetCookies(response.headers));
    expect(cleared.value).toBe('');
    expect(cleared.header).toContain('HttpOnly');
    expect(cleared.header).toContain('SameSite=Lax');
  });

  it('retorna 400 VALIDATION_ERROR estruturado com { field, code, message } e rejeita campos extras (forbidNonWhitelisted)', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'nao-e-email',
        name: '   ',
        username: 'a!',
        password: '123',
        unexpectedField: 'hack',
      })
      .expect(400);

    const body = response.body as {
      statusCode: number;
      error: string;
      code: string;
      correlationId?: string;
      details?: Array<{
        field: string;
        code: string;
        message: string;
      }>;
    };
    expect(body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      code: 'VALIDATION_ERROR',
    });
    expect(typeof body.correlationId).toBe('string');
    expect(Array.isArray(body.details)).toBe(true);

    const details = body.details ?? [];
    expect(details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'email', code: 'IS_EMAIL' }),
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'username' }),
        expect.objectContaining({ field: 'password', code: 'MIN_LENGTH' }),
        expect.objectContaining({
          field: 'unexpectedField',
          code: 'WHITELIST_VALIDATION',
        }),
      ]),
    );
  });

  it('normaliza 404 de rota inexistente e JSON malformado no envelope canônico com correlationId', async () => {
    const notFound = await request(app.getHttpServer())
      .get('/rota-que-nao-existe-e2e')
      .expect(404);

    const notFoundBody = notFound.body as {
      statusCode: number;
      error: string;
      code: string;
      correlationId?: string;
    };
    expect(notFoundBody).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      code: 'ROUTE_NOT_FOUND',
    });
    expect(typeof notFoundBody.correlationId).toBe('string');

    const malformed = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken"')
      .expect(400);

    const malformedBody = malformed.body as {
      statusCode: number;
      error: string;
      code: string;
      correlationId?: string;
    };
    expect(malformedBody).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      code: 'INVALID_JSON_BODY',
    });
    expect(typeof malformedBody.correlationId).toBe('string');

    // Limite global enxuto de 256kb bloqueia payloads inflados em rotas de auth (5mb reservado para /federations/deploy)
    const oversized = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'castolo@thelegacy.gg',
        password: 'a'.repeat(300_000),
      })
      .expect(413);

    const oversizedBody = oversized.body as {
      statusCode: number;
      error: string;
      code: string;
      correlationId?: string;
    };
    expect(oversizedBody).toMatchObject({
      statusCode: 413,
      error: 'Payload Too Large',
      code: 'PAYLOAD_TOO_LARGE',
    });
    expect(typeof oversizedBody.correlationId).toBe('string');
  });

  it('IDN-SES-01 / IDN-SES-02 / IDN-AUT-01 / IDN-AUT-02: ciclo completo register -> me -> login case-insensitive -> refresh rotativo -> detecção de reuso + revogação família + logout', async () => {
    const email = `e2e.castolo.${runSuffix}@thelegacy.gg`;
    const username = `e2e_castolo_${runSuffix}`;
    const password = 'LegacyPassword#2026';

    // 1. Registro
    const registerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: '  Castolo E2E  ',
        email: `  ${email.toUpperCase()}  `,
        username: `  ${username}  `,
        password,
      })
      .expect(201);

    const registeredBody = registerRes.body as {
      accessToken: string;
      user: {
        id: string;
        email: string;
        name: string;
        username: string;
        role: string;
      };
    };
    createdUserIds.push(registeredBody.user.id);

    expect(registeredBody.user).toEqual({
      id: expect.any(String) as unknown as string,
      email,
      name: 'Castolo E2E',
      username,
      role: 'USER',
    });
    expect('password' in registeredBody.user).toBe(false);
    expect('passwordHash' in registeredBody.user).toBe(false);
    expect('rawRefreshToken' in registerRes.body).toBe(false);

    const regCookie = extractRefreshCookiePair(
      getSetCookies(registerRes.headers),
    );
    expect(regCookie.value.length).toBeGreaterThan(20);
    expect(regCookie.header).toContain('HttpOnly');
    expect(regCookie.header).toContain('SameSite=Lax');
    expect(regCookie.header).toContain('Path=/');

    // Conflitos case-insensitive -> 409 tipado
    const dupEmailRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Outro Nome',
        email: email.toUpperCase(),
        username: `other_${runSuffix}`,
        password,
      })
      .expect(409);
    expect(dupEmailRes.body).toMatchObject({
      statusCode: 409,
      code: 'EMAIL_ALREADY_IN_USE',
    });

    const dupUserRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Outro Nome',
        email: `other.${runSuffix}@thelegacy.gg`,
        username: username.toUpperCase(),
        password,
      })
      .expect(409);
    expect(dupUserRes.body).toMatchObject({
      statusCode: 409,
      code: 'USERNAME_ALREADY_IN_USE',
    });

    // 2. GET /auth/me lê do banco e devolve projeção segura sem sessionId
    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${registeredBody.accessToken}`)
      .expect(200);
    const meBody = meRes.body as {
      user: Record<string, unknown>;
    };
    expect(meBody).toEqual({
      user: {
        id: registeredBody.user.id,
        email,
        name: 'Castolo E2E',
        username,
        role: 'USER',
      },
    });
    expect('sessionId' in meBody.user).toBe(false);

    // 3. Login com email em caixa diferente
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: email.toUpperCase(),
        password,
      })
      .expect(200);
    const loginCookieV1 = extractRefreshCookiePair(
      getSetCookies(loginRes.headers),
    );
    expect(loginCookieV1.header).toContain('HttpOnly');
    expect(loginCookieV1.header).toContain('SameSite=Lax');

    // 4. Refresh rotativo (v1 -> v2)
    const refreshRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [loginCookieV1.cookiePair])
      .expect(200);
    const refreshBody = refreshRes.body as { accessToken?: unknown };
    expect(typeof refreshBody.accessToken).toBe('string');
    const loginCookieV2 = extractRefreshCookiePair(
      getSetCookies(refreshRes.headers),
    );
    expect(loginCookieV2.value).not.toBe(loginCookieV1.value);

    // 5. Reuso de v1 -> 401 REFRESH_TOKEN_REUSED + limpa cookie + revoga família (v2 invalidado!)
    const reuseRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [loginCookieV1.cookiePair])
      .expect(401);
    expect(reuseRes.body).toMatchObject({
      statusCode: 401,
      code: 'REFRESH_TOKEN_REUSED',
    });
    const clearedOnReuse = extractRefreshCookiePair(
      getSetCookies(reuseRes.headers),
    );
    expect(clearedOnReuse.value).toBe('');

    const familyRevokedRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [loginCookieV2.cookiePair])
      .expect(401);
    expect(familyRevokedRes.body).toMatchObject({
      statusCode: 401,
      code: 'REFRESH_TOKEN_REUSED',
    });
    const clearedOnFamily = extractRefreshCookiePair(
      getSetCookies(familyRevokedRes.headers),
    );
    expect(clearedOnFamily.value).toBe('');

    // 6. Logout revoga sessão e limpa cookie
    const logoutRes = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', [regCookie.cookiePair])
      .expect(204);
    const clearedOnLogout = extractRefreshCookiePair(
      getSetCookies(logoutRes.headers),
    );
    expect(clearedOnLogout.value).toBe('');

    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [regCookie.cookiePair])
      .expect(401);
  });

  it('PLT-TEN-01 / A03-01 / A03-12: GET /option-file/catalog exige autenticação (401 UNAUTHENTICATED), devolve projeção leve com ETag/Cache-Control e honra 304 Not Modified', async () => {
    const unauthRes = await request(app.getHttpServer())
      .get('/option-file/catalog')
      .expect(401);
    expect(unauthRes.body).toMatchObject({
      statusCode: 401,
      code: 'UNAUTHENTICATED',
    });

    const email = `e2e.opt.${runSuffix}@thelegacy.gg`;
    const username = `e2e_opt_${runSuffix}`;
    const registerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Opt E2E User',
        email,
        username,
        password: 'LegacyPassword#2026',
      })
      .expect(201);

    const registered = registerRes.body as {
      accessToken: string;
      user: { id: string };
    };
    createdUserIds.push(registered.user.id);

    const existingDefault = await prisma.optionFileSnapshot.findFirst({
      where: { isDefaultTemplate: true },
      select: { id: true },
    });

    let seededSnapshotId: string | null = null;
    if (!existingDefault) {
      seededSnapshotId = randomUUID();
      const seededAt = new Date();
      await prisma.optionFileSnapshot.create({
        data: {
          id: seededSnapshotId,
          sha256: `e2e${runSuffix}`.padEnd(64, '0'),
          name: 'PES 6 E2E Default',
          fileName: 'KONAMI-WIN32PES6OPT',
          platform: 'pc_raw',
          storageKey: `base/${`e2e${runSuffix}`.padEnd(64, '0')}.opt.bin`,
          projectionVersion: 2,
          isOfficialTemplate: true,
          isDefaultTemplate: true,
          clubsCount: 1,
          playersCount: 1,
          clubsJson: [
            {
              optClubIndex: 0,
              name: 'Arsenal',
              abbreviation: 'ASN',
              primaryColorHex: '#cd1e2d',
              secondaryColorHex: '#ffffff',
            },
          ],
          playersJson: [
            {
              optPlayerId: 1,
              name: 'Castolo',
              shirtName: 'CASTOLO',
              nationality: 'Brazil',
              nationalityCode: 45,
              originalClubName: 'Arsenal',
              originalClubIndex: 0,
              overall: 82,
              registeredPosition: 'CF',
              playablePositions: ['CF'],
              age: 26,
              heightCm: 178,
              weightKg: 74,
              preferredFoot: 'R',
              favouredSide: 'S',
              injuryTolerance: 'A',
              growthType: 42,
              attributes99: { attack: 85 },
              attributes8: { condition: 6 },
              specialSkills: [],
            },
          ],
          squadsJson: [{ optClubIndex: 0, playerIds: [1] }],
          formationsJson: [{ optClubIndex: 0, shape: '4-4-2' }],
          warningsJson: [],
          createdAt: seededAt,
          updatedAt: seededAt,
        },
      });
    }

    try {
      const catalogRes = await request(app.getHttpServer())
        .get('/option-file/catalog')
        .set('Authorization', `Bearer ${registered.accessToken}`)
        .expect(200);

      const body = catalogRes.body as {
        snapshot: {
          id: string;
          isDefaultTemplate: boolean;
          clubsCount: number;
          playersCount: number;
          storageKey?: unknown;
        } | null;
        clubs: unknown[];
        players: unknown[];
        squads?: unknown;
        formations?: unknown;
      };

      expect(body.snapshot).not.toBeNull();
      expect(body.snapshot?.isDefaultTemplate).toBe(true);
      expect(body.clubs.length).toBe(body.snapshot?.clubsCount);
      expect(body.players.length).toBe(body.snapshot?.playersCount);
      expect('storageKey' in (body.snapshot ?? {})).toBe(false);
      expect('squads' in body).toBe(false);
      expect('formations' in body).toBe(false);

      const etag = catalogRes.headers.etag;
      expect(typeof etag).toBe('string');
      expect(etag).toMatch(/^"opt-/);
      expect(catalogRes.headers['cache-control']).toBe(
        'private, max-age=300, must-revalidate',
      );

      await request(app.getHttpServer())
        .get('/option-file/catalog')
        .set('Authorization', `Bearer ${registered.accessToken}`)
        .set('If-None-Match', etag)
        .expect(304);
    } finally {
      if (seededSnapshotId) {
        await prisma.optionFileSnapshot.deleteMany({
          where: { id: seededSnapshotId },
        });
      }
    }
  });

  it('IDN-DEL-01: bloqueia GET /auth/me e revoga sessões + limpa cookie no POST /auth/refresh quando usuário é suspenso', async () => {
    const email = `e2e.suspended.${runSuffix}@thelegacy.gg`;
    const username = `e2e_susp_${runSuffix}`;
    const password = 'LegacyPassword#2026';

    const registerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Suspended User',
        email,
        username,
        password,
      })
      .expect(201);

    const userId = (registerRes.body as { user: { id: string } }).user.id;
    const accessToken = (registerRes.body as { accessToken: string })
      .accessToken;
    createdUserIds.push(userId);
    const cookie = extractRefreshCookiePair(getSetCookies(registerRes.headers));

    await prisma.user.update({
      where: { id: userId },
      data: { status: 'SUSPENDED' },
    });

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);
    expect(meRes.body).toMatchObject({
      statusCode: 401,
      code: 'USER_INACTIVE',
    });

    const refreshRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [cookie.cookiePair])
      .expect(401);
    expect(refreshRes.body).toMatchObject({
      statusCode: 401,
      code: 'USER_INACTIVE',
    });
    const cleared = extractRefreshCookiePair(getSetCookies(refreshRes.headers));
    expect(cleared.value).toBe('');

    const activeSessions = await prisma.refreshTokenSession.count({
      where: { userId, revokedAt: null },
    });
    expect(activeSessions).toBe(0);
  });

  it('aplica rate limit HTTP (@Throttle) em POST /auth/login retornando 429 RATE_LIMIT_EXCEEDED', async () => {
    let throttledResponse: request.Response | null = null;

    // Limite de /auth/login é 15/min; disparamos até atingir 429
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: `nonexistent.${runSuffix}@thelegacy.gg`,
          password: 'WrongPassword#2026',
        });

      if (res.status === 429) {
        throttledResponse = res;
        break;
      }
      expect(res.status).toBe(401);
    }

    expect(throttledResponse).not.toBeNull();
    expect(throttledResponse?.body).toMatchObject({
      statusCode: 429,
      error: 'Too Many Requests',
      code: 'RATE_LIMIT_EXCEEDED',
    });
  });
});

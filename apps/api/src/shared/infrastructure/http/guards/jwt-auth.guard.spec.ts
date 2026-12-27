import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { UnauthenticatedError } from 'src/shared/application/authorization/errors/unauthenticated.error';
import { InvalidAccessTokenError } from 'src/shared/application/authorization/errors/invalid-access-token.error';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { JwtAuthGuard } from './jwt-auth.guard';

function createContext(
  authorization?: string,
  contextType: 'http' | 'ws' | 'rpc' = 'http',
) {
  const request = {
    headers: authorization ? { authorization } : {},
  } as AuthenticatedRequest;

  const context = {
    getType: () => contextType,
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { context, request };
}

describe('JwtAuthGuard', () => {
  const getAllAndOverrideMock = jest.fn();
  const reflector = {
    getAllAndOverride: getAllAndOverrideMock,
  } as unknown as Reflector;

  const verifyAccessTokenMock = jest.fn();
  const authTokenProvider: AuthTokenProvider = {
    createAccessToken: jest.fn(),
    verifyAccessToken: verifyAccessTokenMock,
  };

  const guard = new JwtAuthGuard(reflector, authTokenProvider);

  beforeEach(() => {
    jest.clearAllMocks();
    getAllAndOverrideMock.mockReturnValue(false);
  });

  it('ignora contextos não-HTTP (ws/rpc) sem chamar switchToHttp', () => {
    const { context: wsContext } = createContext(undefined, 'ws');
    const { context: rpcContext } = createContext(undefined, 'rpc');

    expect(guard.canActivate(wsContext)).toBe(true);
    expect(guard.canActivate(rpcContext)).toBe(true);
    expect(verifyAccessTokenMock).not.toHaveBeenCalled();
  });

  it('permite rotas marcadas com @Public()', () => {
    getAllAndOverrideMock.mockReturnValue(true);
    const { context } = createContext();

    expect(guard.canActivate(context)).toBe(true);
    expect(verifyAccessTokenMock).not.toHaveBeenCalled();
  });

  it('rejeita requisição sem cabeçalho Authorization ou malformado com UNAUTHENTICATED', () => {
    expect(() => guard.canActivate(createContext().context)).toThrow(
      UnauthenticatedError,
    );
    expect(() =>
      guard.canActivate(createContext('Basic abc123').context),
    ).toThrow(UnauthenticatedError);
    expect(() => guard.canActivate(createContext('Bearer').context)).toThrow(
      UnauthenticatedError,
    );
    expect(() =>
      guard.canActivate(createContext('Bearer token extra-lixo').context),
    ).toThrow(UnauthenticatedError);
  });

  it('rejeita token expirado, com claims ausentes/em branco ou role inválida com INVALID_ACCESS_TOKEN', () => {
    verifyAccessTokenMock.mockImplementationOnce(() => {
      throw new Error('jwt expired');
    });
    expect(() =>
      guard.canActivate(createContext('Bearer expired-token').context),
    ).toThrow(InvalidAccessTokenError);

    verifyAccessTokenMock.mockReturnValueOnce({
      sub: 'user-123',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: 'SUPER_HACKER',
      sessionId: 'session-456',
    });
    expect(() =>
      guard.canActivate(createContext('Bearer bad-role-token').context),
    ).toThrow(InvalidAccessTokenError);

    verifyAccessTokenMock.mockReturnValueOnce({
      sub: '   ',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: 'USER',
      sessionId: 'session-456',
    });
    expect(() =>
      guard.canActivate(createContext('Bearer blank-sub-token').context),
    ).toThrow(InvalidAccessTokenError);

    verifyAccessTokenMock.mockReturnValueOnce({
      sub: 'user-123',
      role: 'USER',
    });
    expect(() =>
      guard.canActivate(createContext('Bearer incomplete-token').context),
    ).toThrow(InvalidAccessTokenError);
  });

  it('anexa request.user para role USER e ADMIN aceitando esquema bearer case-insensitive', () => {
    verifyAccessTokenMock.mockReturnValueOnce({
      sub: 'user-123',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: 'USER',
      sessionId: 'session-456',
    });

    const { context, request } = createContext('Bearer valid-token');

    expect(guard.canActivate(context)).toBe(true);
    expect(request.user).toEqual({
      id: 'user-123',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: 'USER',
      sessionId: 'session-456',
    });

    verifyAccessTokenMock.mockReturnValueOnce({
      sub: 'admin-1',
      email: 'admin@thelegacy.gg',
      name: 'Admin',
      username: 'admin',
      role: 'ADMIN',
      sessionId: 'session-admin',
    });

    const { context: adminCtx, request: adminReq } = createContext(
      '  bearer   admin-token  ',
    );
    expect(guard.canActivate(adminCtx)).toBe(true);
    expect(verifyAccessTokenMock).toHaveBeenLastCalledWith('admin-token');
    expect(adminReq.user?.role).toBe('ADMIN');
  });
});

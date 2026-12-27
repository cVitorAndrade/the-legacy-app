export interface TokenOptions {
  issuer?: string;
  audience?: string;
}

export abstract class TokenProvider {
  abstract sign<TPayload extends object>(
    payload: TPayload,
    secret: string,
    expiresIn: string | number,
    options?: TokenOptions,
  ): string;
  abstract verify<T = unknown>(
    token: string,
    secret: string,
    options?: TokenOptions,
  ): T;
}

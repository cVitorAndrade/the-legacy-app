export abstract class AuthTokenProvider {
  abstract createAccessToken<TPayload extends object>(
    payload: TPayload,
  ): string;
  abstract verifyAccessToken<TPayload extends object>(token: string): TPayload;
  abstract createRefreshToken<TPayload extends object>(
    payload: TPayload,
  ): string;
  abstract verifyRefreshToken<TPayload extends object>(token: string): TPayload;
}

export abstract class AuthTokenProvider {
  abstract createAccessToken<TPayload extends object>(
    payload: TPayload,
  ): string;
  abstract verifyAccessToken<TPayload extends object>(token: string): TPayload;
}

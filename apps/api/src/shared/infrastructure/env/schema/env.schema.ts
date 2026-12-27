import { isAbsolute } from 'path';
import { z } from 'zod';

export type CookieSameSite = 'lax' | 'strict' | 'none';
export type NodeEnv = 'development' | 'test' | 'production';

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidRedisUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'redis:' || parsed.protocol === 'rediss:';
  } catch {
    return false;
  }
}

export const envSchema = z
  .object({
    API_PORT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(65535),
    ),
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    DATABASE_URL: z.string().trim().min(1).url(),
    ACCESS_TOKEN_SECRET: z.string().trim().min(1),
    ACCESS_TOKEN_EXPIRES_IN_MS: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().positive(),
    ),
    REFRESH_TOKEN_EXPIRES_IN_MS: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().positive(),
    ),
    WEB_URL: z
      .string()
      .trim()
      .min(1)
      .url()
      .refine(isValidHttpUrl, 'WEB_URL deve usar esquema http ou https.'),
    OPT_STORAGE_DIR: z.string().trim().min(1).default('./uploads/opt'),
    REDIS_URL: z
      .string()
      .trim()
      .default('')
      .refine(
        (value) => value === '' || isValidRedisUrl(value),
        'REDIS_URL deve ser uma URL redis:// ou rediss:// válida.',
      ),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_DOMAIN: z.string().trim().default(''),
    CORS_ORIGINS: z.string().trim().default(''),
    TRUST_PROXY: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(0).max(10).optional(),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== 'test' && data.ACCESS_TOKEN_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_small,
        minimum: 32,
        origin: 'string',
        inclusive: true,
        path: ['ACCESS_TOKEN_SECRET'],
        message:
          'ACCESS_TOKEN_SECRET deve ter pelo menos 32 caracteres fora do ambiente de teste.',
      });
    }

    if (data.NODE_ENV === 'production' && !isAbsolute(data.OPT_STORAGE_DIR)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OPT_STORAGE_DIR'],
        message:
          'OPT_STORAGE_DIR deve ser um caminho absoluto em ambiente de produção.',
      });
    }

    if (data.CORS_ORIGINS.length > 0) {
      const origins = data.CORS_ORIGINS.split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);

      if (origins.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGINS'],
          message:
            'CORS_ORIGINS deve conter ao menos uma origem válida separada por vírgula.',
        });
      }

      for (const origin of origins) {
        if (!isValidHttpUrl(origin)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CORS_ORIGINS'],
            message: `Origem CORS inválida: "${origin}".`,
          });
        }
      }
    }
  });

export type EnvVariables = z.infer<typeof envSchema>;

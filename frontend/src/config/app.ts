import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().url().optional().or(z.literal('')),
  VITE_TIMEZONE: z.string().min(1).optional(),
  VITE_APP_ENV: z.enum(['development', 'staging', 'production']).optional(),
});

const parsed = envSchema.safeParse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  VITE_TIMEZONE: import.meta.env.VITE_TIMEZONE,
  VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
});

const safeEnv = parsed.success ? parsed.data : {};

export const APP_CONFIG = {
  apiBaseUrl: safeEnv.VITE_API_BASE_URL || '',
  isApiConfigured: Boolean(safeEnv.VITE_API_BASE_URL),
  timezone: safeEnv.VITE_TIMEZONE || 'Asia/Kolkata',
  environment: safeEnv.VITE_APP_ENV || (import.meta.env.DEV ? 'development' : 'production'),
  isDev: import.meta.env.DEV,
  apiTimeoutMs: 15000,
  defaultPageSize: 10,
  pageSizeOptions: [10, 20, 50] as const,
} as const;

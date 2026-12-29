import axios, { AxiosError, type AxiosInstance } from 'axios';
import { APP_CONFIG } from '@/config/app';
import type { ApiErrorResponse } from '@/types/common';

export function normalizeApiError(error: unknown): ApiErrorResponse {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string[]>;
      error?: {
        code?: string;
        message?: string;
        details?: unknown;
      };
    }>;
    const data = axiosErr.response?.data;
    const nestedError = data?.error;
    const fieldErrors =
      data?.fieldErrors ??
      (Array.isArray(nestedError?.details)
        ? (nestedError.details as Array<{ path?: string; message?: string }>).reduce<
            Record<string, string[]>
          >((acc, issue) => {
            if (issue?.path && issue?.message) {
              acc[issue.path] = [...(acc[issue.path] ?? []), issue.message];
            }
            return acc;
          }, {})
        : undefined);

    return {
      status: axiosErr.response?.status ?? 0,
      code: nestedError?.code ?? data?.code ?? axiosErr.code ?? 'NETWORK_ERROR',
      message:
        nestedError?.message ??
        data?.message ??
        axiosErr.message ??
        'Unable to reach the server. Please try again.',
      fieldErrors: fieldErrors && Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
      details: nestedError?.details,
    };
  }

  return {
    status: 0,
    code: 'UNKNOWN_ERROR',
    message: error instanceof Error ? error.message : 'An unexpected error occurred.',
  };
}

/**
 * Centralized Axios API client.
 * Does NOT make any requests on application startup.
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: APP_CONFIG.apiBaseUrl || undefined,
  timeout: APP_CONFIG.apiTimeoutMs,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeApiError(error)),
);

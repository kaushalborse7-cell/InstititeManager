import axios, { AxiosError, type AxiosInstance } from 'axios';
import { APP_CONFIG } from '@/config/app';
import type { ApiErrorResponse } from '@/types/common';

export function normalizeApiError(error: unknown): ApiErrorResponse {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string[]>;
    }>;
    return {
      status: axiosErr.response?.status ?? 0,
      code: axiosErr.response?.data?.code ?? axiosErr.code ?? 'NETWORK_ERROR',
      message:
        axiosErr.response?.data?.message ??
        axiosErr.message ??
        'Unable to reach the server. Please try again.',
      fieldErrors: axiosErr.response?.data?.fieldErrors,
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

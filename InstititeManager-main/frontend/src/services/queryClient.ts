import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 10,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

/**
 * Shared query key convention for future backend modules.
 * Usage: queryKeys.module('students').list(filters)
 */
export const queryKeys = {
  all: ['ims'] as const,
  module: (moduleName: string) => ({
    all: ['ims', moduleName] as const,
    lists: () => ['ims', moduleName, 'list'] as const,
    list: (filters?: Record<string, unknown>) => ['ims', moduleName, 'list', filters ?? {}] as const,
    details: () => ['ims', moduleName, 'detail'] as const,
    detail: (id: string) => ['ims', moduleName, 'detail', id] as const,
    summary: (params?: Record<string, unknown>) =>
      ['ims', moduleName, 'summary', params ?? {}] as const,
  }),
};

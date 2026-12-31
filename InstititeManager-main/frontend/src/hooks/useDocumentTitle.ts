import { useEffect } from 'react';
import { BRANDING_CONFIG } from '@/config/branding';

export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title
      ? `${title} — ${BRANDING_CONFIG.browserTitle}`
      : BRANDING_CONFIG.browserTitle;
  }, [title]);
}

export interface BrandingConfig {
  applicationName: string;
  instituteName: string;
  instituteShortName: string;
  logoUrl: string | null;
  faviconUrl: string;
  browserTitle: string;
  primaryColor: string;
  supportEmail: string;
  supportPhone: string;
  applicationVersion: string;
  developerCredit: string;
  defaultAcademicYear: string;
}

/**
 * Central dynamic branding configuration.
 * Update values here to rebrand the entire application consistently.
 */
export const BRANDING_CONFIG: BrandingConfig = {
  applicationName: 'Institute Management System',
  instituteName: 'Your Institute',
  instituteShortName: 'YI',
  logoUrl: null,
  faviconUrl: '/favicon.svg',
  browserTitle: 'Institute Management System',
  primaryColor: '#176B57',
  supportEmail: 'support@yourinstitute.example',
  supportPhone: '+91 — — — — —',
  applicationVersion: 'v0.1.0',
  developerCredit: 'V9 Technologies',
  defaultAcademicYear: '2026–27',
};

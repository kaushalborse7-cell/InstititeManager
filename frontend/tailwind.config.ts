import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        border: 'var(--color-border)',
        divider: 'var(--color-divider)',
        input: 'var(--color-border)',
        ring: 'var(--color-primary)',
        background: 'var(--color-app-bg)',
        foreground: 'var(--color-text-primary)',
        surface: {
          DEFAULT: 'var(--color-card-bg)',
          sidebar: 'var(--color-sidebar-bg)',
          header: 'var(--color-header-bg)',
          subtle: 'var(--color-surface-subtle)',
        },
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          soft: 'var(--color-primary-soft)',
          foreground: '#FFFFFF',
        },
        secondary: {
          DEFAULT: 'var(--color-surface-subtle)',
          foreground: 'var(--color-text-primary)',
        },
        muted: {
          DEFAULT: 'var(--color-surface-subtle)',
          foreground: 'var(--color-text-muted)',
        },
        accent: {
          DEFAULT: 'var(--color-primary-soft)',
          foreground: 'var(--color-primary)',
        },
        text: {
          primary: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)',
        },
        success: {
          DEFAULT: 'var(--color-success)',
          soft: 'var(--color-light-green)',
          foreground: '#0E6B4B',
        },
        warning: {
          DEFAULT: 'var(--color-warning)',
          soft: 'var(--color-light-orange)',
          foreground: '#9A5204',
        },
        danger: {
          DEFAULT: 'var(--color-danger)',
          soft: 'var(--color-light-red)',
          foreground: '#A91F2D',
        },
        destructive: {
          DEFAULT: 'var(--color-danger)',
          foreground: '#FFFFFF',
        },
        info: {
          DEFAULT: 'var(--color-info)',
          soft: 'var(--color-light-blue)',
          foreground: '#1D4ED8',
        },
        purple: {
          DEFAULT: 'var(--color-purple)',
          soft: 'var(--color-light-purple)',
          foreground: '#6D28D9',
        },
        cyan: {
          DEFAULT: 'var(--color-cyan)',
          soft: 'var(--color-light-cyan)',
          foreground: '#0F766E',
        },
      },
      borderRadius: {
        card: '12px',
        control: '8px',
        lg: '12px',
        md: '8px',
        sm: '6px',
      },
      spacing: {
        sidebar: 'var(--sidebar-width)',
        'sidebar-collapsed': 'var(--sidebar-collapsed-width)',
        header: 'var(--header-height)',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(16, 24, 40, 0.03)',
        dropdown: '0 8px 24px -4px rgba(16, 24, 40, 0.08), 0 2px 6px -1px rgba(16, 24, 40, 0.04)',
      },
      fontSize: {
        'page-title': ['22px', { lineHeight: '30px', fontWeight: '600' }],
        'section-title': ['16px', { lineHeight: '24px', fontWeight: '600' }],
        'card-title': ['14px', { lineHeight: '20px', fontWeight: '600' }],
        'body-default': ['14px', { lineHeight: '21px', fontWeight: '400' }],
        'table-cell': ['13px', { lineHeight: '19px', fontWeight: '400' }],
        'sidebar-item': ['14px', { lineHeight: '20px', fontWeight: '500' }],
        'form-label': ['13px', { lineHeight: '18px', fontWeight: '500' }],
        'helper-text': ['12px', { lineHeight: '17px', fontWeight: '400' }],
        kpi: ['26px', { lineHeight: '32px', fontWeight: '600' }],
        'group-label': ['11px', { lineHeight: '16px', fontWeight: '500' }],
      },
    },
  },
  plugins: [animate],
};

export default config;

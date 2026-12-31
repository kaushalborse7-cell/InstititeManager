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
          tableHeader: 'var(--color-table-header-bg)',
        },
        primary: {
          DEFAULT: 'var(--color-primary)',
          dark: 'var(--color-primary-dark)',
          hover: 'var(--color-primary-hover)',
          light: 'var(--color-primary-light)',
          soft: 'var(--color-primary-light)',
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
          foreground: '#0D5141',
        },
        warning: {
          DEFAULT: 'var(--color-warning)',
          soft: 'var(--color-light-orange)',
          foreground: '#854D0E',
        },
        danger: {
          DEFAULT: 'var(--color-danger)',
          soft: 'var(--color-light-red)',
          foreground: '#991B1B',
        },
        destructive: {
          DEFAULT: 'var(--color-danger)',
          foreground: '#FFFFFF',
        },
        info: {
          DEFAULT: 'var(--color-info)',
          soft: 'var(--color-light-blue)',
          foreground: '#0D5141',
        },
        purple: {
          DEFAULT: 'var(--color-purple)',
          soft: 'var(--color-light-purple)',
          foreground: '#4A3A75',
        },
        cyan: {
          DEFAULT: 'var(--color-cyan)',
          soft: 'var(--color-light-cyan)',
          foreground: '#0D5141',
        },
      },
      borderRadius: {
        card: '14px',
        table: '15px',
        control: '10px',
        lg: '14px',
        md: '10px',
        sm: '6px',
      },
      spacing: {
        sidebar: 'var(--sidebar-width)',
        'sidebar-collapsed': 'var(--sidebar-collapsed-width)',
        header: 'var(--header-height)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        dropdown: 'var(--shadow-dropdown)',
        drawer: 'var(--shadow-drawer)',
        'btn-primary': 'var(--shadow-btn-primary)',
        'btn-primary-hover': 'var(--shadow-btn-primary-hover)',
      },
      fontSize: {
        'page-title': ['22px', { lineHeight: '30px', fontWeight: '600' }],
        'section-title': ['16px', { lineHeight: '24px', fontWeight: '600' }],
        'card-title': ['14px', { lineHeight: '20px', fontWeight: '600' }],
        'body-default': ['14px', { lineHeight: '21px', fontWeight: '400' }],
        'table-cell': ['14px', { lineHeight: '20px', fontWeight: '400' }],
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

import { createTheme } from '@mantine/core';

export const theme = createTheme({
  primaryColor: 'indigo',
  defaultRadius: 'md',
  fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  headings: { fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', fontWeight: '700' },
  components: {
    Card: { defaultProps: { withBorder: true, radius: 'lg', padding: 'lg' }, classNames: { root: 'tile' } },
    Paper: { defaultProps: { radius: 'md' } },
    Button: { defaultProps: { radius: 'md' } },
    AppShell: { classNames: { header: 'glass-bar', navbar: 'glass-bar', footer: 'glass-bar' } },
    RingProgress: { defaultProps: { transitionDuration: 500 } }
  }
});

/* fundo: base neutra (o gradiente fica no body::before, em globals.css) */
export const cssVariablesResolver = () => ({
  variables: {},
  light: { '--mantine-color-body': '#f3f5fb' },
  dark: { '--mantine-color-body': '#07090f' }
});

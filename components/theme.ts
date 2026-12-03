import { createTheme } from '@mantine/core';

export const theme = createTheme({
  primaryColor: 'indigo',
  defaultRadius: 'md',
  fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  headings: { fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', fontWeight: '700' },
  components: {
    Card: { defaultProps: { withBorder: true, radius: 'lg', padding: 'lg' }, classNames: { root: 'tile' } },
    Paper: { defaultProps: { radius: 'md' } },
    Button: { defaultProps: { radius: 'md' } }
  }
});

/* fundo neutro: gray.0 no claro e dark.8 no escuro */
export const cssVariablesResolver = () => ({
  variables: {},
  light: { '--mantine-color-body': 'var(--mantine-color-gray-0)' },
  dark: { '--mantine-color-body': 'var(--mantine-color-dark-8)' }
});

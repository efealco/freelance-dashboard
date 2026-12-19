import { createTheme } from '@mui/material/styles';

/** Light and dark palettes via MUI CSS variables. The toggle lives in the app header. */
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#1d4ed8' },
        background: { default: '#f5f7fb', paper: '#ffffff' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#8ab4ff' },
        background: { default: '#0b1020', paper: '#141b2d' },
      },
    },
  },
  shape: { borderRadius: 10 },
});

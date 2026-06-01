import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import App from './App';
import { AuthProvider } from './contexts/AuthContext';

// Apollo HealthAxis Brand Colors
// Primary navy: #1d2b6b (matches Apollo wordmark)
// Sky blue:     #25a9e0 (from logo icon — accent)
// Orange spark: #f59c1a (from logo icon — highlight)

const theme = createTheme({
  palette: {
    primary: { main: '#1d2b6b', light: '#3d4fa0', dark: '#141d4a' },
    secondary: { main: '#25a9e0', light: '#5ec3eb', dark: '#1a82b0' },
    background: { default: '#f4f6f8', paper: '#ffffff' },
    error: { main: '#d32f2f' },
    warning: { main: '#f59c1a' },
    success: { main: '#2e7d32' },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica Neue", sans-serif',
    h5: { fontWeight: 800 },
    h6: { fontWeight: 700 },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: {
      styleOverrides: {
        containedPrimary: {
          background: 'linear-gradient(135deg, #1d2b6b 0%, #3d4fa0 100%)',
          '&:hover': { background: 'linear-gradient(135deg, #141d4a 0%, #1d2b6b 100%)' },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        colorPrimary: { backgroundColor: '#1d2b6b' },
      },
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);

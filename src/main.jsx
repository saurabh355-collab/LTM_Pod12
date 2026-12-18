import React from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import App from './App.jsx';
import './styles.css';

const theme = createTheme({
  palette: {
    primary: { main: '#4658d8', dark: '#3545bc', light: '#eef0ff' },
    success: { main: '#16845b' }, warning: { main: '#c27b12' }, error: { main: '#d34c52' },
    background: { default: '#f5f7fa', paper: '#fff' },
    text: { primary: '#1e293b', secondary: '#64748b' },
  },
  typography: {
    fontFamily: 'DM Sans, sans-serif',
    h1: { fontFamily: 'Manrope, sans-serif', fontWeight: 800 },
    h2: { fontFamily: 'Manrope, sans-serif', fontWeight: 800 },
    h3: { fontFamily: 'Manrope, sans-serif', fontWeight: 800 },
    h4: { fontFamily: 'Manrope, sans-serif', fontWeight: 800 },
    h5: { fontFamily: 'Manrope, sans-serif', fontWeight: 800 },
    h6: { fontFamily: 'Manrope, sans-serif', fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiCard: { styleOverrides: { root: { border: '1px solid #e8edf3', boxShadow: '0 4px 18px rgba(24,39,75,.045)' } } },
    MuiButton: { styleOverrides: { root: { borderRadius: 10, boxShadow: 'none' } } },
  },
});

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}><CssBaseline /><App /></ThemeProvider>
  </React.StrictMode>,
);
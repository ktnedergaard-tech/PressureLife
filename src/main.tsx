import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ThemeProvider } from '@/lib/theme';
import { I18nProvider } from '@/lib/i18n';
import { AuthProvider } from '@/auth/AuthProvider';
import App from './App';
import './index.css';

// Fejler en gemning, får brugeren altid besked (før fejlede det lydløst).
const saveFailed = (e: unknown) => {
  const da = (navigator.language || 'da').startsWith('da');
  const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  alert(`${da ? 'Kunne ikke gemme' : 'Could not save'}: ${msg}`);
};
const qc = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
  mutationCache: new MutationCache({ onError: saveFailed }),
});
// mutateAsync-kald uden try/catch skal ikke give ekstra fejl i konsollen – beskeden er allerede vist.
window.addEventListener('unhandledrejection', (ev) => { if (ev.reason && typeof ev.reason === 'object' && 'code' in ev.reason) ev.preventDefault(); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <I18nProvider>
        <QueryClientProvider client={qc}>
          <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <AuthProvider>
              <ErrorBoundary>
                <App />
              </ErrorBoundary>
            </AuthProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </I18nProvider>
    </ThemeProvider>
  </StrictMode>,
);

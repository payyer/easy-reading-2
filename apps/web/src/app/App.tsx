import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { SessionBootstrap } from '@/features/auth/auth-ui';
import { MainLayout } from '@/layouts/MainLayout';
import { client } from './query-client';
import { AppRoutes } from './routes';
export default function App() {
  return (
    <QueryClientProvider client={client}>
      <SessionBootstrap />
      <BrowserRouter>
        <MainLayout>
          <AppRoutes />
        </MainLayout>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

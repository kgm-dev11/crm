import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from '@/context/ToastContext';
import { AuthProvider } from '@/context/AuthContext';
import { CrmProvider } from '@/context/CrmContext';
import { AppRoutes } from '@/routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CrmProvider>
            <AppRoutes />
          </CrmProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

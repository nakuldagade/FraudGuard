import { RouterProvider, type RouterProviderProps } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { ToastProvider } from './components/ui/Toasts';

export default function App({ router }: { router: RouterProviderProps['router'] }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </AuthProvider>
  );
}

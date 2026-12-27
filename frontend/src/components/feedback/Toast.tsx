import { Toaster as SonnerToaster, toast } from 'sonner';

export function AppToaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      richColors={false}
      toastOptions={{
        style: {
          fontFamily: 'Inter, system-ui, sans-serif',
          borderRadius: '10px',
          border: '1px solid #E8ECEF',
          boxShadow: '0 8px 24px -4px rgba(16, 24, 40, 0.08)',
          color: '#161B22',
          background: '#FFFFFF',
          fontSize: '13px',
        },
      }}
    />
  );
}

export { toast };

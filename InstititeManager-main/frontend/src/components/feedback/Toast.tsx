import { Toaster as SonnerToaster, toast } from 'sonner';

export function AppToaster() {
  return (
    <SonnerToaster
      position="top-right"
      offset="76px"
      mobileOffset="72px"
      closeButton
      visibleToasts={4}
      duration={4500}
      richColors={false}
      toastOptions={{
        classNames: {
          toast: 'ims-toast',
          error: 'ims-toast ims-toast-error',
          success: 'ims-toast ims-toast-success',
          warning: 'ims-toast ims-toast-warning',
          info: 'ims-toast ims-toast-info',
          title: 'font-semibold text-[13px] leading-5',
          description: 'text-[12px] leading-4 opacity-90 mt-0.5',
          closeButton:
            '!border-border !bg-white/90 !text-text-secondary hover:!text-text-primary',
        },
      }}
    />
  );
}

export { toast };

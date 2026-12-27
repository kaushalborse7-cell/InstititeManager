import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ArrowRight, GraduationCap, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { FormField } from '@/components/forms/FormField';
import { PasswordInput } from '@/components/forms/PasswordInput';
import { InlineAlert } from '@/components/feedback/Alerts';
import { APP_CONFIG } from '@/config/app';
import { BRANDING_CONFIG } from '@/config/branding';
import { ROLE_HOME_ROUTES, type UserRole } from '@/config/permissions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuthStore } from '@/store/useAuthStore';

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Please enter your email or username.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  useDocumentTitle('Sign in');
  const navigate = useNavigate();
  const enterDevelopmentPreview = useAuthStore((s) => s.enterDevelopmentPreview);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [showForgotInfo, setShowForgotInfo] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
      rememberMe: false,
    },
  });

  const rememberMe = watch('rememberMe');

  const onSubmit = async (_values: LoginFormValues) => {
    setAuthError(null);
    // Simulate brief async feedback; never grants fake authentication
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    setAuthError(
      APP_CONFIG.isApiConfigured
        ? 'Authentication endpoint is not active yet. Please try again after Phase 2 backend setup.'
        : 'Backend authentication is not configured yet. Real sign-in will be enabled in Phase 2.',
    );
  };

  const handleDevPreview = (role: UserRole) => {
    if (!APP_CONFIG.isDev) return;
    enterDevelopmentPreview(role);
    navigate(ROLE_HOME_ROUTES[role]);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-[420px]">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          {BRANDING_CONFIG.logoUrl ? (
            <img
              src={BRANDING_CONFIG.logoUrl}
              alt={BRANDING_CONFIG.instituteName}
              className="mb-3 h-11 w-11 rounded-card object-contain"
            />
          ) : (
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-card bg-primary text-white shadow-card">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <h1 className="text-[20px] font-semibold leading-7 text-text-primary">
            {BRANDING_CONFIG.instituteName}
          </h1>
          <p className="mt-0.5 text-[13px] text-text-muted">{BRANDING_CONFIG.applicationName}</p>
        </div>

        {/* Sign-in Card */}
        <Card className="p-6">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-text-primary">Welcome back</h2>
            <p className="mt-1 text-[13px] text-text-secondary">
              Sign in with your institute account to continue.
            </p>
          </div>

          {authError && (
            <InlineAlert variant="danger" className="mb-4">
              {authError}
            </InlineAlert>
          )}

          {showForgotInfo && (
            <InlineAlert variant="info" className="mb-4">
              Password recovery will be connected to backend auth in Phase 2. For now, contact your
              institute administrator.
            </InlineAlert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormField
              id="login-identifier"
              label="Email or Username"
              required
              error={errors.identifier?.message}
            >
              <Input
                id="login-identifier"
                type="text"
                autoComplete="username"
                placeholder="Enter your email or username"
                hasError={Boolean(errors.identifier)}
                {...register('identifier')}
              />
            </FormField>

            <FormField
              id="login-password"
              label="Password"
              required
              error={errors.password?.message}
            >
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Enter your password"
                hasError={Boolean(errors.password)}
                {...register('password')}
              />
            </FormField>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="login-remember"
                  checked={Boolean(rememberMe)}
                  onCheckedChange={(checked) => setValue('rememberMe', checked === true)}
                />
                <Label
                  htmlFor="login-remember"
                  className="cursor-pointer font-normal text-text-secondary"
                >
                  Remember me
                </Label>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotInfo((prev) => !prev)}
                className="text-[13px] font-medium text-primary hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <Button
              type="submit"
              className="w-full"
              isLoading={isSubmitting}
              loadingText="Signing in..."
            >
              Sign in
            </Button>
          </form>

          {/* Strictly development-only preview launcher */}
          {import.meta.env.DEV && (
            <div className="mt-6 border-t border-divider pt-5">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-warning-foreground">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                <span>Development Preview Only (excluded from production)</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDevPreview('ADMIN')}
                  className="justify-between"
                >
                  <span>Admin</span>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDevPreview('TEACHER')}
                  className="justify-between"
                >
                  <span>Teacher</span>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDevPreview('STUDENT')}
                  className="justify-between"
                >
                  <span>Student</span>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-2.5 text-[11px] leading-4 text-text-muted">
                Opens role layouts for local UI review only. Never grants access to protected data.
              </p>
            </div>
          )}
        </Card>

        {/* Minimal Footer */}
        <p className="mt-6 text-center text-xs text-text-muted">
          {BRANDING_CONFIG.applicationName} {BRANDING_CONFIG.applicationVersion} · Developed by{' '}
          {BRANDING_CONFIG.developerCredit}
        </p>
      </div>
    </div>
  );
}

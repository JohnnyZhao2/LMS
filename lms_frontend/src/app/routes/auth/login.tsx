import { LoginForm } from '@/features/auth/components/login-form';
import { AuthLayout } from '@/app/layouts/auth-layout';
import { AuthLayout2027 } from '@/app/layouts/auth-layout-2027';
import { Spinner } from '@/components/ui/spinner';
import { config, type LoginTheme } from '@/config/app-config';
import { resolveSafeRedirect } from '@/config/routes';
import { useAuth } from '@/lib/auth';
import { Navigate, useSearchParams } from 'react-router-dom';

/**
 * 登录页面
 * 并存支持 2027 丁未羊年主题与经典书院风，可通过 VITE_LOGIN_THEME 或 ?theme=classic|2027 切换
 */
export const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const callbackCode = searchParams.get('code');
  const redirectTarget = resolveSafeRedirect(searchParams.get('redirect'));
  const themeParam = searchParams.get('theme');
  const activeTheme: LoginTheme =
    themeParam === 'classic' || themeParam === '2027' ? themeParam : config.loginTheme;

  if (!callbackCode && isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!callbackCode && isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  return (
    <div className="min-h-screen w-full relative auth-page-scope">
      {activeTheme === '2027' ? (
        <AuthLayout2027 title="登录" description="2027 丁未羊年 · 岁启新程">
          <LoginForm compact />
        </AuthLayout2027>
      ) : (
        <AuthLayout title="欢迎回来" description="请登录您的账号以继续">
          <LoginForm />
        </AuthLayout>
      )}
    </div>
  );
};

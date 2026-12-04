import { useNavigate } from 'react-router-dom';
import { useHomePath } from '@/app/navigation/use-role-menu';
import { config } from '@/config/app-config';
import { cn } from '@/lib/utils';

interface BrandMarkProps {
  compact?: boolean;
  onNavigate?: () => void;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false, onNavigate }) => {
  const navigate = useNavigate();
  const homePath = useHomePath();

  const handleClick = () => {
    navigate(homePath);
    onNavigate?.();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="返回首页"
      className={cn(
        'flex items-center rounded-lg px-1 py-1 text-left transition-opacity hover:opacity-80',
        compact ? 'justify-center' : 'gap-2.5',
      )}
    >
      <img src="/logo.svg" alt={config.appName} className="h-6 w-6 shrink-0 object-contain" />
      {!compact && (
        <span aria-label="LMS" className="flex items-end whitespace-nowrap">
          <span
            className="text-[20px] font-semibold leading-none tracking-[-0.02em] text-slate-900"
            style={{
              fontFamily: '"Avenir Next", "Helvetica Neue", var(--theme-font-heading)',
            }}
          >
            LMS
          </span>
        </span>
      )}
    </button>
  );
};

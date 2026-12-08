import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useReactiveGlass } from './useReactiveGlass';

type GlassButtonVariant = 'glass' | 'primary' | 'subtle' | 'danger';
type GlassButtonSize = 'sm' | 'md' | 'icon';

interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  active?: boolean;
}

const SIZE_CLASSES: Record<GlassButtonSize, string> = {
  sm: 'h-9 px-3 text-xs gap-1.5 rounded-[var(--radius-pill)]',
  md: 'h-10 px-4 text-sm gap-2 rounded-[var(--radius-pill)]',
  icon: 'h-10 w-10 p-0 justify-center rounded-[var(--radius-pill)]',
};

export function GlassButton({
  children,
  variant = 'glass',
  size = 'md',
  active = false,
  className = '',
  type = 'button',
  onPointerMove,
  onPointerEnter,
  onPointerLeave,
  ...rest
}: GlassButtonProps) {
  const isGlass = variant === 'glass';
  const { ref, glassHandlers } = useReactiveGlass<HTMLButtonElement>(isGlass || variant === 'primary');

  const variantClasses =
    variant === 'primary'
      ? 'bg-accent text-white hover:bg-accent-hover border border-transparent shadow-sm liquid-glass-interactive'
      : variant === 'danger'
        ? 'bg-status-reported-bg text-status-reported border border-status-reported/30 hover:bg-status-reported/20 liquid-glass-interactive'
        : variant === 'subtle'
          ? 'bg-surface text-text border border-hairline hover:border-text/25 liquid-glass-interactive'
          : active
            ? 'liquid-glass liquid-glass-interactive !bg-accent !text-white !border-accent'
            : 'liquid-glass liquid-glass-interactive text-text hover:border-text/25';

  return (
    <button
      ref={ref}
      type={type}
      onPointerMove={(e) => {
        glassHandlers.onPointerMove(e);
        onPointerMove?.(e);
      }}
      onPointerEnter={(e) => {
        glassHandlers.onPointerEnter(e);
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        glassHandlers.onPointerLeave();
        onPointerLeave?.(e);
      }}
      className={`inline-flex items-center font-medium whitespace-nowrap shrink-0 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-45 disabled:cursor-not-allowed ${SIZE_CLASSES[size]} ${variantClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

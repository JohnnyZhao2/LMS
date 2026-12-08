import * as React from 'react';
import { cn } from '@/lib/utils';

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const PageShell = React.forwardRef<HTMLDivElement, PageContainerProps>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('flex w-full min-h-0 flex-col gap-8', className)} {...props}>
      {children}
    </div>
  ),
);

PageShell.displayName = 'PageShell';

export const PageFillShell = React.forwardRef<HTMLDivElement, PageContainerProps>(
  ({ children, className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'grid w-full min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-8 pb-4',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  ),
);

PageFillShell.displayName = 'PageFillShell';

interface ViewportConstraintOptions {
  bottomGap?: number;
  minHeight?: number;
  desktopBreakpoint?: number;
  fixedHeight?: boolean;
}

const useViewportConstraint = ({
  bottomGap = 40,
  minHeight = 520,
  desktopBreakpoint = 1280,
  fixedHeight = false,
}: ViewportConstraintOptions) => {
  const elementRef = React.useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = React.useState<number | null>(null);

  const updateHeight = React.useCallback(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const node = elementRef.current;
    if (!node || window.innerWidth < desktopBreakpoint) {
      setHeight(null);
      return;
    }

    // getBoundingClientRect 相对布局视口；visualViewport 可能有 offsetTop 偏移
    const top = node.getBoundingClientRect().top;
    const visualViewport = window.visualViewport;
    const viewportBottom = visualViewport
      ? visualViewport.offsetTop + visualViewport.height
      : window.innerHeight;
    const availableHeight = Math.floor(viewportBottom - top - bottomGap);
    setHeight(Math.max(minHeight, availableHeight));
  }, [bottomGap, desktopBreakpoint, minHeight]);

  React.useLayoutEffect(() => {
    updateHeight();
  }, [updateHeight]);

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    let frameId = 0;

    const scheduleUpdate = () => {
      cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(updateHeight);
    };

    scheduleUpdate();
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', scheduleUpdate, { passive: true });

    const visualViewport = window.visualViewport;
    visualViewport?.addEventListener('resize', scheduleUpdate);
    visualViewport?.addEventListener('scroll', scheduleUpdate);

    // 只观察父级与根节点，避免监听自身 height 形成反馈环
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    const parent = elementRef.current?.parentElement;
    if (parent) {
      resizeObserver.observe(parent);
    }
    resizeObserver.observe(document.documentElement);

    // 监听父级子节点变化（兄弟增删会影响自身在 grid/flex 中的位置）
    const mutationObserver = new MutationObserver(scheduleUpdate);
    if (parent) {
      mutationObserver.observe(parent, { childList: true });
    }

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate);
      visualViewport?.removeEventListener('resize', scheduleUpdate);
      visualViewport?.removeEventListener('scroll', scheduleUpdate);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [updateHeight]);

  const style =
    height === null
      ? undefined
      : fixedHeight
        ? { height: `${height}px` }
        : { maxHeight: `${height}px` };

  return { elementRef, style };
};

interface PageViewportProps
  extends React.HTMLAttributes<HTMLDivElement>, ViewportConstraintOptions {}

export const EditorPageShell = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex min-h-0 flex-1 flex-col gap-2 overflow-hidden bg-muted/20 py-2', className)}
    {...props}
  />
));

EditorPageShell.displayName = 'EditorPageShell';

interface PageConstrainedSurfaceProps extends PageViewportProps {
  fixedHeight?: boolean;
  baseClassName: string;
}

const PageConstrainedSurface = React.forwardRef<HTMLDivElement, PageConstrainedSurfaceProps>(
  (
    {
      className,
      style,
      bottomGap,
      minHeight,
      desktopBreakpoint,
      fixedHeight,
      baseClassName,
      ...props
    },
    ref,
  ) => {
    const { elementRef, style: constrainedStyle } = useViewportConstraint({
      bottomGap,
      minHeight,
      desktopBreakpoint,
      fixedHeight,
    });

    return (
      <div
        ref={(node) => {
          elementRef.current = node;
          if (typeof ref === 'function') {
            ref(node);
          } else if (ref) {
            ref.current = node;
          }
        }}
        className={cn(baseClassName, className)}
        style={{ ...constrainedStyle, ...style }}
        {...props}
      />
    );
  },
);

PageConstrainedSurface.displayName = 'PageConstrainedSurface';

export const PageViewport = React.forwardRef<HTMLDivElement, PageViewportProps>((props, ref) => (
  <PageConstrainedSurface
    ref={ref}
    baseClassName="flex w-full min-h-0 max-h-full self-start flex-col overflow-hidden"
    {...props}
  />
));

PageViewport.displayName = 'PageViewport';

export const PageWorkbench = React.forwardRef<HTMLDivElement, PageViewportProps>((props, ref) => (
  <PageConstrainedSurface
    ref={ref}
    fixedHeight
    baseClassName="flex h-full w-full min-h-0 flex-col overflow-hidden"
    {...props}
  />
));

PageWorkbench.displayName = 'PageWorkbench';

export const PageSplit = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('grid min-h-0 items-stretch gap-6', className)} {...props} />
  ),
);

PageSplit.displayName = 'PageSplit';

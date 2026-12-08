/* eslint-disable react-refresh/only-export-components */
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-semibold tracking-normal transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 active:scale-[0.98] active:translate-y-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-white shadow-sm hover:shadow-md hover:bg-primary-hover',
        destructive: 'bg-destructive text-white shadow-sm hover:shadow-md hover:bg-destructive',
        outline:
          'border border-border bg-card text-foreground shadow-surface hover:border-foreground/20 hover:bg-muted/50',
        secondary: 'bg-muted text-foreground hover:bg-muted-hover hover:shadow-sm',
        ghost: 'text-foreground hover:bg-muted hover:text-foreground',
        link: 'bg-transparent text-text-muted shadow-none hover:text-foreground',
      },
      size: {
        default: 'h-[2.375rem] px-6 py-2 text-[15px] rounded-lg [&_svg]:size-4',
        sm: 'h-[2.125rem] px-5 text-sm rounded-lg [&_svg]:size-4',
        lg: 'h-[2.625rem] px-7 text-base rounded-lg [&_svg]:size-5',
        icon: 'h-[2.375rem] w-[2.375rem] rounded-lg',
        xs: 'h-7 px-2.5 text-xs rounded-md',
        'icon-xs': 'h-6 w-6 rounded-md p-0',
        'icon-sm': 'h-7 w-7 rounded-md p-0',
        none: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }), 'theme-button')}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };

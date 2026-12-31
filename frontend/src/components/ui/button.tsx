import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium transition-[background-color,box-shadow,filter,transform] duration-200 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bg-gradient-brand text-white shadow-action hover:brightness-105",
        secondary: "bg-surface-muted text-foreground hover:bg-border/60",
        outline: "border border-control bg-surface text-foreground hover:bg-surface-muted",
        danger: "bg-danger text-white hover:brightness-105 dark:text-background",
        ghost: "hover:bg-surface-muted",
        accent: "bg-gradient-brand text-white shadow-action hover:brightness-105",
      },
      size: {
        default: "min-h-10 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "min-h-11 rounded-xl px-5",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { pressEffect } from "@/lib/animation";

type Variant = "primary" | "secondary" | "ghost" | "icon";
type Size = "sm" | "md";

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    size?: Size;
    icon?: ReactNode;
    loading?: boolean;
  }
>(function Button({ variant = "secondary", size = "md", icon, loading, className = "", children, disabled, ...props }, ref) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium border transition-all disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]";

  const sizes: Record<Size, string> = {
    sm: "h-8 px-3 text-xs rounded-[var(--radius-sm)]",
    md: "h-10 px-4 text-sm rounded-[var(--radius)]",
  };

  const styles: Record<Variant, string> = {
    primary: "bg-[var(--color-accent)] text-white border-transparent hover:bg-[var(--color-accent-hover)] active:scale-[0.98]",
    secondary: "bg-[var(--color-surface)] text-[var(--color-text-primary)] border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] active:scale-[0.98]",
    ghost: "bg-transparent border-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] active:scale-[0.98]",
    icon: "bg-transparent border-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] rounded-[var(--radius-sm)] p-2 active:scale-[0.95]",
  };

  return (
    <button
      ref={ref}
      className={`${base} ${sizes[size]} ${styles[variant]} ${className}`}
      disabled={disabled || loading}
      onClick={(e) => {
        if (!disabled && !loading && e.currentTarget instanceof HTMLElement) {
          pressEffect(e.currentTarget);
        }
        props.onClick?.(e);
      }}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : icon}
      {children}
    </button>
  );
});

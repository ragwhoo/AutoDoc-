import { forwardRef, type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost";

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }
>(function Button({ variant = "secondary", className = "", ...props }, ref) {
  const base =
    "px-3 py-1.5 rounded-md text-sm font-medium border transition-colors disabled:opacity-50 disabled:pointer-events-none";
  const styles: Record<Variant, string> = {
    primary: "bg-neutral-900 text-white border-neutral-900 hover:bg-neutral-700",
    secondary: "bg-white text-neutral-900 border-neutral-300 hover:bg-neutral-50",
    ghost: "bg-transparent border-transparent text-neutral-600 hover:bg-neutral-100",
  };
  return (
    <button ref={ref} className={`${base} ${styles[variant]} ${className}`} {...props} />
  );
});

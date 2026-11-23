import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <input
        ref={ref}
        aria-invalid={error ? true : undefined}
        className={cn(
          "h-11 w-full rounded-[10px] border border-slate-200 bg-white px-3.5 text-sm text-ink-800 placeholder:text-slate-400",
          "transition-colors hover:border-slate-300 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-500/10",
          "disabled:bg-slate-50 disabled:text-slate-500",
          error && "border-red-400 focus:border-red-500 focus:ring-red-500/10",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };

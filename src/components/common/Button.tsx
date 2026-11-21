import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'subtle';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 select-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const sizeStyles = {
    sm: 'px-2.5 py-1 text-xs rounded-md gap-1.5',
    md: 'px-3.5 py-1.5 text-sm rounded-lg gap-2',
    lg: 'px-4 py-2 text-base rounded-lg gap-2.5'
  };

  const variantStyles = {
    primary: 'bg-[#635BFF] hover:bg-[#5248E6] text-white shadow-xs focus:ring-[#635BFF]/40 active:translate-y-[0.5px]',
    secondary: 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs focus:ring-slate-700 active:translate-y-[0.5px]',
    outline: 'border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-[#172033] hover:border-slate-300 focus:ring-[#635BFF]/30 active:bg-slate-100',
    subtle: 'bg-[#635BFF]/10 hover:bg-[#635BFF]/15 text-[#635BFF] border border-[#635BFF]/20 focus:ring-[#635BFF]/30',
    danger: 'bg-[#DC2626] hover:bg-red-700 text-white shadow-xs focus:ring-red-400',
    ghost: 'text-[#667085] hover:text-[#172033] hover:bg-slate-100 focus:ring-slate-300'
  };

  return (
    <button
      disabled={disabled || loading}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin text-current" /> : icon}
      {children}
    </button>
  );
};

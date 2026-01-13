import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  fullWidth = false, 
  className = '', 
  ...props 
}) => {
  const baseStyles = "relative overflow-hidden font-medium transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2";
  const sizeStyles = "h-14 px-6 rounded-2xl text-base";
  
  const variants = {
    primary: "bg-zinc-950 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200",
    secondary: "bg-zinc-100 border border-zinc-300 text-zinc-950 hover:border-zinc-400 hover:bg-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800",
    danger: "bg-red-100 border border-red-300 text-red-700 hover:bg-red-200 dark:bg-red-950/30 dark:border-red-900/50 dark:text-red-500 dark:hover:bg-red-900/40",
    ghost: "bg-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-500 dark:hover:text-zinc-300",
  };

  return (
    <button 
      className={`
        ${baseStyles} 
        ${sizeStyles} 
        ${variants[variant]} 
        ${fullWidth ? 'w-full' : ''} 
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
};

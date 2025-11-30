import React from 'react';

export const TerminalButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  variant?: 'primary' | 'danger' | 'warning' | 'default';
  disabled?: boolean;
  className?: string;
}> = ({ onClick, children, variant = 'default', disabled = false, className = '' }) => {
  const baseStyles = "relative px-6 py-3 font-mono text-sm uppercase tracking-widest transition-all duration-150 border-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed group";
  
  const variants = {
    default: "border-gray-600 text-gray-400 hover:border-gray-400 hover:text-gray-200 hover:shadow-[0_0_10px_rgba(200,200,200,0.3)]",
    primary: "border-green-600 text-green-500 hover:bg-green-900/20 hover:border-green-400 hover:text-green-300 hover:shadow-[0_0_15px_rgba(34,197,94,0.4)]",
    danger: "border-red-600 text-red-500 hover:bg-red-900/20 hover:border-red-400 hover:text-red-300 hover:shadow-[0_0_15px_rgba(239,68,68,0.4)]",
    warning: "border-yellow-600 text-yellow-500 hover:bg-yellow-900/20 hover:border-yellow-400 hover:text-yellow-300 hover:shadow-[0_0_15px_rgba(234,179,8,0.4)]"
  };

  return (
    <button onClick={onClick} disabled={disabled} className={`${baseStyles} ${variants[variant]} ${className}`}>
      <span className="relative z-10">{children}</span>
      {!disabled && <div className="absolute inset-0 bg-current opacity-0 group-hover:opacity-5 transition-opacity" />}
    </button>
  );
};

export const TerminalCard: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`border border-gray-800 bg-gray-950/80 backdrop-blur-sm p-6 relative overflow-hidden ${className}`}>
    <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-green-500/50"></div>
    <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-green-500/50"></div>
    <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-green-500/50"></div>
    <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-green-500/50"></div>
    {children}
  </div>
);

export const GlitchHeader: React.FC<{ text: string; size?: 'sm' | 'md' | 'lg' | 'xl' }> = ({ text, size = 'xl' }) => {
  const sizes = {
    sm: 'text-sm',
    md: 'text-xl',
    lg: 'text-3xl',
    xl: 'text-4xl md:text-6xl'
  };

  return (
    <h1 className={`${sizes[size]} font-bold text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-600 uppercase tracking-tighter glitch-text mb-4`}>
      {text}
    </h1>
  );
};
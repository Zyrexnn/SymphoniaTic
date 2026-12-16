import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

export type InfoAlertVariant = 'info' | 'warning' | 'danger' | 'success';

interface InfoAlertProps {
  variant?: InfoAlertVariant;
  title?: string;
  description: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}

const VARIANT_STYLES: Record<
  InfoAlertVariant,
  { container: string; title: string; icon: React.ReactNode }
> = {
  info: {
    container: 'border-[#141413] bg-[#F4F3EF] text-[#141413]',
    title: 'text-[#141413]',
    icon: <Info className="w-4 h-4 text-[#141413] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />,
  },
  warning: {
    container: 'border-[#8A5A00] bg-[#8A5A00]/10 text-[#141413]',
    title: 'text-[#8A5A00]',
    icon: <AlertTriangle className="w-4 h-4 text-[#8A5A00] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />,
  },
  danger: {
    container: 'border-[#C81E1E] bg-[#C81E1E]/10 text-[#141413]',
    title: 'text-[#C81E1E]',
    icon: <AlertCircle className="w-4 h-4 text-[#C81E1E] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />,
  },
  success: {
    container: 'border-[#156E3F] bg-[#156E3F]/10 text-[#141413]',
    title: 'text-[#156E3F]',
    icon: <CheckCircle2 className="w-4 h-4 text-[#156E3F] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />,
  },
};

export const InfoAlert: React.FC<InfoAlertProps> = ({
  variant = 'info',
  title,
  description,
  action,
  className = '',
  role,
}) => {
  const style = VARIANT_STYLES[variant];
  const resolvedRole = role ?? (variant === 'danger' || variant === 'warning' ? 'alert' : 'status');

  return (
    <div
      role={resolvedRole}
      className={`p-4 rounded-none border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${style.container} ${className}`}
    >
      <div className="flex items-start gap-2.5">
        {style.icon}
        <div className="space-y-1 text-xs leading-relaxed">
          {title && (
            <p className={`m-0 font-bold uppercase tracking-wider ${style.title}`}>
              {title}
            </p>
          )}
          <div className="text-[#141413]/90">{description}</div>
        </div>
      </div>
      {action && <div className="shrink-0 flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
};

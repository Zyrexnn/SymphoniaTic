import React from 'react';

interface SymphoniaTicIconProps {
  variant?: 'dark' | 'light' | 'auto';
  className?: string;
}

/**
 * Geometric ticket-stub and acoustic soundbar mark matching SymphoniaTic's
 * Swiss Editorial Brutalist identity (#141413, #F4F3EF, and #D4FF2A).
 */
export const SymphoniaTicIcon: React.FC<SymphoniaTicIconProps> = ({
  variant = 'dark',
  className = 'w-7 h-7',
}) => {
  const bodyClass =
    variant === 'auto'
      ? 'fill-[#141413] dark:fill-[#F4F3EF]'
      : variant === 'light'
      ? 'fill-[#F4F3EF]'
      : 'fill-[#141413]';

  const barClass =
    variant === 'auto'
      ? 'fill-[#F4F3EF] dark:fill-[#141413]'
      : variant === 'light'
      ? 'fill-[#141413]'
      : 'fill-[#F4F3EF]';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        className={bodyClass}
        d="M0 0H64V24A8 8 0 0 0 64 40V64H0V40A8 8 0 0 0 0 24Z"
      />
      <rect className={barClass} x="15" y="26" width="3" height="12" />
      <rect className={barClass} x="20.5" y="20" width="3" height="24" />
      <rect className={barClass} x="26" y="24" width="3" height="16" />
      <rect className={barClass} x="31.5" y="15" width="3" height="34" />
      <rect className={barClass} x="37" y="25" width="3" height="14" />
      <rect className="fill-[#D4FF2A]" x="42.5" y="13" width="3" height="38" />
      <rect className={barClass} x="48" y="22" width="3" height="20" />
    </svg>
  );
};

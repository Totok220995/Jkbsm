import React, { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-12 w-12 rounded-xl',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm' }) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center border border-cyan-500/40 bg-[#07090E] p-1`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full" fill="none">
          <polygon
            points="32,6 54,18 54,46 32,58 10,46 10,18"
            fill="#0F172A"
            stroke="#06B6D4"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M30 18L20 34H28L25 46L36 30H28L30 18Z" fill="#06B6D4" />
          <path d="M40 21L32 35H38L35 45L45 31H38L40 21Z" fill="#38BDF8" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src="/src/assets/images/jk_volt_logo_1798502260461.jpg"
      alt="Logo JK Volt"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${SIZE_CLASSES[size]} shrink-0 border border-cyan-500/35 bg-[#07090E] object-cover shadow-sm`}
    />
  );
};

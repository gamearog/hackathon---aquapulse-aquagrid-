import React, { useState } from 'react';

interface AquaPulseLogoProps {
  variant?: 'dark' | 'light';
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const AquaPulseLogo: React.FC<AquaPulseLogoProps> = ({
  variant = 'dark',
  showWordmark = true,
  size = 'md',
  className = '',
}) => {
  const [hovered, setHovered] = useState(false);
  const dimension = size === 'sm' ? 28 : size === 'lg' ? 40 : 32;

  return (
    <span
      className={`ap-brand inline-flex shrink-0 items-center gap-2.5 select-none ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <svg
        width={dimension}
        height={dimension}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill={variant === 'dark' ? '#14171B' : '#17181B'}
          stroke={variant === 'dark' ? '#363D45' : '#2D3138'}
          strokeWidth="1.5"
        />
        <path
          d="M32 12C24 22 17 30 17 39a15 15 0 0 0 30 0c0-9-7-17-15-27Z"
          stroke="#F4F3EF"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 39.5h7.2l3.8-7 4 9.5 2.7-2.5h7.3"
          stroke="#FF8547"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transition: 'transform 260ms var(--ease-out)',
            transform: hovered ? 'translateX(1.5px)' : 'translateX(0)',
          }}
        />
        <circle
          cx="44.5"
          cy="39.5"
          r={hovered ? '2.7' : '2.1'}
          fill="#FF8547"
          style={{ transition: 'r 220ms var(--ease-out)' }}
        />
      </svg>
      {showWordmark && (
        <span
          className={`${
            size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-[1rem]' : 'text-[1.12rem]'
          } font-tech font-bold tracking-[-0.04em] lowercase transition-colors duration-200 ${
            variant === 'dark' ? 'text-[#F4F3EF]' : 'text-[#17181B]'
          }`}
        >
          aquapulse
        </span>
      )}
    </span>
  );
};

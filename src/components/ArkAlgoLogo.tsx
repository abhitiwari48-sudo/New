import React from 'react';

interface ArkAlgoLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showSublabel?: boolean;
  sublabel?: string;
  className?: string;
}

export const ArkAlgoLogo: React.FC<ArkAlgoLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showSublabel = false,
  sublabel = 'XAU · XAG · FX',
  className = '',
}) => {
  const iconDims =
    size === 'sm'
      ? 'w-7 h-7 rounded-[3px]'
      : size === 'lg'
      ? 'w-11 h-11 rounded-[4px]'
      : 'w-9 h-9 rounded-[3px]';

  const textSize =
    size === 'sm'
      ? 'text-sm'
      : size === 'lg'
      ? 'text-2xl'
      : 'text-base sm:text-lg';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap ${className}`}>
      {/* Theme-Adaptive Neo-Brutalist Ark Algo Trading Emblem */}
      <span
        className={`${iconDims} relative shrink-0 overflow-hidden border-2 border-[var(--skin-border)] shadow-[var(--skin-pop-shadow-sm)] flex items-center justify-center`}
        style={{ backgroundColor: 'var(--skin-cta-bg, var(--skin-accent))' }}
      >
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full p-1"
          aria-hidden="true"
        >
          {/* Crisp subtle corner frame accent */}
          <rect
            x="2"
            y="2"
            width="36"
            height="36"
            rx="2"
            fill="var(--skin-panel)"
            stroke="var(--skin-border)"
            strokeWidth="2.2"
          />

          {/* Bold Geometric Apex 'A' Architecture */}
          <path
            d="M8 31L19.5 8.5L31 31"
            stroke="var(--skin-text)"
            strokeWidth="3.6"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />

          {/* Rising Bullish Trading Candlesticks inside the Ark Apex */}
          <rect
            x="14.5"
            y="24"
            width="3"
            height="7"
            fill="var(--skin-bull)"
            stroke="var(--skin-border)"
            strokeWidth="1"
          />
          <rect
            x="19"
            y="19.5"
            width="3"
            height="11.5"
            fill="var(--skin-pop)"
            stroke="var(--skin-border)"
            strokeWidth="1"
          />
          <rect
            x="23.5"
            y="22.5"
            width="3"
            height="8.5"
            fill="var(--skin-cta-bg, var(--skin-accent))"
            stroke="var(--skin-border)"
            strokeWidth="1"
          />

          {/* Crimson Breakout Arrow Spark at Apex */}
          <path
            d="M27.5 11.5L33 6M33 6H27.8M33 6V11.2"
            stroke="var(--skin-pop)"
            strokeWidth="2.6"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </svg>
      </span>

      {showWordmark && (
        <span className="flex flex-col items-start leading-none">
          <span className={`font-display font-extrabold uppercase tracking-tight leading-none ${textSize}`}>
            <span className="text-[var(--skin-text)]">Ark</span>{' '}
            <span className="text-[var(--skin-pop)]">Algo</span>
          </span>
          {showSublabel && (
            <span className="text-[9px] font-mono font-extrabold uppercase tracking-[0.18em] text-[var(--skin-pop)] mt-0.5">
              {sublabel}
            </span>
          )}
        </span>
      )}
    </span>
  );
};

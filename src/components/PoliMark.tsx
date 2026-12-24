import React from 'react';

interface PoliMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export const PoliMark: React.FC<PoliMarkProps> = ({
  size = 'md',
  showTagline = false,
  className = '',
}) => {
  const iconSize =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const wordmarkSize =
    size === 'sm' ? 'text-[1.25rem]' : size === 'lg' ? 'text-[1.65rem]' : 'text-[1.4rem]';

  return (
    <div className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <img
        src="/poli-icon.png"
        alt="Poli logo icon"
        className={`${iconSize} shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(200,24,88,0.18)]`}
        referrerPolicy="no-referrer"
      />
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-extrabold tracking-[-0.04em] text-[#360725] ${wordmarkSize}`}
        >
          pol
          <span className="relative inline-block">
            i
            <span
              aria-hidden="true"
              className="sr-only"
            />
          </span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[11px] font-medium tracking-[0.01em] text-[#5E3A50]">
            Make your <span className="font-semibold text-[#D91B60]">mark.</span>
          </span>
        )}
      </div>
    </div>
  );
};

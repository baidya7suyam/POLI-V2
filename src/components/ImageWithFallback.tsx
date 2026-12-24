import React, {useState} from 'react';
import {ImageOff} from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FCE0EB] via-[#F6EDF2] to-[#EDE5EE] text-[#7A5C6E] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="h-5 w-5 opacity-60" />
        {fallbackLabel && (
          <span className="mt-1.5 px-3 text-center text-xs font-medium text-[#5E3A50]">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};

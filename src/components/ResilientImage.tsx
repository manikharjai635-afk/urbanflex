import { useState } from 'react';
import { Shirt } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  objectPosition?: string;
  fallbackLabel?: string;
  darkSurface?: boolean;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  objectPosition = 'center',
  fallbackLabel,
  darkSurface = false,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-6 text-center select-none ${
          darkSurface
            ? 'bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-950 text-zinc-400'
            : 'bg-gradient-to-br from-zinc-100 via-zinc-200/70 to-zinc-100 text-zinc-500'
        } ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="w-8 h-8 mb-3 opacity-60 stroke-[1.25]" />
        <span className="font-display text-lg tracking-wide text-current">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      style={{ objectPosition }}
      className={className}
    />
  );
}

import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { COVER_IMAGE_MAP } from '../assetsMap';

interface BookCoverProps {
  coverKey: string;
  title: string;
  category: string;
  bookId: string;
  size?: 'sm' | 'md' | 'lg';
}

const EDITORIAL_STYLES: Record<string, { bg: string; accent: string; ink: string; stroke: string }> = {
  'editorial-crimson': {
    bg: 'bg-[#fef2f2]',
    accent: 'bg-[#b91c1c]',
    ink: 'text-[#7f1d1d]',
    stroke: '#b91c1c',
  },
  'editorial-orange': {
    bg: 'bg-[#fff7ed]',
    accent: 'bg-[#ea580c]',
    ink: 'text-[#9a3412]',
    stroke: '#ea580c',
  },
  'editorial-warm': {
    bg: 'bg-[#faf7f5]',
    accent: 'bg-[#c2410c]',
    ink: 'text-[#7c2d12]',
    stroke: '#c2410c',
  },
  'editorial-slate': {
    bg: 'bg-[#f8f7f6]',
    accent: 'bg-[#991b1b]',
    ink: 'text-[#292524]',
    stroke: '#991b1b',
  },
};

export function BookCover({ coverKey, title, category, bookId, size = 'md' }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const imageUrl = COVER_IMAGE_MAP[coverKey];

  const sizeClass =
    size === 'sm'
      ? 'w-14 h-[76px]'
      : size === 'lg'
        ? 'w-28 h-[152px]'
        : 'w-20 h-[108px]';

  if (imageUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden rounded-md border border-stone-200 bg-stone-100 relative`}
      >
        <img
          src={imageUrl}
          alt={`Cover art for ${title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const palette = EDITORIAL_STYLES[coverKey] ?? EDITORIAL_STYLES['editorial-crimson'];
  const compact = size === 'sm';

  return (
    <div
      className={`${sizeClass} shrink-0 overflow-hidden rounded-md border border-stone-200 ${palette.bg} relative flex flex-col justify-between p-2`}
      aria-label={`Cover placeholder for ${title}`}
    >
      {/* Subtle geometric university press ornament */}
      <svg
        viewBox="0 0 80 100"
        className="absolute inset-0 h-full w-full opacity-15 pointer-events-none"
        aria-hidden="true"
      >
        <circle cx="66" cy="22" r="24" fill="none" stroke={palette.stroke} strokeWidth="1.5" />
        <line x1="0" y1="78" x2="80" y2="78" stroke={palette.stroke} strokeWidth="1" />
        <line x1="16" y1="0" x2="16" y2="100" stroke={palette.stroke} strokeWidth="0.75" />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className={`font-mono text-[8px] font-semibold tracking-wider ${palette.ink}`}>
          {compact ? '' : bookId}
        </span>
        <span className={`h-1.5 w-4 rounded-sm ${palette.accent}`} aria-hidden="true" />
      </div>

      <div className="relative z-10">
        {compact ? (
          <BookOpen className={`w-4 h-4 ${palette.ink} mx-auto`} strokeWidth={1.75} />
        ) : (
          <>
            <p className={`font-display text-[10px] leading-tight font-semibold line-clamp-3 ${palette.ink}`}>
              {title}
            </p>
            <p className="mt-1 text-[8px] text-stone-500 truncate">{category}</p>
          </>
        )}
      </div>
    </div>
  );
}

import { CheckCircle2, AlertCircle, MapPin, ArrowUpRight, Search, Compass } from 'lucide-react';
import type { BookSearchResult, SimilarBookResult } from '../types';
import { BookCover } from './BookCover';

interface BookCardProps {
  book: BookSearchResult | SimilarBookResult;
  variant?: 'default' | 'similar';
  onCheckAvailability?: (book: BookSearchResult) => void;
  onReserve?: (book: BookSearchResult) => void;
  onFindSimilar?: (book: BookSearchResult) => void;
  busy?: boolean;
}

export function BookCard({
  book,
  variant = 'default',
  onCheckAvailability,
  onReserve,
  onFindSimilar,
  busy = false,
}: BookCardProps) {
  const isAvailable = book.available_copies > 0;
  const similarityReason =
    'similarity_reason' in book ? book.similarity_reason : undefined;

  return (
    <article
      className={`rounded-lg border ${
        variant === 'similar'
          ? 'border-orange-200 bg-orange-50/30'
          : 'border-stone-200 bg-white'
      } p-4 transition-colors duration-150 hover:border-stone-300`}
    >
      <div className="flex gap-4">
        <BookCover
          coverKey={book.cover_key}
          title={book.title}
          category={book.category}
          bookId={book.book_id}
          size="md"
        />

        <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
          <div>
            {/* Quiet unboxed metadata line */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
              <span className="font-mono text-stone-600 font-medium">{book.book_id}</span>
              <span aria-hidden="true">·</span>
              <span>{book.category}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{book.published_year}</span>
            </div>

            <h3 className="mt-1 text-base font-semibold leading-snug text-stone-900">
              {book.title}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">{book.author}</p>

            {similarityReason && (
              <p className="mt-1.5 text-xs font-medium text-[#c2410c]">
                {similarityReason}
              </p>
            )}

            <p className="mt-2 text-xs leading-relaxed text-stone-600 line-clamp-2">
              {book.description}
            </p>
          </div>

          <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 font-medium ${
                  isAvailable ? 'text-stone-900' : 'text-[#b91c1c]'
                }`}
              >
                {isAvailable ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#ea580c] shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-[#b91c1c] shrink-0" />
                )}
                <span className="tabular-nums">
                  {isAvailable
                    ? `Available (${book.available_copies}/${book.total_copies})`
                    : `Unavailable (0/${book.total_copies})`}
                </span>
              </span>

              <span className="inline-flex items-center gap-1 text-stone-500">
                <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                <span className="truncate max-w-[200px]">{book.shelf_location}</span>
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onCheckAvailability && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onCheckAvailability(book)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-md hover:bg-stone-50 hover:border-stone-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Check Stock</span>
                </button>
              )}

              {isAvailable && onReserve && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onReserve(book)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <span>Reserve</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}

              {!isAvailable && onFindSimilar && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onFindSimilar(book)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#ea580c] rounded-md hover:bg-[#c2410c] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Find Similar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { BookSearchResult } from '../types';
import { BookCard } from './BookCard';

interface CatalogViewProps {
  books: BookSearchResult[];
  loading: boolean;
  onCheckAvailability: (book: BookSearchResult) => void;
  onReserve: (book: BookSearchResult) => void;
  onFindSimilar: (book: BookSearchResult) => void;
}

const CATEGORIES = [
  'All',
  'Computer Science',
  'Artificial Intelligence',
  'Physics',
  'Mathematics',
  'Economics',
];

export function CatalogView({
  books,
  loading,
  onCheckAvailability,
  onReserve,
  onFindSimilar,
}: CatalogViewProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((book) => {
      if (selectedCategory !== 'All' && book.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.category.toLowerCase().includes(q) ||
        book.book_id.toLowerCase().includes(q) ||
        book.description.toLowerCase().includes(q)
      );
    });
  }, [books, selectedCategory, query]);

  const availableCount = filteredBooks.filter((b) => b.available_copies > 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <p className="text-xs font-medium text-[#ea580c]">University Collection</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-stone-900">
            Library Catalog
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Showing <span className="tabular-nums font-medium text-stone-900">{filteredBooks.length}</span> titles ·{' '}
            <span className="tabular-nums font-medium text-stone-900">{availableCount}</span> currently available for reservation
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title, author, or ID..."
            aria-label="Filter library catalog"
            className="w-full rounded-md border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#b91c1c]/25 focus:border-[#b91c1c]"
          />
        </div>
      </div>

      {/* Interactive segmented category filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg w-fit max-w-full overflow-x-auto">
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-[#b91c1c] shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-36 rounded-lg border border-stone-200 bg-stone-50 animate-pulse" />
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="rounded-lg border border-stone-200 bg-white p-10 text-center">
          <p className="font-display text-lg font-semibold text-stone-900">No matching books</p>
          <p className="mt-1 text-sm text-stone-600">
            Try clearing your filter or ask the Assistant to search for related topics.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredBooks.map((book) => (
            <BookCard
              key={book.book_id}
              book={book}
              onCheckAvailability={onCheckAvailability}
              onReserve={onReserve}
              onFindSimilar={onFindSimilar}
            />
          ))}
        </div>
      )}
    </div>
  );
}

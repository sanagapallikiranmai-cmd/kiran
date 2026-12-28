import { CheckCircle2, MapPin, ShieldCheck, X, UserCheck, Calendar } from 'lucide-react';
import type { PendingConfirmation, ReservationRecord } from '../types';
import { BookCover } from './BookCover';

interface ConfirmationCardProps {
  confirmation: PendingConfirmation;
  onConfirm: () => void;
  onCancel: () => void;
  submitting?: boolean;
  dismissed?: boolean;
  errorMessage?: string;
}

export function ConfirmationCard({
  confirmation,
  onConfirm,
  onCancel,
  submitting = false,
  dismissed = false,
  errorMessage,
}: ConfirmationCardProps) {
  if (dismissed) {
    return (
      <div className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-600 flex items-center justify-between gap-3">
        <span>
          Reservation request for <strong className="text-stone-800">{confirmation.book_title}</strong> ({confirmation.book_id}) was cancelled. No copy was held.
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label="Reservation confirmation"
      className="rounded-lg border border-[#fed7aa] bg-[#fff7ed] p-5"
    >
      <div className="flex items-start justify-between gap-4 pb-3 border-b border-orange-200/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#c2410c]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Confirmation required before reserving</span>
          </div>
          <h3 className="mt-1 font-display text-lg font-semibold text-stone-900">
            Review reservation details
          </h3>
        </div>
        <span className="font-mono text-xs text-stone-500 whitespace-nowrap shrink-0">
          {confirmation.book_id}
        </span>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row gap-4">
        <BookCover
          coverKey={confirmation.cover_key}
          title={confirmation.book_title}
          category={confirmation.category}
          bookId={confirmation.book_id}
          size="md"
        />

        <div className="flex-1 min-w-0 space-y-3">
          <div>
            <p className="text-base font-semibold text-stone-900">{confirmation.book_title}</p>
            <p className="text-xs text-stone-600 mt-0.5">{confirmation.book_author}</p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
            <div>
              <dt className="text-stone-500">Student</dt>
              <dd className="mt-0.5 font-medium text-stone-900 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#b91c1c] shrink-0" />
                <span>
                  {confirmation.student_name} ·{' '}
                  <span className="font-mono">{confirmation.student_id}</span>
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-stone-500">Department</dt>
              <dd className="mt-0.5 font-medium text-stone-900">{confirmation.department}</dd>
            </div>
            <div>
              <dt className="text-stone-500">Shelf location</dt>
              <dd className="mt-0.5 font-medium text-stone-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#ea580c] shrink-0" />
                <span>{confirmation.shelf_location}</span>
              </dd>
            </div>
            <div>
              <dt className="text-stone-500">Current availability</dt>
              <dd className="mt-0.5 font-medium text-stone-900 tabular-nums">
                {confirmation.available_copies} of {confirmation.total_copies} copies in stock
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {errorMessage && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#991b1b]">
          {errorMessage}
        </div>
      )}

      <div className="mt-5 pt-3 border-t border-orange-200/80 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-stone-600">
          Clicking Confirm executes an atomic SQLite transaction via MCP.
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-md hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{submitting ? 'Confirming...' : 'Confirm Reservation'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

interface SuccessNotificationCardProps {
  reservation: ReservationRecord;
  onViewHistory?: () => void;
}

export function SuccessNotificationCard({
  reservation,
  onViewHistory,
}: SuccessNotificationCardProps) {
  const formattedDate = new Date(reservation.reservation_date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <section
      role="status"
      aria-label="Reservation confirmed"
      className="rounded-lg border border-red-200 bg-white p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-[#fef2f2] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-[#b91c1c]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#b91c1c]">Reservation confirmed</p>
            <h3 className="font-display text-lg font-semibold text-stone-900 mt-0.5">
              {reservation.book_title || reservation.book_id}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Held for <span className="font-mono font-medium text-stone-900">{reservation.student_id}</span>
            </p>
          </div>
        </div>
        <span className="font-mono text-xs font-semibold text-stone-900 bg-stone-100 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
          {reservation.reservation_id}
        </span>
      </div>

      <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {reservation.shelf_location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#ea580c]" />
              <span>{reservation.shelf_location}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-stone-400" />
            <span className="tabular-nums">{formattedDate}</span>
          </span>
        </div>

        {onViewHistory && (
          <button
            type="button"
            onClick={onViewHistory}
            className="text-xs font-semibold text-[#b91c1c] hover:text-[#991b1b] underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            View reservation history
          </button>
        )}
      </div>
    </section>
  );
}

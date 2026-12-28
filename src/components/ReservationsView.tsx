import { useState, type FormEvent } from 'react';
import { RefreshCw, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { ReservationRecord, StudentPublic } from '../types';

interface ReservationsViewProps {
  students: StudentPublic[];
  activeStudent: StudentPublic | null;
  reservations: ReservationRecord[];
  loading: boolean;
  error: string;
  onLoadStudent: (studentId: string) => void;
  onCancelReservation: (reservationId: string, studentId: string) => Promise<void>;
}

export function ReservationsView({
  students,
  activeStudent,
  reservations,
  loading,
  error,
  onLoadStudent,
  onCancelReservation,
}: ReservationsViewProps) {
  const [lookupId, setLookupId] = useState(activeStudent?.student_id ?? 'STU-1001');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!lookupId.trim()) return;
    onLoadStudent(lookupId.trim().toUpperCase());
  };

  const handleRelease = async (res: ReservationRecord) => {
    setCancellingId(res.reservation_id);
    try {
      await onCancelReservation(res.reservation_id, res.student_id);
    } finally {
      setCancellingId(null);
    }
  };

  const activeCount = reservations.filter((r) => r.status === 'ACTIVE').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <p className="text-xs font-medium text-[#ea580c]">MCP Tool · get_student_reservations</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-stone-900">
            Reservation History
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            {activeStudent ? (
              <>
                {activeStudent.student_name} ·{' '}
                <span className="font-mono text-stone-900">{activeStudent.student_id}</span> ·{' '}
                <span className="tabular-nums font-medium text-stone-900">{activeCount}</span> active hold
                {activeCount === 1 ? '' : 's'}
              </>
            ) : (
              'Enter a validated Student ID to view reservation records.'
            )}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            placeholder="STU-1001"
            aria-label="Student ID lookup"
            className="w-36 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#b91c1c]/25 focus:border-[#b91c1c]"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Look Up</span>
          </button>
        </form>
      </div>

      {/* Quick switch chips for demo directory */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-stone-500">Quick select:</span>
        {students.map((s) => {
          const isCurrent = activeStudent?.student_id === s.student_id;
          return (
            <button
              key={s.student_id}
              type="button"
              onClick={() => {
                setLookupId(s.student_id);
                onLoadStudent(s.student_id);
              }}
              className={`px-2.5 py-1 rounded-md border font-mono transition-colors cursor-pointer whitespace-nowrap ${
                isCurrent
                  ? 'border-[#b91c1c] bg-[#fef2f2] text-[#b91c1c] font-semibold'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
              }`}
            >
              {s.student_id}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#991b1b]">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-stone-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-stone-500">Loading reservations...</div>
        ) : reservations.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-lg font-semibold text-stone-900">No reservations found</p>
            <p className="mt-1 text-sm text-stone-600">
              {activeStudent
                ? `${activeStudent.student_name} has no reservations recorded yet.`
                : 'Select or enter a Student ID above to load records.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-stone-600">
                  <th className="py-3 px-4">Reservation ID</th>
                  <th className="py-3 px-4">Book Title</th>
                  <th className="py-3 px-4">Shelf Location</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {reservations.map((res) => {
                  const formatted = new Date(res.reservation_date).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  });
                  return (
                    <tr key={res.reservation_id} className="hover:bg-stone-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-stone-900 whitespace-nowrap">
                        {res.reservation_id}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-stone-900">{res.book_title || res.book_id}</p>
                        <p className="text-xs text-stone-500">
                          <span className="font-mono">{res.book_id}</span>
                          {res.book_author ? ` · ${res.book_author}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-stone-600 whitespace-nowrap">
                        {res.shelf_location || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-stone-600 tabular-nums whitespace-nowrap">
                        {formatted}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {res.status === 'ACTIVE' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b91c1c]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Active</span>
                          </span>
                        )}
                        {res.status === 'RETURNED' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Returned</span>
                          </span>
                        )}
                        {res.status === 'CANCELLED' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancelled</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {res.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            disabled={cancellingId === res.reservation_id}
                            onClick={() => handleRelease(res)}
                            className="text-xs font-medium text-stone-600 hover:text-[#b91c1c] underline underline-offset-4 cursor-pointer disabled:opacity-50"
                          >
                            {cancellingId === res.reservation_id ? 'Releasing...' : 'Release hold'}
                          </button>
                        ) : (
                          <span className="text-xs text-stone-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

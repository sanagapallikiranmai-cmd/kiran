import { useState, type FormEvent } from 'react';
import { X, UserCheck, AlertCircle } from 'lucide-react';
import type { StudentPublic } from '../types';

interface StudentModalProps {
  open: boolean;
  students: StudentPublic[];
  activeStudent: StudentPublic | null;
  onSelect: (student: StudentPublic) => void;
  onClear: () => void;
  onClose: () => void;
}

export function StudentModal({
  open,
  students,
  activeStudent,
  onSelect,
  onClear,
  onClose,
}: StudentModalProps) {
  const [manualId, setManualId] = useState(activeStudent?.student_id ?? '');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = manualId.trim().toUpperCase();
    if (!cleaned) {
      setError('Please enter a Student ID.');
      return;
    }
    const found = students.find((s) => s.student_id.toUpperCase() === cleaned);
    if (!found) {
      setError(`Student ID "${cleaned}" was not found. Select a valid student below.`);
      return;
    }
    setError('');
    onSelect(found);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-stone-200 bg-white shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="student-modal-title" className="font-display text-xl font-semibold text-stone-900">
              Student Identification
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Enter or choose your registered Student ID to check reservation history and prepare book holds.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close student selector"
            onClick={onClose}
            className="p-1.5 rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleManualSubmit} className="mt-5 flex gap-2">
          <input
            type="text"
            value={manualId}
            onChange={(e) => {
              setManualId(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. STU-1001"
            className="flex-1 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-mono text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#b91c1c]/30 focus:border-[#b91c1c]"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Verify ID
          </button>
        </form>

        {error && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-[#b91c1c]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        <div className="mt-5">
          <p className="text-xs font-medium text-stone-500 mb-2.5">Registered college directory</p>
          <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
            {students.map((student) => {
              const selected = activeStudent?.student_id === student.student_id;
              return (
                <button
                  key={student.student_id}
                  type="button"
                  onClick={() => {
                    onSelect(student);
                    onClose();
                  }}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    selected ? 'bg-[#fef2f2]' : 'bg-white hover:bg-stone-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-stone-900 truncate">
                        {student.student_name}
                      </span>
                      <span className="font-mono text-xs text-[#b91c1c]">{student.student_id}</span>
                    </div>
                    <p className="text-xs text-stone-500 truncate">
                      {student.department} · {student.email_masked}
                    </p>
                  </div>
                  {selected && <UserCheck className="w-4 h-4 text-[#b91c1c] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 pt-3 border-t border-stone-100">
          {activeStudent ? (
            <button
              type="button"
              onClick={() => {
                onClear();
                onClose();
              }}
              className="text-xs font-medium text-stone-600 hover:text-[#b91c1c] transition-colors cursor-pointer"
            >
              Sign out ({activeStudent.student_id})
            </button>
          ) : (
            <span className="text-xs text-stone-500">Emails are masked for student privacy.</span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-stone-700 border border-stone-200 rounded-md hover:bg-stone-50 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

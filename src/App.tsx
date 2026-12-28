import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Send,
  BookOpen,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Clock,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { LIBRARY_HERO_IMAGE } from './assetsMap';
import { BookCard } from './components/BookCard';
import { ConfirmationCard, SuccessNotificationCard } from './components/ReservationCards';
import { CatalogView } from './components/CatalogView';
import { ReservationsView } from './components/ReservationsView';
import { ArchitectureView } from './components/ArchitectureView';
import { StudentModal } from './components/StudentModal';
import type {
  AgentTraceEntry,
  BookSearchResult,
  ChatMessage,
  ReservationRecord,
  StudentPublic,
} from './types';

type ActiveTab = 'assistant' | 'catalog' | 'reservations' | 'architecture';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-0',
  role: 'assistant',
  text: 'Welcome to Smart Library Assistant! Tell me what book, author, or subject you are looking for. I can search the catalog, check live shelf availability, suggest similar in-stock alternatives, and prepare a reservation for your confirmation.',
  timestamp: new Date().toISOString(),
};

const QUICK_PROMPTS = [
  'Search for Introduction to Algorithms',
  'Is BK-101 available? If not, suggest alternatives',
  'Find Artificial Intelligence and Machine Learning books',
  'Show my current reservations',
];

function createMessageId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('assistant');
  const [students, setStudents] = useState<StudentPublic[]>([]);
  const [activeStudent, setActiveStudent] = useState<StudentPublic | null>(null);
  const [studentModalOpen, setStudentModalOpen] = useState(false);

  const [books, setBooks] = useState<BookSearchResult[]>([]);
  const [booksLoading, setBooksLoading] = useState(true);

  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(false);
  const [reservationsError, setReservationsError] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [agentActivity, setAgentActivity] = useState<AgentTraceEntry[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmingMsgId, setConfirmingMsgId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const loadBooks = useCallback(async () => {
    setBooksLoading(true);
    try {
      const res = await fetch('/api/books');
      const data = await res.json();
      if (data.ok && Array.isArray(data.books)) {
        setBooks(data.books);
      }
    } finally {
      setBooksLoading(false);
    }
  }, []);

  const loadReservations = useCallback(async (studentId: string) => {
    setReservationsLoading(true);
    setReservationsError('');
    try {
      const res = await fetch(`/api/students/${encodeURIComponent(studentId)}/reservations`);
      const data = await res.json();
      if (data.trace) {
        setAgentActivity((prev) => [data.trace as AgentTraceEntry, ...prev].slice(0, 18));
      }
      if (!res.ok || !data.ok) {
        setReservationsError(data.error || 'Could not load reservations.');
        setReservations([]);
        return;
      }
      setReservations(Array.isArray(data.reservations) ? data.reservations : []);
      if (data.student) {
        setStudents((current) => {
          const match = current.find((s) => s.student_id === data.student.student_id);
          if (match) setActiveStudent(match);
          return current;
        });
      }
    } catch (err) {
      setReservationsError(err instanceof Error ? err.message : 'Failed to load reservations.');
    } finally {
      setReservationsLoading(false);
    }
  }, []);

  // Initial load of catalog and student directory
  useEffect(() => {
    loadBooks();
    fetch('/api/students')
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && Array.isArray(data.students) && data.students.length > 0) {
          setStudents(data.students);
          setActiveStudent(data.students[0]);
          loadReservations(data.students[0].student_id);
        }
      })
      .catch(() => undefined);
  }, [loadBooks, loadReservations]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const sendChatMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || sending) return;

      setActiveTab('assistant');
      const userMsg: ChatMessage = {
        id: createMessageId('usr'),
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
      };

      const historyPayload = messages
        .filter((m) => !m.isError)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg]);
      setChatInput('');
      setSending(true);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
            student_id: activeStudent?.student_id,
          }),
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
          setMessages((prev) => [
            ...prev,
            {
              id: createMessageId('err'),
              role: 'assistant',
              text: data.error || 'I could not complete that request right now.',
              isError: true,
              timestamp: new Date().toISOString(),
            },
          ]);
          return;
        }

        if (Array.isArray(data.agentTrace) && data.agentTrace.length > 0) {
          setAgentActivity((prev) => [...data.agentTrace.slice().reverse(), ...prev].slice(0, 18));
        }

        const assistantMsg: ChatMessage = {
          id: createMessageId('ast'),
          role: 'assistant',
          text: data.text,
          books: data.books,
          availability: data.availability,
          similarBooks: data.similarBooks,
          reservations: data.reservations,
          pendingConfirmation: data.pendingConfirmation,
          agentTrace: data.agentTrace,
          timestamp: data.timestamp || new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: createMessageId('err'),
            role: 'assistant',
            text:
              err instanceof Error
                ? `Connection error: ${err.message}`
                : 'Unable to reach the Smart Library server.',
            isError: true,
            timestamp: new Date().toISOString(),
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [activeStudent, messages, sending]
  );

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendChatMessage(chatInput);
  };

  // Direct UI actions from book cards that execute through MCP backend
  const handleCheckStockAction = async (book: BookSearchResult) => {
    setActiveTab('assistant');
    const res = await fetch('/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: `chk-${Date.now().toString(36)}`,
        method: 'tools/call',
        params: { name: 'check_availability', arguments: { book_id: book.book_id } },
      }),
    });
    const rpc = await res.json();
    const detail = rpc?.result?.structuredContent;
    if (!detail?.ok) return;

    const isAvail = detail.available_copies > 0;
    const msg: ChatMessage = {
      id: createMessageId('ast'),
      role: 'assistant',
      text: isAvail
        ? `"${detail.title}" (${detail.book_id}) is currently available — ${detail.available_copies} of ${detail.total_copies} copies are on the shelf at ${detail.shelf_location}. Would you like to prepare a reservation?`
        : `"${detail.title}" (${detail.book_id}) is currently unavailable (0 of ${detail.total_copies} copies in stock). Let me find similar available alternatives.`,
      availability: [detail],
      timestamp: new Date().toISOString(),
    };
    setAgentActivity((prev) =>
      [
        {
          id: createMessageId('tr'),
          agent: 'Availability Agent',
          tool: 'check_availability',
          rpc_id: rpc.id,
          args: { book_id: book.book_id },
          status: 'success',
          summary: `${detail.book_id}: ${detail.available_copies}/${detail.total_copies} available`,
          duration_ms: 1,
          timestamp: new Date().toISOString(),
        } as AgentTraceEntry,
        ...prev,
      ].slice(0, 18)
    );
    setMessages((prev) => [...prev, msg]);
    if (!isAvail) {
      await handleFindSimilarAction(book);
    }
  };

  const handleFindSimilarAction = async (book: BookSearchResult) => {
    setActiveTab('assistant');
    const res = await fetch('/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: `sim-${Date.now().toString(36)}`,
        method: 'tools/call',
        params: { name: 'find_similar_books', arguments: { book_id: book.book_id } },
      }),
    });
    const rpc = await res.json();
    const detail = rpc?.result?.structuredContent;
    if (!detail?.ok) return;

    setAgentActivity((prev) =>
      [
        {
          id: createMessageId('tr'),
          agent: 'Recommendation Agent',
          tool: 'find_similar_books',
          rpc_id: rpc.id,
          args: { book_id: book.book_id },
          status: 'success',
          summary: `Suggested ${detail.recommendations?.length ?? 0} alternatives (${detail.available_count ?? 0} in stock)`,
          duration_ms: 1,
          timestamp: new Date().toISOString(),
        } as AgentTraceEntry,
        ...prev,
      ].slice(0, 18)
    );

    setMessages((prev) => [
      ...prev,
      {
        id: createMessageId('ast'),
        role: 'assistant',
        text: `Here are the closest similar books to "${detail.source_book_title}", prioritizing copies currently available on the shelf:`,
        similarBooks: {
          source_book_id: detail.source_book_id,
          source_book_title: detail.source_book_title,
          recommendations: detail.recommendations ?? [],
        },
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  const handlePrepareReservation = async (book: BookSearchResult) => {
    if (!activeStudent) {
      setStudentModalOpen(true);
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('ast'),
          role: 'assistant',
          text: `Before I prepare a reservation for "${book.title}", please select or verify your Student ID.`,
          timestamp: new Date().toISOString(),
        },
      ]);
      setActiveTab('assistant');
      return;
    }

    setActiveTab('assistant');
    const res = await fetch('/api/reservations/prepare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        book_id: book.book_id,
        student_id: activeStudent.student_id,
      }),
    });
    const data = await res.json();
    if (Array.isArray(data.traces) && data.traces.length > 0) {
      setAgentActivity((prev) => [...data.traces.slice().reverse(), ...prev].slice(0, 18));
    }

    if (!res.ok || !data.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('ast'),
          role: 'assistant',
          text: data.error || 'Could not prepare reservation.',
          similarBooks: data.similarBooks,
          isError: !data.similarBooks,
          timestamp: new Date().toISOString(),
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: createMessageId('ast'),
        role: 'assistant',
        text: `I verified availability for "${book.title}". Please review the details below and click Confirm Reservation to complete your hold.`,
        pendingConfirmation: data.confirmation,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  const handleConfirmReservation = async (msg: ChatMessage) => {
    const pending = msg.pendingConfirmation;
    if (!pending) return;

    setConfirmingMsgId(msg.id);
    try {
      const res = await fetch('/api/reservations/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmation_token: pending.confirmation_token,
          book_id: pending.book_id,
          student_id: pending.student_id,
          confirmed: true,
        }),
      });
      const data = await res.json();
      if (data.trace) {
        setAgentActivity((prev) => [data.trace as AgentTraceEntry, ...prev].slice(0, 18));
      }

      if (!res.ok || !data.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id
              ? { ...m, confirmationError: data.error || 'Reservation could not be confirmed.' }
              : m
          )
        );
        return;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                pendingConfirmation: undefined,
                confirmedReservation: data.reservation,
                text: `Your reservation is confirmed! Reservation ID ${data.reservation.reservation_id} has been recorded for "${data.reservation.book_title}".`,
              }
            : m
        )
      );

      // Refresh live catalog stock and student reservation history
      await Promise.all([loadBooks(), loadReservations(pending.student_id)]);
    } finally {
      setConfirmingMsgId(null);
    }
  };

  const handleCancelProposal = async (msg: ChatMessage) => {
    const pending = msg.pendingConfirmation;
    if (!pending) return;
    await fetch('/api/reservations/cancel-proposal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation_token: pending.confirmation_token }),
    }).catch(() => undefined);

    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, confirmationDismissed: true } : m))
    );
  };

  const handleCancelActiveReservation = async (reservationId: string, studentId: string) => {
    const res = await fetch('/api/reservations/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservation_id: reservationId, student_id: studentId }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setReservationsError(data.error || 'Could not cancel reservation.');
      return;
    }
    await Promise.all([loadBooks(), loadReservations(studentId)]);
  };

  const handleSelectStudent = (student: StudentPublic) => {
    setActiveStudent(student);
    loadReservations(student.student_id);
  };

  const handleResetChat = () => {
    setMessages([{ ...WELCOME_MESSAGE, id: createMessageId('welcome'), timestamp: new Date().toISOString() }]);
    chatInputRef.current?.focus();
  };

  const activeHolds = reservations.filter((r) => r.status === 'ACTIVE');

  return (
    <div className="min-h-screen bg-[#faf9f7] text-stone-900 flex flex-col">
      {/* Top Bar Contract: 1 row, 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className="font-display text-lg font-bold tracking-tight text-[#b91c1c] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Smart Library Assistant
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Main navigation">
            {(
              [
                ['assistant', 'Assistant'],
                ['catalog', 'Catalog'],
                ['reservations', 'Reservations'],
                ['architecture', 'Architecture'],
              ] as const
            ).map(([tabId, label]) => {
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#b91c1c] border-[#b91c1c]'
                      : 'text-stone-600 border-transparent hover:text-stone-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setStudentModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className={activeStudent ? 'font-mono' : ''}>
                {activeStudent ? activeStudent.student_id : 'Student ID'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-stone-100 px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto bg-white">
          {(
            [
              ['assistant', 'Assistant'],
              ['catalog', 'Catalog'],
              ['reservations', 'Reservations'],
              ['architecture', 'Architecture'],
            ] as const
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setActiveTab(tabId)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tabId
                  ? 'bg-[#fef2f2] text-[#b91c1c]'
                  : 'text-stone-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'assistant' && (
          <div className="space-y-6">
            {/* Editorial College Library Hero Banner */}
            <section className="relative rounded-xl overflow-hidden border border-stone-200 bg-stone-900">
              {!heroImgFailed ? (
                <img
                  src={LIBRARY_HERO_IMAGE}
                  alt="Modern university library reading room with crimson and orange books on white shelves"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-44 sm:h-52 object-cover object-center"
                />
              ) : (
                <div className="w-full h-44 sm:h-52 bg-gradient-to-br from-[#7f1d1d] via-[#b91c1c] to-[#ea580c]" />
              )}
              <div
                className="absolute inset-0 bg-gradient-to-r from-stone-950/85 via-stone-950/60 to-stone-950/25"
                aria-hidden="true"
              />
              <div className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-end">
                <p className="text-xs font-medium text-orange-200">
                  University Library · Multi-Agent MCP Desk
                </p>
                <h1 className="mt-1 font-display text-2xl sm:text-4xl font-semibold text-white tracking-tight text-balance max-w-2xl">
                  Welcome to Smart Library Assistant!
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm text-stone-200 max-w-xl">
                  Search college textbooks, verify live shelf availability, explore similar available alternatives, and confirm reservations safely.
                </p>
              </div>
            </section>

            {/* Primary 2-Column Assistant Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Conversational Interface (~67%) */}
              <section
                aria-label="Library assistant conversation"
                className="lg:col-span-8 rounded-xl border border-stone-200 bg-white flex flex-col min-h-[600px]"
              >
                <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-stone-900">
                      Library Conversation
                    </h2>
                    <p className="text-xs text-stone-500 truncate">
                      {activeStudent
                        ? `Signed in as ${activeStudent.student_name} (${activeStudent.student_id})`
                        : 'Select your Student ID to prepare reservations'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetChat}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-600 border border-stone-200 rounded-md hover:bg-stone-50 hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>New Chat</span>
                  </button>
                </div>

                {/* Scrollable Message Stream */}
                <div className="flex-1 p-5 space-y-5 overflow-y-auto max-h-[620px]">
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-3`}
                      >
                        <div
                          className={`max-w-[92%] sm:max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                            isUser
                              ? 'bg-[#b91c1c] text-white'
                              : msg.isError
                                ? 'bg-red-50 border border-red-200 text-[#991b1b]'
                                : 'bg-stone-50 border border-stone-200/80 text-stone-800'
                          }`}
                        >
                          {!isUser && (
                            <p className="text-xs font-semibold text-[#c2410c] mb-1">
                              {msg.isError ? 'Assistant Notice' : 'Coordinator Agent'}
                            </p>
                          )}
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        </div>

                        {/* Book Search Result Cards */}
                        {msg.books && msg.books.length > 0 && (
                          <div className="w-full space-y-2.5">
                            <p className="text-xs font-medium text-stone-500">
                              Search results ({msg.books.length})
                            </p>
                            {msg.books.map((book) => (
                              <BookCard
                                key={`${msg.id}-${book.book_id}`}
                                book={book}
                                onCheckAvailability={handleCheckStockAction}
                                onReserve={handlePrepareReservation}
                                onFindSimilar={handleFindSimilarAction}
                              />
                            ))}
                          </div>
                        )}

                        {/* Availability Summary Cards */}
                        {msg.availability && msg.availability.length > 0 && !msg.books && (
                          <div className="w-full grid grid-cols-1 gap-2.5">
                            {msg.availability.map((item) => {
                              const avail = item.available_copies > 0;
                              const matchingBook = books.find((b) => b.book_id === item.book_id);
                              return (
                                <div
                                  key={`${msg.id}-av-${item.book_id}`}
                                  className="rounded-lg border border-stone-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 text-xs text-stone-500">
                                      <span className="font-mono text-stone-700 font-medium">
                                        {item.book_id}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{item.category}</span>
                                    </div>
                                    <p className="mt-0.5 text-sm font-semibold text-stone-900">
                                      {item.title}
                                    </p>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                                      <span
                                        className={`inline-flex items-center gap-1.5 font-medium ${
                                          avail ? 'text-stone-900' : 'text-[#b91c1c]'
                                        }`}
                                      >
                                        {avail ? (
                                          <CheckCircle2 className="w-3.5 h-3.5 text-[#ea580c]" />
                                        ) : (
                                          <AlertCircle className="w-3.5 h-3.5 text-[#b91c1c]" />
                                        )}
                                        <span className="tabular-nums">
                                          {avail
                                            ? `Available (${item.available_copies}/${item.total_copies})`
                                            : `Unavailable (0/${item.total_copies})`}
                                        </span>
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-stone-500">
                                        <MapPin className="w-3.5 h-3.5 text-stone-400" />
                                        <span>{item.shelf_location}</span>
                                      </span>
                                    </div>
                                  </div>

                                  {matchingBook && avail && (
                                    <button
                                      type="button"
                                      onClick={() => handlePrepareReservation(matchingBook)}
                                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      Prepare Reservation
                                    </button>
                                  )}
                                  {matchingBook && !avail && (
                                    <button
                                      type="button"
                                      onClick={() => handleFindSimilarAction(matchingBook)}
                                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#ea580c] rounded-md hover:bg-[#c2410c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      Find Similar Books
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Similar Book Recommendations */}
                        {msg.similarBooks && msg.similarBooks.recommendations.length > 0 && (
                          <div className="w-full space-y-2.5">
                            <p className="text-xs font-medium text-[#c2410c]">
                              Similar alternatives for {msg.similarBooks.source_book_title} (available prioritized)
                            </p>
                            {msg.similarBooks.recommendations.map((rec) => (
                              <BookCard
                                key={`${msg.id}-sim-${rec.book_id}`}
                                book={rec}
                                variant="similar"
                                onReserve={handlePrepareReservation}
                                onCheckAvailability={handleCheckStockAction}
                              />
                            ))}
                          </div>
                        )}

                        {/* Inline Reservations List from Chat */}
                        {msg.reservations && (
                          <div className="w-full rounded-lg border border-stone-200 bg-white divide-y divide-stone-100 overflow-hidden">
                            {msg.reservations.length === 0 ? (
                              <p className="p-4 text-xs text-stone-600">
                                No existing reservations found for this student.
                              </p>
                            ) : (
                              msg.reservations.map((r) => (
                                <div
                                  key={`${msg.id}-res-${r.reservation_id}`}
                                  className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-stone-900 truncate">
                                      {r.book_title || r.book_id}
                                    </p>
                                    <p className="text-stone-500 font-mono mt-0.5">
                                      {r.reservation_id} · {r.book_id}
                                    </p>
                                  </div>
                                  <span
                                    className={`font-semibold whitespace-nowrap shrink-0 ${
                                      r.status === 'ACTIVE' ? 'text-[#b91c1c]' : 'text-stone-500'
                                    }`}
                                  >
                                    {r.status === 'ACTIVE'
                                      ? 'Active'
                                      : r.status === 'RETURNED'
                                        ? 'Returned'
                                        : 'Cancelled'}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        )}

                        {/* Explicit Reservation Confirmation Card */}
                        {msg.pendingConfirmation && (
                          <div className="w-full">
                            <ConfirmationCard
                              confirmation={msg.pendingConfirmation}
                              dismissed={msg.confirmationDismissed}
                              errorMessage={msg.confirmationError}
                              submitting={confirmingMsgId === msg.id}
                              onConfirm={() => handleConfirmReservation(msg)}
                              onCancel={() => handleCancelProposal(msg)}
                            />
                          </div>
                        )}

                        {/* Reservation Success Notification */}
                        {msg.confirmedReservation && (
                          <div className="w-full">
                            <SuccessNotificationCard
                              reservation={msg.confirmedReservation}
                              onViewHistory={() => setActiveTab('reservations')}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {sending && (
                    <div className="flex items-start">
                      <div className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-600">
                        Coordinator Agent is delegating to MCP library tools...
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick Prompts + Composer */}
                <div className="border-t border-stone-200 p-4 space-y-3 bg-stone-50/50 rounded-b-xl">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={sending}
                        onClick={() => sendChatMessage(prompt)}
                        className="px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-md hover:border-[#ea580c] hover:text-[#c2410c] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
                    <input
                      ref={chatInputRef}
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask for a book title, author, subject, or check availability..."
                      disabled={sending}
                      aria-label="Message Smart Library Assistant"
                      className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#b91c1c]/25 focus:border-[#b91c1c] disabled:bg-stone-100"
                    />
                    <button
                      type="submit"
                      disabled={sending || !chatInput.trim()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#b91c1c] rounded-lg hover:bg-[#991b1b] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </section>

              {/* Right Column: Student Reservations + Live MCP Agent Activity (~33%) */}
              <aside className="lg:col-span-4 space-y-6">
                {/* Reservation History Summary */}
                <section className="rounded-xl border border-stone-200 bg-white p-5">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-100">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-stone-900">
                        My Reservations
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {activeStudent
                          ? `${activeStudent.student_name} · ${activeStudent.student_id}`
                          : 'No student selected'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStudentModalOpen(true)}
                      className="text-xs font-medium text-[#b91c1c] hover:text-[#991b1b] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                    >
                      Switch ID
                    </button>
                  </div>

                  {reservationsLoading ? (
                    <p className="py-6 text-xs text-stone-500 text-center">Loading holds...</p>
                  ) : activeHolds.length === 0 ? (
                    <p className="py-5 text-xs text-stone-600">
                      No active reservations right now. Search for an available book to reserve a copy.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-stone-100">
                      {activeHolds.slice(0, 4).map((res) => (
                        <div key={res.reservation_id} className="py-3 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-stone-900 truncate">
                              {res.book_title || res.book_id}
                            </p>
                            <p className="text-[11px] font-mono text-stone-500 mt-0.5">
                              {res.reservation_id}
                            </p>
                            {res.shelf_location && (
                              <p className="text-[11px] text-stone-500 mt-0.5 truncate">
                                {res.shelf_location}
                              </p>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-[#b91c1c] shrink-0">
                            Active
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab('reservations')}
                    className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-stone-800 bg-stone-50 border border-stone-200 rounded-md hover:bg-stone-100 transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#ea580c]" />
                    <span>Open Full Reservation History</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </section>

                {/* Real Executed MCP Agent Activity */}
                <section className="rounded-xl border border-stone-200 bg-white p-5">
                  <div className="pb-3 border-b border-stone-100 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-stone-900">
                        MCP Tool Activity
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Recent JSON-RPC 2.0 agent calls
                      </p>
                    </div>
                    <span className="font-mono text-xs text-stone-500 tabular-nums">
                      {agentActivity.length}
                    </span>
                  </div>

                  {agentActivity.length === 0 ? (
                    <p className="py-5 text-xs text-stone-500">
                      Tool calls executed by the Search, Availability, Recommendation, and Reservation agents will appear here.
                    </p>
                  ) : (
                    <ol className="mt-3 divide-y divide-stone-100 max-h-80 overflow-y-auto">
                      {agentActivity.slice(0, 8).map((entry) => (
                        <li key={entry.id} className="py-2.5 space-y-0.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-stone-900 truncate">
                              {entry.agent}
                            </span>
                            <span className="font-mono text-[11px] text-stone-500 shrink-0 tabular-nums">
                              {entry.duration_ms}ms
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-[#c2410c] truncate">
                            {entry.tool}({Object.values(entry.args).map((v) => String(v)).join(', ')})
                          </p>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-stone-600">
                            <span className="truncate">{entry.summary}</span>
                            <span className="inline-flex items-center gap-1 text-stone-400 shrink-0">
                              <Clock className="w-3 h-3" />
                              <span className="tabular-nums">
                                {new Date(entry.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab('architecture')}
                    className="mt-3 w-full py-2 px-3 text-xs font-medium text-[#b91c1c] border border-red-200 bg-[#fef2f2]/50 rounded-md hover:bg-[#fef2f2] transition-colors cursor-pointer"
                  >
                    Explore MCP Server &amp; Agents
                  </button>
                </section>
              </aside>
            </div>
          </div>
        )}

        {activeTab === 'catalog' && (
          <CatalogView
            books={books}
            loading={booksLoading}
            onCheckAvailability={handleCheckStockAction}
            onReserve={handlePrepareReservation}
            onFindSimilar={handleFindSimilarAction}
          />
        )}

        {activeTab === 'reservations' && (
          <ReservationsView
            students={students}
            activeStudent={activeStudent}
            reservations={reservations}
            loading={reservationsLoading}
            error={reservationsError}
            onLoadStudent={loadReservations}
            onCancelReservation={handleCancelActiveReservation}
          />
        )}

        {activeTab === 'architecture' && <ArchitectureView />}
      </main>

      <footer className="border-t border-stone-200 bg-white mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
          <span>Smart Library Assistant · College Library Service</span>
          <span>SQLite transactional database · MCP JSON-RPC 2.0 · Explicit reservation confirmation</span>
        </div>
      </footer>

      <StudentModal
        open={studentModalOpen}
        students={students}
        activeStudent={activeStudent}
        onSelect={handleSelectStudent}
        onClear={() => {
          setActiveStudent(null);
          setReservations([]);
        }}
        onClose={() => setStudentModalOpen(false)}
      />
    </div>
  );
}

export interface BookRecord {
  book_id: string;
  title: string;
  author: string;
  category: string;
  description: string;
  total_copies: number;
  available_copies: number;
  shelf_location: string;
  published_year: number;
  keywords: string;
  cover_key: string;
}

export interface BookSearchResult {
  book_id: string;
  title: string;
  author: string;
  category: string;
  description: string;
  shelf_location: string;
  available_copies: number;
  total_copies: number;
  availability_status: 'AVAILABLE' | 'UNAVAILABLE';
  published_year: number;
  cover_key: string;
}

export interface AvailabilityResult {
  book_id: string;
  title: string;
  author: string;
  category: string;
  availability_status: 'AVAILABLE' | 'UNAVAILABLE';
  total_copies: number;
  available_copies: number;
  shelf_location: string;
  cover_key: string;
}

export interface SimilarBookResult extends BookSearchResult {
  similarity_reason: string;
  match_score: number;
}

export interface StudentPublic {
  student_id: string;
  student_name: string;
  department: string;
  email_masked: string;
}

export interface ReservationRecord {
  reservation_id: string;
  book_id: string;
  student_id: string;
  reservation_date: string;
  status: 'ACTIVE' | 'CANCELLED' | 'RETURNED';
  book_title?: string;
  book_author?: string;
  shelf_location?: string;
  category?: string;
  cover_key?: string;
}

export interface PendingConfirmation {
  confirmation_token: string;
  book_id: string;
  book_title: string;
  book_author: string;
  category: string;
  shelf_location: string;
  available_copies: number;
  total_copies: number;
  cover_key: string;
  student_id: string;
  student_name: string;
  department: string;
  expires_at: string;
}

export interface AgentTraceEntry {
  id: string;
  agent: 'Coordinator Agent' | 'Search Agent' | 'Availability Agent' | 'Recommendation Agent' | 'Reservation Agent';
  tool: string;
  rpc_id: string;
  args: Record<string, unknown>;
  status: 'success' | 'error' | 'awaiting_confirmation';
  summary: string;
  duration_ms: number;
  timestamp: string;
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: 'initialize' | 'tools/list' | 'tools/call';
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface ChatMessagePayload {
  role: 'user' | 'assistant';
  text: string;
  books?: BookSearchResult[];
  availability?: AvailabilityResult[];
  similarBooks?: {
    source_book_id: string;
    source_book_title: string;
    recommendations: SimilarBookResult[];
  };
  reservations?: ReservationRecord[];
  pendingConfirmation?: PendingConfirmation;
  confirmedReservation?: ReservationRecord;
  agentTrace?: AgentTraceEntry[];
  timestamp: string;
}

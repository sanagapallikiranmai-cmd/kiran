import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  discardConfirmationToken,
  isAiConfigured,
  ReservationAgent,
  runCoordinatorAgent,
} from './server/agents.ts';
import {
  cancelReservationTx,
  getBookById,
  getDb,
  getPublicStudents,
  listAllBooks,
} from './server/db.ts';
import {
  callMcpTool,
  handleMcpJsonRpc,
  MCP_TOOLS,
} from './server/mcpServer.ts';
import type { JsonRpcRequest } from './server/types.ts';

// Initialize SQLite database and validate seed on startup
getDb();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));

// Health check (never exposes API keys or secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    database: 'sqlite',
    mcpProtocol: '2024-11-05',
    toolCount: MCP_TOOLS.length,
    aiConfigured: isAiConfigured(),
  });
});

// Official MCP JSON-RPC 2.0 endpoint
// Note: reserve_book cannot bypass explicit UI confirmation when called directly here
app.post('/api/mcp', (req, res) => {
  const rpcRequest = req.body as JsonRpcRequest;
  const response = handleMcpJsonRpc(rpcRequest, { allowReserveExecution: false });
  res.json(response);
});

// Library catalog endpoints
app.get('/api/books', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  if (query) {
    const result = callMcpTool<{ ok: boolean; books: unknown[] }>('search_books', { query });
    res.json({ ok: true, books: result.data.books ?? [] });
    return;
  }

  const books = listAllBooks(category).map((book) => ({
    book_id: book.book_id,
    title: book.title,
    author: book.author,
    category: book.category,
    description: book.description,
    shelf_location: book.shelf_location,
    available_copies: book.available_copies,
    total_copies: book.total_copies,
    availability_status: book.available_copies > 0 ? 'AVAILABLE' : 'UNAVAILABLE',
    published_year: book.published_year,
    cover_key: book.cover_key,
  }));
  res.json({ ok: true, books });
});

app.get('/api/books/:bookId', (req, res) => {
  const book = getBookById(req.params.bookId);
  if (!book) {
    res.status(404).json({ ok: false, error: 'Book not found.' });
    return;
  }
  const similar = callMcpTool('find_similar_books', { book_id: book.book_id });
  res.json({
    ok: true,
    book: {
      book_id: book.book_id,
      title: book.title,
      author: book.author,
      category: book.category,
      description: book.description,
      shelf_location: book.shelf_location,
      available_copies: book.available_copies,
      total_copies: book.total_copies,
      availability_status: book.available_copies > 0 ? 'AVAILABLE' : 'UNAVAILABLE',
      published_year: book.published_year,
      cover_key: book.cover_key,
    },
    similar: similar.data,
  });
});

// Public student directory (emails are masked)
app.get('/api/students', (_req, res) => {
  res.json({ ok: true, students: getPublicStudents() });
});

app.get('/api/students/:studentId/reservations', (req, res) => {
  const studentId = req.params.studentId.trim();
  const result = ReservationAgent.getStudentReservations(studentId);
  if (!result.data.ok) {
    res.status(404).json({ ok: false, error: result.data.error || 'Student not found.', trace: result.trace });
    return;
  }
  res.json({ ...result.data, trace: result.trace });
});

// Explicit reservation preparation endpoint (returns server-issued confirmation token)
app.post('/api/reservations/prepare', (req, res) => {
  const bookId = typeof req.body?.book_id === 'string' ? req.body.book_id : '';
  const studentId = typeof req.body?.student_id === 'string' ? req.body.student_id : '';

  if (!bookId.trim() || !studentId.trim()) {
    res.status(400).json({ ok: false, error: 'Both book_id and student_id are required.' });
    return;
  }

  const prep = ReservationAgent.prepareReservation(bookId, studentId);
  if (!prep.ok) {
    res.status(prep.code === 'INVALID_STUDENT_ID' || prep.code === 'BOOK_NOT_FOUND' ? 404 : 409).json({
      ok: false,
      code: prep.code,
      error: prep.error,
      similarBooks: prep.similarBooks,
      traces: prep.traces,
    });
    return;
  }

  res.json({
    ok: true,
    confirmation: prep.confirmation,
    traces: prep.traces,
  });
});

// Explicit reservation confirmation endpoint (executes MCP reserve_book transactionally)
app.post('/api/reservations/confirm', (req, res) => {
  const token = typeof req.body?.confirmation_token === 'string' ? req.body.confirmation_token : '';
  const bookId = typeof req.body?.book_id === 'string' ? req.body.book_id : '';
  const studentId = typeof req.body?.student_id === 'string' ? req.body.student_id : '';
  const confirmed = req.body?.confirmed === true;

  if (!confirmed) {
    if (token) discardConfirmationToken(token);
    res.status(400).json({ ok: false, error: 'Explicit confirmation is required before reserving.' });
    return;
  }

  if (!token || !bookId || !studentId) {
    res.status(400).json({ ok: false, error: 'Missing confirmation token, book_id, or student_id.' });
    return;
  }

  const result = ReservationAgent.executeConfirmedReservation(token, bookId, studentId);
  if (!result.ok) {
    res.status(409).json({
      ok: false,
      code: result.code,
      error: result.error,
      trace: result.trace,
    });
    return;
  }

  res.json({
    ok: true,
    reservation: result.reservation,
    remaining_copies: result.remainingCopies,
    trace: result.trace,
  });
});

app.post('/api/reservations/cancel-proposal', (req, res) => {
  const token = typeof req.body?.confirmation_token === 'string' ? req.body.confirmation_token : '';
  if (token) discardConfirmationToken(token);
  res.json({ ok: true });
});

app.post('/api/reservations/cancel', (req, res) => {
  const reservationId = typeof req.body?.reservation_id === 'string' ? req.body.reservation_id : '';
  const studentId = typeof req.body?.student_id === 'string' ? req.body.student_id : '';

  if (!reservationId.trim() || !studentId.trim()) {
    res.status(400).json({ ok: false, error: 'reservation_id and student_id are required.' });
    return;
  }

  const result = cancelReservationTx(reservationId, studentId);
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error });
    return;
  }
  res.json({ ok: true, reservation: result.reservation });
});

// Multi-Agent Coordinator Chat Endpoint
app.post('/api/chat', async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const activeStudentId =
    typeof req.body?.student_id === 'string' && req.body.student_id.trim()
      ? req.body.student_id.trim().toUpperCase()
      : undefined;

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const history: Array<{ role: 'user' | 'assistant'; text: string }> = rawHistory
    .filter(
      (entry: unknown): entry is { role: 'user' | 'assistant'; text: string } =>
        Boolean(
          entry &&
            typeof entry === 'object' &&
            ((entry as { role?: unknown }).role === 'user' ||
              (entry as { role?: unknown }).role === 'assistant') &&
            typeof (entry as { text?: unknown }).text === 'string'
        )
    )
    .map((entry: { role: 'user' | 'assistant'; text: string }) => ({
      role: entry.role,
      text: entry.text.slice(0, 2000),
    }));

  if (!message) {
    res.status(400).json({ ok: false, error: 'Message cannot be empty.' });
    return;
  }

  if (message.length > 1000) {
    res.status(400).json({ ok: false, error: 'Message is too long (maximum 1000 characters).' });
    return;
  }

  const result = await runCoordinatorAgent({
    message,
    history,
    activeStudentId,
  });

  if (!result.ok) {
    res.status(result.status).json({ ok: false, error: result.error });
    return;
  }

  res.json({
    ok: true,
    ...result.response,
    timestamp: new Date().toISOString(),
  });
});

// Mount Vite in development or static dist in production
async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const configured = isAiConfigured();
    console.log(
      `Smart Library Assistant server running at http://localhost:${PORT} (SQLite ready, MCP JSON-RPC 2.0 at /api/mcp, Gemini API configured: ${configured})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

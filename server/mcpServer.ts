import crypto from 'node:crypto';
import {
  getBookById,
  getStudentByIdPublic,
  getStudentReservationsDb,
  listAllBooks,
  reserveBookTx,
  searchBooksDb,
} from './db.ts';
import type {
  AvailabilityResult,
  BookRecord,
  BookSearchResult,
  JsonRpcRequest,
  JsonRpcResponse,
  SimilarBookResult,
} from './types.ts';

export const MCP_PROTOCOL_VERSION = '2024-11-05';

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required: string[];
  };
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'search_books',
    description:
      'Search library books by title, author, subject, category, or keywords. Supports partial and keyword-based matching.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query (title, author, subject, book ID, or keywords).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'check_availability',
    description:
      'Check real-time availability for a specific book by book_id, returning availability status, total copies, available copies, and shelf location.',
    inputSchema: {
      type: 'object',
      properties: {
        book_id: {
          type: 'string',
          description: 'Unique library book identifier, e.g. BK-101.',
        },
      },
      required: ['book_id'],
    },
  },
  {
    name: 'reserve_book',
    description:
      'Reserve an available book for a validated student using a database transaction. STRICTLY requires explicit user confirmation (confirmed: true).',
    inputSchema: {
      type: 'object',
      properties: {
        book_id: {
          type: 'string',
          description: 'Unique book ID to reserve.',
        },
        student_id: {
          type: 'string',
          description: 'Validated student ID, e.g. STU-1001.',
        },
        confirmed: {
          type: 'boolean',
          description: 'Must be true only after explicit student confirmation.',
        },
      },
      required: ['book_id', 'student_id', 'confirmed'],
    },
  },
  {
    name: 'find_similar_books',
    description:
      'Recommend similar books based on category, author, subject, and keywords. Checks live availability and prioritizes available alternatives.',
    inputSchema: {
      type: 'object',
      properties: {
        book_id: {
          type: 'string',
          description: 'Reference book ID to find alternatives for.',
        },
      },
      required: ['book_id'],
    },
  },
  {
    name: 'get_student_reservations',
    description:
      'Retrieve existing reservations for a validated student ID, showing reservation ID, book title, reservation date, and status.',
    inputSchema: {
      type: 'object',
      properties: {
        student_id: {
          type: 'string',
          description: 'Validated student ID, e.g. STU-1001.',
        },
      },
      required: ['student_id'],
    },
  },
];

function toSearchResult(book: BookRecord): BookSearchResult {
  return {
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
  };
}

function toAvailabilityResult(book: BookRecord): AvailabilityResult {
  return {
    book_id: book.book_id,
    title: book.title,
    author: book.author,
    category: book.category,
    availability_status: book.available_copies > 0 ? 'AVAILABLE' : 'UNAVAILABLE',
    total_copies: book.total_copies,
    available_copies: book.available_copies,
    shelf_location: book.shelf_location,
    cover_key: book.cover_key,
  };
}

function computeSimilarBooks(sourceBook: BookRecord): SimilarBookResult[] {
  const allBooks = listAllBooks();
  const sourceKeywords = new Set(
    `${sourceBook.category} ${sourceBook.keywords} ${sourceBook.title}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 3)
  );
  const sourceAuthors = new Set(
    sourceBook.author
      .toLowerCase()
      .split(/[,&]+/)
      .map((a) => a.trim())
      .filter(Boolean)
  );

  const candidates: SimilarBookResult[] = [];

  for (const candidate of allBooks) {
    if (candidate.book_id === sourceBook.book_id) continue;

    let score = 0;
    const reasons: string[] = [];

    if (candidate.category.toLowerCase() === sourceBook.category.toLowerCase()) {
      score += 45;
      reasons.push(`Same discipline (${candidate.category})`);
    }

    const candidateAuthors = candidate.author
      .toLowerCase()
      .split(/[,&]+/)
      .map((a) => a.trim());
    const sharedAuthor = candidateAuthors.some((a) =>
      Array.from(sourceAuthors).some((sa) => sa && (a.includes(sa) || sa.includes(a)))
    );
    if (sharedAuthor) {
      score += 35;
      reasons.push('Same author');
    }

    const candidateTokens = new Set(
      `${candidate.keywords} ${candidate.title} ${candidate.description}`
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length >= 3)
    );
    let overlapCount = 0;
    const sharedTerms: string[] = [];
    for (const kw of sourceKeywords) {
      if (candidateTokens.has(kw) && kw !== 'introduction' && kw !== 'modern' && kw !== 'and' && kw !== 'the' && kw !== 'for') {
        overlapCount += 1;
        if (sharedTerms.length < 3) sharedTerms.push(kw);
      }
    }
    if (overlapCount > 0) {
      score += overlapCount * 8;
      reasons.push(`Shared topics: ${sharedTerms.join(', ')}`);
    }

    if (score >= 16) {
      candidates.push({
        ...toSearchResult(candidate),
        match_score: score,
        similarity_reason: reasons.slice(0, 2).join(' · '),
      });
    }
  }

  // Strictly prioritize available alternatives first, then highest similarity score
  candidates.sort((a, b) => {
    const aAvail = a.available_copies > 0 ? 1 : 0;
    const bAvail = b.available_copies > 0 ? 1 : 0;
    if (bAvail !== aAvail) return bAvail - aAvail;
    return b.match_score - a.match_score;
  });

  return candidates.slice(0, 4);
}

export interface InternalMcpContext {
  allowReserveExecution?: boolean;
}

export function handleMcpJsonRpc(
  request: JsonRpcRequest,
  context: InternalMcpContext = {}
): JsonRpcResponse {
  if (!request || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id: request?.id ?? null,
      error: {
        code: -32600,
        message: 'Invalid JSON-RPC 2.0 request.',
      },
    };
  }

  const id = request.id ?? null;

  if (request.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        serverInfo: {
          name: 'smart-library-mcp-server',
          version: '1.0.0',
        },
        capabilities: {
          tools: {
            listChanged: false,
          },
        },
      },
    };
  }

  if (request.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOLS,
      },
    };
  }

  if (request.method === 'tools/call') {
    const params = request.params ?? {};
    const toolName = typeof params.name === 'string' ? params.name : '';
    const args =
      params.arguments && typeof params.arguments === 'object'
        ? (params.arguments as Record<string, unknown>)
        : {};

    try {
      const payload = executeTool(toolName, args, context);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(payload),
            },
          ],
          structuredContent: payload,
          isError: Boolean((payload as { ok?: boolean }).ok === false),
        },
      };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32603,
          message: error instanceof Error ? error.message : 'Internal MCP tool execution error.',
        },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: {
      code: -32601,
      message: `Unsupported MCP method: ${request.method}`,
    },
  };
}

function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  context: InternalMcpContext
): Record<string, unknown> {
  switch (toolName) {
    case 'search_books': {
      const query = typeof args.query === 'string' ? args.query : '';
      const books = searchBooksDb(query).map(toSearchResult);
      return {
        ok: true,
        query,
        count: books.length,
        books,
      };
    }

    case 'check_availability': {
      const bookId = typeof args.book_id === 'string' ? args.book_id.trim() : '';
      if (!bookId) {
        return { ok: false, code: 'INVALID_ARGUMENT', error: 'book_id is required.' };
      }
      const book = getBookById(bookId);
      if (!book) {
        return {
          ok: false,
          code: 'BOOK_NOT_FOUND',
          error: `No book found with ID "${bookId}".`,
        };
      }
      return {
        ok: true,
        ...toAvailabilityResult(book),
      };
    }

    case 'find_similar_books': {
      const bookId = typeof args.book_id === 'string' ? args.book_id.trim() : '';
      if (!bookId) {
        return { ok: false, code: 'INVALID_ARGUMENT', error: 'book_id is required.' };
      }
      const sourceBook = getBookById(bookId);
      if (!sourceBook) {
        return {
          ok: false,
          code: 'BOOK_NOT_FOUND',
          error: `No book found with ID "${bookId}".`,
        };
      }
      const recommendations = computeSimilarBooks(sourceBook);
      return {
        ok: true,
        source_book_id: sourceBook.book_id,
        source_book_title: sourceBook.title,
        available_count: recommendations.filter((r) => r.availability_status === 'AVAILABLE').length,
        recommendations,
      };
    }

    case 'get_student_reservations': {
      const studentId = typeof args.student_id === 'string' ? args.student_id.trim() : '';
      if (!studentId) {
        return { ok: false, code: 'INVALID_ARGUMENT', error: 'student_id is required.' };
      }
      const student = getStudentByIdPublic(studentId);
      if (!student) {
        return {
          ok: false,
          code: 'INVALID_STUDENT_ID',
          error: `Student ID "${studentId.toUpperCase()}" was not found.`,
        };
      }
      const reservations = getStudentReservationsDb(student.student_id);
      return {
        ok: true,
        student: {
          student_id: student.student_id,
          student_name: student.student_name,
          department: student.department,
        },
        count: reservations.length,
        reservations,
      };
    }

    case 'reserve_book': {
      const bookId = typeof args.book_id === 'string' ? args.book_id.trim() : '';
      const studentId = typeof args.student_id === 'string' ? args.student_id.trim() : '';
      const confirmed = args.confirmed === true;

      if (!bookId || !studentId) {
        return {
          ok: false,
          code: 'INVALID_ARGUMENT',
          error: 'Both book_id and student_id are required.',
        };
      }

      if (!confirmed || !context.allowReserveExecution) {
        return {
          ok: false,
          code: 'CONFIRMATION_REQUIRED',
          error:
            'Reservations cannot be executed without explicit student confirmation via the confirmation card.',
        };
      }

      const result = reserveBookTx(bookId, studentId);
      if (!result.ok) {
        return {
          ok: false,
          code: result.code,
          error: result.error,
        };
      }

      return {
        ok: true,
        reservation: result.reservation,
        remaining_copies: result.remainingCopies,
      };
    }

    default:
      throw new Error(`Unknown MCP tool: ${toolName}`);
  }
}

export function callMcpTool<T = Record<string, unknown>>(
  toolName: string,
  args: Record<string, unknown>,
  context: InternalMcpContext = {}
): { rpcId: string; durationMs: number; data: T; isError: boolean } {
  const rpcId = `rpc-${crypto.randomBytes(4).toString('hex')}`;
  const started = Date.now();
  const rpcRequest: JsonRpcRequest = {
    jsonrpc: '2.0',
    id: rpcId,
    method: 'tools/call',
    params: {
      name: toolName,
      arguments: args,
    },
  };

  const rpcResponse = handleMcpJsonRpc(rpcRequest, context);
  const durationMs = Date.now() - started;

  if (rpcResponse.error) {
    return {
      rpcId,
      durationMs,
      data: { ok: false, error: rpcResponse.error.message } as T,
      isError: true,
    };
  }

  const result = rpcResponse.result as {
    structuredContent: T;
    isError?: boolean;
  };
  return {
    rpcId,
    durationMs,
    data: result.structuredContent,
    isError: Boolean(result.isError),
  };
}

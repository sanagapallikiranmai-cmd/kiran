import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  BookRecord,
  ReservationRecord,
  StudentPublic,
} from './types.ts';

const DB_PATH = path.resolve(
  process.cwd(),
  process.env.LIBRARY_DB_PATH || 'library.db'
);

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      book_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      total_copies INTEGER NOT NULL CHECK (total_copies >= 0),
      available_copies INTEGER NOT NULL CHECK (available_copies >= 0 AND available_copies <= total_copies),
      shelf_location TEXT NOT NULL,
      published_year INTEGER NOT NULL DEFAULT 2020,
      keywords TEXT NOT NULL DEFAULT '',
      cover_key TEXT NOT NULL DEFAULT 'editorial-crimson'
    );

    CREATE TABLE IF NOT EXISTS students (
      student_id TEXT PRIMARY KEY,
      student_name TEXT NOT NULL,
      department TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS reservations (
      reservation_id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      reservation_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'CANCELLED', 'RETURNED')),
      FOREIGN KEY (book_id) REFERENCES books(book_id),
      FOREIGN KEY (student_id) REFERENCES students(student_id)
    );

    CREATE INDEX IF NOT EXISTS idx_reservations_student ON reservations(student_id);
    CREATE INDEX IF NOT EXISTS idx_reservations_book_status ON reservations(book_id, status);
  `);

  seedIfEmpty(db);
  dbInstance = db;
  return db;
}

function seedIfEmpty(db: DatabaseSync): void {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM books').get() as { count: number };
  if (countRow.count > 0) {
    return;
  }

  const seedBooks: BookRecord[] = [
    {
      book_id: 'BK-101',
      title: 'Introduction to Algorithms',
      author: 'Thomas H. Cormen, Charles E. Leiserson',
      category: 'Computer Science',
      description: 'Comprehensive textbook covering graph theory, dynamic programming, greedy strategies, sorting networks, and amortized analysis for undergraduate and graduate computer science.',
      total_copies: 4,
      available_copies: 0,
      shelf_location: 'North Wing · Stack A2 · Shelf 04',
      published_year: 2022,
      keywords: 'algorithms data structures graphs dynamic programming complexity sorting cs',
      cover_key: 'algorithms',
    },
    {
      book_id: 'BK-102',
      title: 'Algorithm Design',
      author: 'Jon Kleinberg, Éva Tardos',
      category: 'Computer Science',
      description: 'Practical framework for designing algorithms using real-world problem scenarios, covering network flow, NP-completeness, approximation algorithms, and randomized methods.',
      total_copies: 5,
      available_copies: 3,
      shelf_location: 'North Wing · Stack A2 · Shelf 06',
      published_year: 2020,
      keywords: 'algorithms graphs network flow greedy dynamic programming approximation cs',
      cover_key: 'editorial-crimson',
    },
    {
      book_id: 'BK-103',
      title: 'The Algorithm Design Manual',
      author: 'Steven S. Skiena',
      category: 'Computer Science',
      description: 'Hands-on guide combining rigorous analysis with an extensive catalog of algorithmic problems, heuristics, combinatorial optimization, and software engineering case studies.',
      total_copies: 3,
      available_copies: 2,
      shelf_location: 'North Wing · Stack A2 · Shelf 08',
      published_year: 2021,
      keywords: 'algorithms data structures heuristics optimization graphs programming interviews cs',
      cover_key: 'editorial-orange',
    },
    {
      book_id: 'BK-104',
      title: 'Designing Data-Intensive Applications',
      author: 'Martin Kleppmann',
      category: 'Computer Science',
      description: 'Architectural deep dive into reliable, scalable, and maintainable software systems including replication, partitioning, transactions, consensus, and stream processing.',
      total_copies: 4,
      available_copies: 2,
      shelf_location: 'North Wing · Stack A3 · Shelf 02',
      published_year: 2023,
      keywords: 'distributed systems databases transactions replication scalability streaming software',
      cover_key: 'editorial-slate',
    },
    {
      book_id: 'BK-201',
      title: 'Artificial Intelligence: A Modern Approach',
      author: 'Stuart Russell, Peter Norvig',
      category: 'Artificial Intelligence',
      description: 'Foundational reference spanning intelligent agents, heuristic search, probabilistic reasoning, machine learning, natural language processing, and reinforcement learning.',
      total_copies: 3,
      available_copies: 0,
      shelf_location: 'East Hall · Stack B1 · Shelf 01',
      published_year: 2021,
      keywords: 'artificial intelligence search agents planning machine learning robotics nlp ml',
      cover_key: 'ai_systems',
    },
    {
      book_id: 'BK-202',
      title: 'Deep Learning Foundations and Concepts',
      author: 'Christopher M. Bishop, Hugh Bishop',
      category: 'Artificial Intelligence',
      description: 'Clear mathematical treatment of neural networks, backpropagation, transformers, diffusion models, probabilistic inference, and modern generative AI architectures.',
      total_copies: 5,
      available_copies: 4,
      shelf_location: 'East Hall · Stack B1 · Shelf 03',
      published_year: 2024,
      keywords: 'deep learning neural networks transformers machine learning generative ai probability',
      cover_key: 'editorial-orange',
    },
    {
      book_id: 'BK-203',
      title: 'Pattern Recognition and Machine Learning',
      author: 'Christopher M. Bishop',
      category: 'Artificial Intelligence',
      description: 'Rigorous introduction to Bayesian inference, kernel methods, graphical models, expectation-maximization, and statistical classification for AI researchers.',
      total_copies: 3,
      available_copies: 2,
      shelf_location: 'East Hall · Stack B1 · Shelf 05',
      published_year: 2019,
      keywords: 'machine learning statistics bayesian inference pattern recognition neural networks ai',
      cover_key: 'editorial-crimson',
    },
    {
      book_id: 'BK-204',
      title: 'Hands-On Machine Learning Systems',
      author: 'Aurélien Géron',
      category: 'Artificial Intelligence',
      description: 'Applied engineering textbook bridging scikit-learn workflows, gradient boosting, convolutional networks, sequence modeling, and production deployment pipelines.',
      total_copies: 4,
      available_copies: 3,
      shelf_location: 'East Hall · Stack B2 · Shelf 02',
      published_year: 2023,
      keywords: 'machine learning python deep learning deployment engineering artificial intelligence ml',
      cover_key: 'editorial-warm',
    },
    {
      book_id: 'BK-301',
      title: 'Introduction to Quantum Mechanics',
      author: 'David J. Griffiths, Darrell F. Schroeter',
      category: 'Physics',
      description: 'Accessible university course exploring wave functions, the Schrödinger equation, angular momentum, perturbation theory, scattering, and quantum entanglement.',
      total_copies: 3,
      available_copies: 0,
      shelf_location: 'Science Pavilion · Stack C4 · Shelf 02',
      published_year: 2020,
      keywords: 'quantum mechanics physics wave function schrodinger entanglement optics particles',
      cover_key: 'physics',
    },
    {
      book_id: 'BK-302',
      title: 'Principles of Quantum Computation',
      author: 'Michael A. Nielsen, Isaac L. Chuang',
      category: 'Physics',
      description: 'Authoritative guide to qubits, quantum circuits, Shor and Grover algorithms, quantum error correction, and information-theoretic entropy bounds.',
      total_copies: 4,
      available_copies: 2,
      shelf_location: 'Science Pavilion · Stack C4 · Shelf 04',
      published_year: 2022,
      keywords: 'quantum physics computation qubits algorithms entanglement information theory',
      cover_key: 'editorial-crimson',
    },
    {
      book_id: 'BK-303',
      title: 'Optics and Modern Photonics',
      author: 'Eugene Hecht',
      category: 'Physics',
      description: 'Visual exploration of geometric optics, electromagnetic waves, interference, diffraction, polarization, lasers, and fiber-optic communications.',
      total_copies: 4,
      available_copies: 3,
      shelf_location: 'Science Pavilion · Stack C3 · Shelf 07',
      published_year: 2021,
      keywords: 'optics waves physics photonics lasers diffraction interference electromagnetic',
      cover_key: 'editorial-orange',
    },
    {
      book_id: 'BK-401',
      title: 'Introduction to Linear Algebra',
      author: 'Gilbert Strang',
      category: 'Mathematics',
      description: 'Renowned text linking vector spaces, matrix factorizations, eigenvalues, singular value decomposition, and orthogonality directly to data science and engineering.',
      total_copies: 6,
      available_copies: 4,
      shelf_location: 'South Wing · Stack D1 · Shelf 01',
      published_year: 2023,
      keywords: 'linear algebra matrices vectors eigenvalues svd mathematics calculus data science',
      cover_key: 'mathematics',
    },
    {
      book_id: 'BK-402',
      title: 'Linear Algebra Done Right',
      author: 'Sheldon Axler',
      category: 'Mathematics',
      description: 'Proof-oriented approach focusing on linear maps, invariant subspaces, inner product spaces, and spectral theorems without early reliance on determinants.',
      total_copies: 4,
      available_copies: 2,
      shelf_location: 'South Wing · Stack D1 · Shelf 03',
      published_year: 2024,
      keywords: 'linear algebra proofs vector spaces spectral theorem pure mathematics eigenvalues',
      cover_key: 'editorial-slate',
    },
    {
      book_id: 'BK-403',
      title: 'Probability and Statistics for Engineers',
      author: 'Sheldon M. Ross',
      category: 'Mathematics',
      description: 'Rigorous foundation in random variables, conditional expectation, limit theorems, hypothesis testing, regression models, and stochastic processes.',
      total_copies: 5,
      available_copies: 3,
      shelf_location: 'South Wing · Stack D2 · Shelf 05',
      published_year: 2021,
      keywords: 'probability statistics regression stochastic mathematics engineering data inference',
      cover_key: 'editorial-warm',
    },
    {
      book_id: 'BK-501',
      title: 'Macroeconomics: Theory and Policy',
      author: 'N. Gregory Mankiw',
      category: 'Economics',
      description: 'Structured examination of national income, monetary systems, inflation dynamics, business cycles, fiscal policy, and open-economy equilibrium models.',
      total_copies: 3,
      available_copies: 0,
      shelf_location: 'West Atrium · Stack E2 · Shelf 03',
      published_year: 2022,
      keywords: 'economics macroeconomics policy inflation gdp monetary fiscal equilibrium',
      cover_key: 'economics',
    },
    {
      book_id: 'BK-502',
      title: 'Game Theory and Strategic Thinking',
      author: 'Avinash K. Dixit, Susan Skeath',
      category: 'Economics',
      description: 'Clear presentation of Nash equilibrium, sequential games, mixed strategies, auctions, bargaining, and mechanism design across economics and computing.',
      total_copies: 4,
      available_copies: 3,
      shelf_location: 'West Atrium · Stack E2 · Shelf 05',
      published_year: 2021,
      keywords: 'economics game theory strategy nash equilibrium auctions bargaining policy',
      cover_key: 'editorial-crimson',
    },
  ];

  const seedStudents = [
    {
      student_id: 'STU-1001',
      student_name: 'Aarav Patel',
      department: 'Computer Science',
      email: 'aarav.patel@university.edu',
    },
    {
      student_id: 'STU-1002',
      student_name: 'Maya Lin',
      department: 'Artificial Intelligence',
      email: 'maya.lin@university.edu',
    },
    {
      student_id: 'STU-1003',
      student_name: 'Daniel Brooks',
      department: 'Physics',
      email: 'daniel.brooks@university.edu',
    },
    {
      student_id: 'STU-1004',
      student_name: 'Priya Nair',
      department: 'Mathematics',
      email: 'priya.nair@university.edu',
    },
    {
      student_id: 'STU-1005',
      student_name: 'Lucas Fernandez',
      department: 'Economics',
      email: 'lucas.fernandez@university.edu',
    },
    {
      student_id: 'STU-1006',
      student_name: 'Sophia Kim',
      department: 'Electrical Engineering',
      email: 'sophia.kim@university.edu',
    },
  ];

  const seedReservations = [
    {
      reservation_id: 'RES-2026-8412A1',
      book_id: 'BK-102',
      student_id: 'STU-1001',
      reservation_date: '2026-12-20T10:15:00.000Z',
      status: 'ACTIVE',
    },
    {
      reservation_id: 'RES-2026-7390B4',
      book_id: 'BK-401',
      student_id: 'STU-1001',
      reservation_date: '2026-11-04T14:40:00.000Z',
      status: 'RETURNED',
    },
    {
      reservation_id: 'RES-2026-6125C9',
      book_id: 'BK-203',
      student_id: 'STU-1002',
      reservation_date: '2026-12-22T09:30:00.000Z',
      status: 'ACTIVE',
    },
    {
      reservation_id: 'RES-2026-5048D2',
      book_id: 'BK-302',
      student_id: 'STU-1003',
      reservation_date: '2026-12-23T16:10:00.000Z',
      status: 'ACTIVE',
    },
    {
      reservation_id: 'RES-2026-4419E7',
      book_id: 'BK-502',
      student_id: 'STU-1005',
      reservation_date: '2026-12-25T11:20:00.000Z',
      status: 'ACTIVE',
    },
  ];

  const insertBook = db.prepare(`
    INSERT INTO books (
      book_id, title, author, category, description,
      total_copies, available_copies, shelf_location,
      published_year, keywords, cover_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertStudent = db.prepare(`
    INSERT INTO students (student_id, student_name, department, email)
    VALUES (?, ?, ?, ?)
  `);

  const insertReservation = db.prepare(`
    INSERT INTO reservations (reservation_id, book_id, student_id, reservation_date, status)
    VALUES (?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const book of seedBooks) {
      insertBook.run(
        book.book_id,
        book.title,
        book.author,
        book.category,
        book.description,
        book.total_copies,
        book.available_copies,
        book.shelf_location,
        book.published_year,
        book.keywords,
        book.cover_key
      );
    }
    for (const student of seedStudents) {
      insertStudent.run(
        student.student_id,
        student.student_name,
        student.department,
        student.email
      );
    }
    for (const res of seedReservations) {
      insertReservation.run(
        res.reservation_id,
        res.book_id,
        res.student_id,
        res.reservation_date,
        res.status
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function listAllBooks(category?: string): BookRecord[] {
  const db = getDb();
  if (category && category !== 'All') {
    return db
      .prepare('SELECT * FROM books WHERE LOWER(category) = LOWER(?) ORDER BY book_id ASC')
      .all(category) as unknown as BookRecord[];
  }
  return db
    .prepare('SELECT * FROM books ORDER BY book_id ASC')
    .all() as unknown as BookRecord[];
}

export function getBookById(bookId: string): BookRecord | null {
  const db = getDb();
  const normalized = bookId.trim().toUpperCase();
  const row = db
    .prepare('SELECT * FROM books WHERE UPPER(book_id) = ?')
    .get(normalized) as unknown as BookRecord | undefined;
  return row ?? null;
}

export function searchBooksDb(query: string): BookRecord[] {
  const db = getDb();
  const trimmed = query.trim();
  if (!trimmed) {
    return listAllBooks().slice(0, 8);
  }

  const tokens = trimmed
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return [];
  }

  const phrasePattern = `%${trimmed.toLowerCase()}%`;
  const allBooks = listAllBooks();

  const scored = allBooks
    .map((book) => {
      const title = book.title.toLowerCase();
      const author = book.author.toLowerCase();
      const category = book.category.toLowerCase();
      const description = book.description.toLowerCase();
      const keywords = book.keywords.toLowerCase();
      const id = book.book_id.toLowerCase();

      let score = 0;
      if (id === trimmed.toLowerCase()) score += 100;
      if (title.includes(trimmed.toLowerCase())) score += 40;
      if (author.includes(trimmed.toLowerCase())) score += 30;
      if (category.includes(trimmed.toLowerCase())) score += 25;
      if (phrasePattern && description.includes(trimmed.toLowerCase())) score += 15;

      for (const token of tokens) {
        if (title.includes(token)) score += 14;
        if (author.includes(token)) score += 10;
        if (category.includes(token)) score += 9;
        if (keywords.includes(token)) score += 8;
        if (description.includes(token)) score += 4;
      }

      return { book, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.book.available_copies - a.book.available_copies;
    });

  return scored.slice(0, 8).map((item) => item.book);
}

export function getPublicStudents(): StudentPublic[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT student_id, student_name, department, email FROM students ORDER BY student_id ASC')
    .all() as unknown as Array<{
      student_id: string;
      student_name: string;
      department: string;
      email: string;
    }>;

  return rows.map((row) => ({
    student_id: row.student_id,
    student_name: row.student_name,
    department: row.department,
    email_masked: maskEmail(row.email),
  }));
}

export function getStudentByIdPublic(studentId: string): StudentPublic | null {
  const db = getDb();
  const normalized = studentId.trim().toUpperCase();
  const row = db
    .prepare('SELECT student_id, student_name, department, email FROM students WHERE UPPER(student_id) = ?')
    .get(normalized) as unknown as {
      student_id: string;
      student_name: string;
      department: string;
      email: string;
    } | undefined;

  if (!row) return null;
  return {
    student_id: row.student_id,
    student_name: row.student_name,
    department: row.department,
    email_masked: maskEmail(row.email),
  };
}

export function getStudentReservationsDb(studentId: string): ReservationRecord[] {
  const db = getDb();
  const normalized = studentId.trim().toUpperCase();
  const rows = db
    .prepare(`
      SELECT
        r.reservation_id,
        r.book_id,
        r.student_id,
        r.reservation_date,
        r.status,
        b.title AS book_title,
        b.author AS book_author,
        b.shelf_location,
        b.category,
        b.cover_key
      FROM reservations r
      INNER JOIN books b ON b.book_id = r.book_id
      WHERE UPPER(r.student_id) = ?
      ORDER BY r.reservation_date DESC
    `)
    .all(normalized) as unknown as ReservationRecord[];

  return rows;
}

export function findActiveReservation(bookId: string, studentId: string): ReservationRecord | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT reservation_id, book_id, student_id, reservation_date, status
      FROM reservations
      WHERE UPPER(book_id) = ? AND UPPER(student_id) = ? AND status = 'ACTIVE'
      LIMIT 1
    `)
    .get(bookId.trim().toUpperCase(), studentId.trim().toUpperCase()) as unknown as
    | ReservationRecord
    | undefined;
  return row ?? null;
}

export function reserveBookTx(
  bookId: string,
  studentId: string
): { ok: true; reservation: ReservationRecord; remainingCopies: number } | { ok: false; code: string; error: string } {
  const db = getDb();
  const normalizedBookId = bookId.trim().toUpperCase();
  const normalizedStudentId = studentId.trim().toUpperCase();

  db.exec('BEGIN IMMEDIATE');
  try {
    const student = db
      .prepare('SELECT student_id FROM students WHERE UPPER(student_id) = ?')
      .get(normalizedStudentId) as { student_id: string } | undefined;

    if (!student) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'INVALID_STUDENT_ID',
        error: `Student ID "${normalizedStudentId}" was not found in the university directory.`,
      };
    }

    const book = db
      .prepare('SELECT * FROM books WHERE UPPER(book_id) = ?')
      .get(normalizedBookId) as unknown as BookRecord | undefined;

    if (!book) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'BOOK_NOT_FOUND',
        error: `Book ID "${normalizedBookId}" does not exist in the catalog.`,
      };
    }

    const duplicate = db
      .prepare(`
        SELECT reservation_id FROM reservations
        WHERE book_id = ? AND student_id = ? AND status = 'ACTIVE'
        LIMIT 1
      `)
      .get(book.book_id, student.student_id) as { reservation_id: string } | undefined;

    if (duplicate) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'DUPLICATE_RESERVATION',
        error: `Student ${student.student_id} already has an active reservation (${duplicate.reservation_id}) for "${book.title}".`,
      };
    }

    if (book.available_copies <= 0) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'UNAVAILABLE',
        error: `"${book.title}" currently has 0 available copies and cannot be reserved.`,
      };
    }

    const updateResult = db
      .prepare(`
        UPDATE books
        SET available_copies = available_copies - 1
        WHERE book_id = ? AND available_copies > 0
      `)
      .run(book.book_id);

    if (updateResult.changes !== 1) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        code: 'OVERBOOKING_PREVENTED',
        error: `Unable to reserve "${book.title}" because the last copy was just claimed.`,
      };
    }

    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const reservationId = `RES-${new Date().getFullYear()}-${suffix}`;
    const reservationDate = new Date().toISOString();

    db.prepare(`
      INSERT INTO reservations (reservation_id, book_id, student_id, reservation_date, status)
      VALUES (?, ?, ?, ?, 'ACTIVE')
    `).run(reservationId, book.book_id, student.student_id, reservationDate);

    const updatedBook = db
      .prepare('SELECT available_copies FROM books WHERE book_id = ?')
      .get(book.book_id) as { available_copies: number };

    db.exec('COMMIT');

    return {
      ok: true,
      remainingCopies: updatedBook.available_copies,
      reservation: {
        reservation_id: reservationId,
        book_id: book.book_id,
        student_id: student.student_id,
        reservation_date: reservationDate,
        status: 'ACTIVE',
        book_title: book.title,
        book_author: book.author,
        shelf_location: book.shelf_location,
        category: book.category,
        cover_key: book.cover_key,
      },
    };
  } catch (error) {
    db.exec('ROLLBACK');
    return {
      ok: false,
      code: 'DB_TRANSACTION_ERROR',
      error: error instanceof Error ? error.message : 'Database transaction failed.',
    };
  }
}

export function cancelReservationTx(
  reservationId: string,
  studentId: string
): { ok: true; reservation: ReservationRecord } | { ok: false; error: string } {
  const db = getDb();
  const normalizedResId = reservationId.trim().toUpperCase();
  const normalizedStudentId = studentId.trim().toUpperCase();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare(`
        SELECT r.*, b.title AS book_title, b.author AS book_author, b.shelf_location, b.category, b.cover_key
        FROM reservations r
        INNER JOIN books b ON b.book_id = r.book_id
        WHERE UPPER(r.reservation_id) = ? AND UPPER(r.student_id) = ?
      `)
      .get(normalizedResId, normalizedStudentId) as unknown as ReservationRecord | undefined;

    if (!existing) {
      db.exec('ROLLBACK');
      return { ok: false, error: 'Active reservation not found for that Student ID.' };
    }

    if (existing.status !== 'ACTIVE') {
      db.exec('ROLLBACK');
      return { ok: false, error: `Reservation ${existing.reservation_id} is already ${existing.status.toLowerCase()}.` };
    }

    db.prepare(`UPDATE reservations SET status = 'CANCELLED' WHERE reservation_id = ?`).run(
      existing.reservation_id
    );
    db.prepare(`
      UPDATE books
      SET available_copies = MIN(total_copies, available_copies + 1)
      WHERE book_id = ?
    `).run(existing.book_id);

    db.exec('COMMIT');

    return {
      ok: true,
      reservation: {
        ...existing,
        status: 'CANCELLED',
      },
    };
  } catch (error) {
    db.exec('ROLLBACK');
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not cancel reservation.',
    };
  }
}

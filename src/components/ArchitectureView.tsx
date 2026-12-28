import { useEffect, useState } from 'react';
import { Play, Server, Database, ShieldCheck, ArrowRight } from 'lucide-react';
import type { McpToolSchema } from '../types';

const SPECIALIZED_AGENTS = [
  {
    index: '01',
    name: 'Coordinator Agent',
    role: 'Manages multi-turn workflow using Gemini Interactions API and delegates requests across specialized agents.',
    tool: 'Orchestration',
  },
  {
    index: '02',
    name: 'Search Agent',
    role: 'Searches book titles, authors, categories, and keywords with partial and relevance-ranked matching.',
    tool: 'search_books(query)',
  },
  {
    index: '03',
    name: 'Availability Agent',
    role: 'Verifies live stock counts, availability status, and shelf locations directly from SQLite.',
    tool: 'check_availability(book_id)',
  },
  {
    index: '04',
    name: 'Recommendation Agent',
    role: 'Identifies similar titles by discipline, author, and keywords while prioritizing available alternatives.',
    tool: 'find_similar_books(book_id)',
  },
  {
    index: '05',
    name: 'Reservation Agent',
    role: 'Validates Student IDs, retrieves reservation history, and commits holds ONLY after explicit confirmation.',
    tool: 'reserve_book / get_student_reservations',
  },
];

export function ArchitectureView() {
  const [tools, setTools] = useState<McpToolSchema[]>([]);
  const [selectedTool, setSelectedTool] = useState('search_books');
  const [argValue, setArgValue] = useState('algorithms');
  const [rpcPayload, setRpcPayload] = useState<string>('');
  const [rpcResponse, setRpcResponse] = useState<string>('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const fetchTools = async () => {
      const res = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'init-list',
          method: 'tools/list',
        }),
      });
      const json = await res.json();
      if (json?.result?.tools) {
        setTools(json.result.tools);
      }
    };
    fetchTools().catch(() => undefined);
  }, []);

  const handleSelectTool = (name: string) => {
    setSelectedTool(name);
    if (name === 'search_books') setArgValue('algorithms');
    else if (name === 'check_availability') setArgValue('BK-101');
    else if (name === 'find_similar_books') setArgValue('BK-101');
    else if (name === 'get_student_reservations') setArgValue('STU-1001');
    else setArgValue('BK-102');
    setRpcPayload('');
    setRpcResponse('');
  };

  const handleInvoke = async () => {
    setRunning(true);
    const args =
      selectedTool === 'search_books'
        ? { query: argValue }
        : selectedTool === 'get_student_reservations'
          ? { student_id: argValue }
          : selectedTool === 'reserve_book'
            ? { book_id: argValue, student_id: 'STU-1001', confirmed: false }
            : { book_id: argValue };

    const requestBody = {
      jsonrpc: '2.0',
      id: `ui-${Date.now().toString(36)}`,
      method: 'tools/call',
      params: {
        name: selectedTool,
        arguments: args,
      },
    };
    setRpcPayload(JSON.stringify(requestBody, null, 2));

    try {
      const res = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });
      const json = await res.json();
      setRpcResponse(JSON.stringify(json, null, 2));
    } catch (err) {
      setRpcResponse(
        JSON.stringify({ error: err instanceof Error ? err.message : 'Request failed' }, null, 2)
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-stone-200">
        <p className="text-xs font-medium text-[#ea580c]">Model Context Protocol · JSON-RPC 2.0</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-stone-900">
          Multi-Agent Architecture
        </h1>
        <p className="mt-1.5 text-sm text-stone-600 max-w-3xl">
          Every conversational turn runs through a Gemini Coordinator Agent that delegates strictly to specialized agents communicating over our JSON-RPC 2.0 MCP server backed by a transactional SQLite database.
        </p>
      </div>

      {/* Specialized Agents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SPECIALIZED_AGENTS.map((agent) => (
          <div
            key={agent.index}
            className="rounded-lg border border-stone-200 bg-white p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span className="font-mono font-semibold text-[#b91c1c]">{agent.index}</span>
                <span>{agent.tool}</span>
              </div>
              <h2 className="mt-2 font-display text-lg font-semibold text-stone-900">
                {agent.name}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{agent.role}</p>
            </div>
          </div>
        ))}

        {/* Database & Security card */}
        <div className="rounded-lg border border-orange-200 bg-[#fff7ed] p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#c2410c]">
              <ShieldCheck className="w-4 h-4" />
              <span>Transaction &amp; Confirmation Safety</span>
            </div>
            <h2 className="mt-2 font-display text-lg font-semibold text-stone-900">
              Enforced Guardrails
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs text-stone-700 leading-relaxed">
              <li className="flex items-start gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 text-[#ea580c] shrink-0 mt-0.5" />
                <span>Direct MCP calls to <span className="font-mono">reserve_book</span> reject unconfirmed executions.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 text-[#ea580c] shrink-0 mt-0.5" />
                <span>SQLite <span className="font-mono">BEGIN IMMEDIATE</span> prevents overbooking and duplicates.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 text-[#ea580c] shrink-0 mt-0.5" />
                <span>Book descriptions are wrapped as untrusted data for the Coordinator.</span>
              </li>
            </ul>
          </div>
          <div className="flex items-center gap-4 text-xs text-stone-600 pt-2 border-t border-orange-200/70">
            <span className="inline-flex items-center gap-1">
              <Server className="w-3.5 h-3.5 text-[#b91c1c]" />
              <span>/api/mcp</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Database className="w-3.5 h-3.5 text-[#b91c1c]" />
              <span>SQLite (WAL)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Live MCP JSON-RPC Explorer */}
      <section className="rounded-lg border border-stone-200 bg-white p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-stone-900">
              MCP JSON-RPC 2.0 Tool Explorer
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Test live tool calls directly against the server endpoint (<span className="font-mono">POST /api/mcp</span>). Notice how <span className="font-mono">reserve_book</span> blocks unconfirmed direct calls.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {tools.map((tool) => {
            const active = selectedTool === tool.name;
            return (
              <button
                key={tool.name}
                type="button"
                onClick={() => handleSelectTool(tool.name)}
                className={`px-3 py-1.5 rounded-md font-mono text-xs border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#b91c1c] bg-[#fef2f2] text-[#b91c1c] font-semibold'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300'
                }`}
              >
                {tool.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <label className="text-xs font-medium text-stone-600 shrink-0 sm:w-32">
            {selectedTool === 'search_books'
              ? 'query'
              : selectedTool === 'get_student_reservations'
                ? 'student_id'
                : 'book_id'}
          </label>
          <input
            type="text"
            value={argValue}
            onChange={(e) => setArgValue(e.target.value)}
            className="flex-1 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#b91c1c]/25 focus:border-[#b91c1c]"
          />
          <button
            type="button"
            disabled={running}
            onClick={handleInvoke}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] rounded-md hover:bg-[#991b1b] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running ? 'Sending...' : 'Send RPC Call'}</span>
          </button>
        </div>

        {(rpcPayload || rpcResponse) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <div>
              <p className="text-xs font-medium text-stone-500 mb-1.5">JSON-RPC Request</p>
              <pre className="rounded-md bg-stone-900 text-stone-100 p-4 text-xs font-mono overflow-x-auto max-h-80">
                {rpcPayload}
              </pre>
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500 mb-1.5">JSON-RPC Response</p>
              <pre className="rounded-md bg-stone-900 text-orange-100 p-4 text-xs font-mono overflow-x-auto max-h-80">
                {rpcResponse}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

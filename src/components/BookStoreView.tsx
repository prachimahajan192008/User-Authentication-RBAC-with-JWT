import { useEffect, useState } from 'react';
import {
  BookOpen,
  Code2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AuthSession, BookItem, WorkspaceTab } from '../types/api';

interface BookStoreViewProps {
  session: AuthSession | null;
  onNavigateAuth: (tab: WorkspaceTab) => void;
}

interface BookFormState {
  title: string;
  author: string;
  isbn: string;
  category: string;
  price: string;
  stock: string;
  published_year: string;
  description: string;
}

const EMPTY_FORM: BookFormState = {
  title: '',
  author: '',
  isbn: '',
  category: 'Backend Architecture',
  price: '39.00',
  stock: '10',
  published_year: '2025',
  description: '',
};

export function BookStoreView({ session, onNavigateAuth }: BookStoreViewProps) {
  const [books, setBooks] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showOpenApi, setShowOpenApi] = useState<boolean>(false);
  const [openApiJson, setOpenApiJson] = useState<string>('');
  const [editingBook, setEditingBook] = useState<BookItem | null>(null);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [form, setForm] = useState<BookFormState>(EMPTY_FORM);
  const [apiResponse, setApiResponse] = useState<{
    status: number;
    method: string;
    endpoint: string;
    body: unknown;
  } | null>(null);

  async function fetchBooks(searchTerm = search, category = selectedCategory) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (category !== 'All') params.set('category', category);
      const res = await fetch(`/api/books?${params.toString()}`);
      const data = (await res.json()) as { items: BookItem[] };
      setBooks(data.items ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchBooks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory]);

  async function loadOpenApi() {
    if (!openApiJson) {
      const res = await fetch('/api/openapi.json');
      const data = await res.json();
      setOpenApiJson(JSON.stringify(data, null, 2));
    }
    setShowOpenApi((prev) => !prev);
  }

  function openCreateModal() {
    setEditingBook(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function openEditModal(book: BookItem) {
    setEditingBook(book);
    setForm({
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      category: book.category,
      price: String(book.price),
      stock: String(book.stock),
      published_year: String(book.published_year),
      description: book.description,
    });
    setShowForm(true);
  }

  async function submitBookForm(e: React.FormEvent) {
    e.preventDefault();
    const isEdit = Boolean(editingBook);
    const endpoint = isEdit ? `/api/books/${editingBook!.id}` : '/api/books';
    const method = isEdit ? 'PUT' : 'POST';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (session?.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }

    const res = await fetch(endpoint, {
      method,
      headers,
      body: JSON.stringify({
        title: form.title,
        author: form.author,
        isbn: form.isbn,
        category: form.category,
        price: Number(form.price),
        stock: Number(form.stock),
        published_year: Number(form.published_year),
        description: form.description,
      }),
    });

    const data = await res.json();
    setApiResponse({ status: res.status, method, endpoint, body: data });

    if (res.ok) {
      setShowForm(false);
      setEditingBook(null);
      await fetchBooks();
    }
  }

  async function handleDeleteBook(book: BookItem) {
    const headers: Record<string, string> = {};
    if (session?.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }
    const res = await fetch(`/api/books/${book.id}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json();
    setApiResponse({
      status: res.status,
      method: 'DELETE',
      endpoint: `/api/books/${book.id}`,
      body: data,
    });
    if (res.ok) {
      await fetchBooks();
    }
  }

  async function handleTestValidation422() {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (session?.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }
    const res = await fetch('/api/books', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: 'A',
        author: '',
        isbn: 'INVALID-ISBN',
        category: '',
        price: -12.5,
        stock: -3,
      }),
    });
    const data = await res.json();
    setApiResponse({
      status: res.status,
      method: 'POST',
      endpoint: '/api/books',
      body: data,
    });
  }

  const categories = [
    'All',
    ...Array.from(new Set(books.map((b) => b.category))).filter(Boolean),
  ];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111918]">
            BookStore REST API &amp; Catalog
          </h1>
          <p className="mt-1 text-sm text-[#5A6B68]">
            Task 1 live CRUD endpoints backed by SQLite, strict field validation, and OpenAPI 3.1
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadOpenApi}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#C9D6D3] bg-white text-[#111918] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-[#0F6E6E]" />
            <span>{showOpenApi ? 'Hide OpenAPI JSON' : 'Inspect OpenAPI JSON'}</span>
          </button>
          <button
            type="button"
            onClick={handleTestValidation422}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#C9D6D3] bg-white text-[#111918] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
          >
            <span>Test 422 Validation</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6E6E] text-white hover:bg-[#0B5656] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Book</span>
          </button>
        </div>
      </div>

      {!session || session.user.role !== 'admin' ? (
        <div className="rounded-xl border border-[#D4E2DF] bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#394A47]">
            Read access (<code className="font-mono text-xs">GET /api/books</code>) is open. Write
            operations (<code className="font-mono text-xs">POST</code>,{' '}
            <code className="font-mono text-xs">PUT</code>,{' '}
            <code className="font-mono text-xs">DELETE</code>) require an{' '}
            <strong className="font-semibold text-[#111918]">admin</strong> JWT in{' '}
            <code className="font-mono text-xs">Authorization: Bearer</code>.
          </p>
          <button
            type="button"
            onClick={() => onNavigateAuth('auth')}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#EDF2F1] text-[#0F6E6E] hover:bg-[#DCE7E5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {session ? `Signed in as ${session.user.role} — Switch Role` : 'Claim or Sign In as Admin'}
          </button>
        </div>
      ) : null}

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#DCE4E2] rounded-xl p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchBooks(search, selectedCategory);
          }}
          className="flex items-center gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7C79] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by title, author, or ISBN..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-[#DCE4E2] bg-[#FAFBFB] text-[#111918] focus:outline-none focus:border-[#0F6E6E]"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#EDF2F1] text-[#111918] hover:bg-[#DFE8E6] cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-1 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#0F6E6E] text-white'
                  : 'text-[#526360] hover:bg-[#EDF2F1]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Live API Response Inspector */}
      {apiResponse && (
        <div className="rounded-xl border border-[#DCE4E2] bg-[#121C1B] text-[#E6F0EE] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#253533] flex items-center justify-between gap-4 text-xs font-mono">
            <div className="flex items-center gap-3">
              <span
                className={`font-semibold ${
                  apiResponse.status < 300
                    ? 'text-[#5EEAD4]'
                    : apiResponse.status === 422
                      ? 'text-[#FCD34D]'
                      : 'text-[#FCA5A5]'
                }`}
              >
                HTTP {apiResponse.status}
              </span>
              <span className="text-[#9BB0AC]">
                {apiResponse.method} {apiResponse.endpoint}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setApiResponse(null)}
              className="text-[#9BB0AC] hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <pre className="p-4 text-xs font-mono overflow-x-auto max-h-56">
            <code>{JSON.stringify(apiResponse.body, null, 2)}</code>
          </pre>
        </div>
      )}

      {/* OpenAPI 3.1.0 Spec Viewer */}
      {showOpenApi && (
        <div className="rounded-xl border border-[#DCE4E2] bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E6ECEA] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#111918] font-mono">
              GET /api/openapi.json — OpenAPI 3.1.0 Specification
            </span>
            <button
              type="button"
              onClick={() => setShowOpenApi(false)}
              className="text-xs text-[#5A6B68] hover:text-[#111918] cursor-pointer"
            >
              Close
            </button>
          </div>
          <pre className="p-4 text-xs font-mono bg-[#121C1B] text-[#E6F0EE] overflow-auto max-h-80">
            <code>{openApiJson}</code>
          </pre>
        </div>
      )}

      {/* Books Data Table */}
      <div className="rounded-xl border border-[#DCE4E2] bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-[#EEF2F1] animate-pulse" />
            ))}
          </div>
        ) : books.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-[#7C8E8B] mx-auto" />
            <p className="text-sm font-medium text-[#111918]">
              No books match your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('All');
                void fetchBooks('', 'All');
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#EDF2F1] text-[#111918] hover:bg-[#DFE8E6] cursor-pointer"
            >
              Reset Catalog Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6ECEA] bg-[#F8FAFA] text-xs font-semibold text-[#5A6B68]">
                  <th className="py-3 px-4">Title &amp; Author</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">ISBN</th>
                  <th className="py-3 px-4 text-right">Year</th>
                  <th className="py-3 px-4 text-right">Stock</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F1] text-sm">
                {books.map((book) => (
                  <tr key={book.id} className="hover:bg-[#F9FBFA] transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#111918]">{book.title}</div>
                      <div className="text-xs text-[#5A6B68] mt-0.5">{book.author}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#415350] whitespace-nowrap">
                      {book.category}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#415350] tabular-nums whitespace-nowrap">
                      {book.isbn}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-right text-[#415350] tabular-nums">
                      {book.published_year}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-right text-[#111918] tabular-nums">
                      {book.stock}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-right font-semibold text-[#111918] tabular-nums">
                      ${book.price.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${book.title}`}
                          onClick={() => openEditModal(book)}
                          className="p-1.5 rounded-md text-[#526360] hover:text-[#0F6E6E] hover:bg-[#EDF2F1] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${book.title}`}
                          onClick={() => handleDeleteBook(book)}
                          className="p-1.5 rounded-md text-[#526360] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Book Modal */}
      {showForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#111918]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#DCE4E2] rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-[#E6ECEA] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#111918]">
                {editingBook ? `Edit Book #${editingBook.id}` : 'Create Book Record'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-md text-[#5A6B68] hover:bg-[#EDF2F1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={submitBookForm} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block sm:col-span-2 text-xs font-medium text-[#415350]">
                  Title
                  <input
                    required
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>

                <label className="block text-xs font-medium text-[#415350]">
                  Author
                  <input
                    required
                    type="text"
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>

                <label className="block text-xs font-medium text-[#415350]">
                  ISBN (10 or 13 digits)
                  <input
                    required
                    type="text"
                    value={form.isbn}
                    onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                    placeholder="9781098156152"
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>

                <label className="block text-xs font-medium text-[#415350]">
                  Category
                  <input
                    required
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>

                <label className="block text-xs font-medium text-[#415350]">
                  Price (USD)
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>

                <label className="block text-xs font-medium text-[#415350]">
                  Stock Quantity
                  <input
                    required
                    type="number"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>

                <label className="block text-xs font-medium text-[#415350]">
                  Published Year
                  <input
                    required
                    type="number"
                    value={form.published_year}
                    onChange={(e) => setForm({ ...form, published_year: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>

                <label className="block sm:col-span-2 text-xs font-medium text-[#415350]">
                  Description
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                  />
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#DCE4E2] text-[#415350] hover:bg-[#F4F7F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6E6E] text-white hover:bg-[#0B5656] cursor-pointer"
                >
                  {editingBook ? 'Save Changes' : 'Send POST /api/books'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

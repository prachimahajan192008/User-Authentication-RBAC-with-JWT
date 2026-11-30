import { useEffect, useState } from 'react';
import {
  Container,
  Cpu,
  Database,
  Download,
  Play,
  RefreshCw,
} from 'lucide-react';
import type {
  AuthSession,
  BackgroundJobItem,
  DbSchemaSnapshot,
  WorkspaceTab,
} from '../types/api';

interface DatabaseJobsViewProps {
  session: AuthSession | null;
  onNavigateAuth: (tab: WorkspaceTab) => void;
  onOpenTaskPack: () => void;
}

const JOB_DEFINITIONS: Array<{
  type: BackgroundJobItem['job_type'];
  label: string;
  description: string;
}> = [
  {
    type: 'catalog_csv_export',
    label: 'Catalog CSV Export',
    description: 'Serializes live SQLite books table into a formula-safe RFC-4180 CSV file.',
  },
  {
    type: 'isbn_integrity_audit',
    label: 'ISBN Integrity Audit',
    description: 'Verifies 10/13-digit ISBN formats and detects uniqueness collisions.',
  },
  {
    type: 'inventory_restock_sync',
    label: 'Inventory Valuation Sync',
    description: 'Computes total catalog valuation and flags low-stock titles (< 10 units).',
  },
];

export function DatabaseJobsView({
  session,
  onNavigateAuth,
  onOpenTaskPack,
}: DatabaseJobsViewProps) {
  const [schema, setSchema] = useState<DbSchemaSnapshot | null>(null);
  const [selectedTable, setSelectedTable] = useState<string>('books');
  const [jobs, setJobs] = useState<BackgroundJobItem[]>([]);
  const [jobError, setJobError] = useState<string | null>(null);
  const [enqueuingType, setEnqueuingType] = useState<string | null>(null);

  async function loadSchema() {
    const res = await fetch('/api/db/schema');
    if (res.ok) {
      const data = (await res.json()) as DbSchemaSnapshot;
      setSchema(data);
    }
  }

  async function loadJobs() {
    const res = await fetch('/api/jobs');
    if (res.ok) {
      const data = (await res.json()) as { items: BackgroundJobItem[] };
      setJobs(data.items ?? []);
    }
  }

  useEffect(() => {
    void loadSchema();
    void loadJobs();
  }, []);

  // Poll automatically while any job is queued or processing
  useEffect(() => {
    const hasPending = jobs.some(
      (j) => j.status === 'queued' || j.status === 'processing'
    );
    if (!hasPending) return;

    const timer = setInterval(() => {
      void loadJobs();
      void loadSchema();
    }, 450);
    return () => clearInterval(timer);
  }, [jobs]);

  async function handleTriggerJob(jobType: BackgroundJobItem['job_type']) {
    setJobError(null);
    if (!session?.token) {
      setJobError('Authentication required: sign in on the Auth & RBAC tab to enqueue background tasks.');
      return;
    }

    setEnqueuingType(jobType);
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ job_type: jobType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJobError(typeof data.detail === 'string' ? data.detail : 'Failed to enqueue job.');
        return;
      }
      await loadJobs();
    } finally {
      setEnqueuingType(null);
    }
  }

  async function handleDownloadArtifact(job: BackgroundJobItem) {
    if (!session?.token) {
      setJobError('Sign in first to download generated job artifacts.');
      return;
    }
    const res = await fetch(`/api/jobs/${job.id}/download`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!res.ok) {
      setJobError('Artifact unavailable or expired.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = job.artifact_filename ?? `${job.id}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const activeTable =
    schema?.tables.find((t) => t.name === selectedTable) ?? schema?.tables[0] ?? null;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Task 3: SQLite Schema & Persistence */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#111918]">
              SQLite Persistence &amp; Background Microservice Jobs
            </h1>
            <p className="mt-1 text-sm text-[#5A6B68]">
              Tasks 3 &amp; 4 live SQLite relational schema introspection, asynchronous worker queue, and Docker packaging
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadSchema();
              void loadJobs();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#C9D6D3] bg-white text-[#111918] hover:bg-[#F4F7F6] shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#0F6E6E]" />
            <span>Refresh Snapshot</span>
          </button>
        </div>

        <div className="rounded-xl border border-[#DCE4E2] bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E6ECEA] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0F6E6E]" />
              <h2 className="font-display text-sm font-bold text-[#111918]">
                Relational SQLite Schema
              </h2>
              <span className="text-xs font-mono text-[#5A6B68]">
                · {schema?.db_path ?? 'data/bookstore.db'}
              </span>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {(schema?.tables ?? []).map((table) => (
                <button
                  key={table.name}
                  type="button"
                  onClick={() => setSelectedTable(table.name)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedTable === table.name
                      ? 'bg-[#0F6E6E] text-white'
                      : 'text-[#415350] hover:bg-[#EDF2F1]'
                  }`}
                >
                  {table.name} ({table.row_count})
                </button>
              ))}
            </div>
          </div>

          {activeTable ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E6ECEA]">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E6ECEA] bg-[#F8FAFA] text-[#5A6B68]">
                      <th className="py-2.5 px-4">Column</th>
                      <th className="py-2.5 px-4">SQLite Type</th>
                      <th className="py-2.5 px-4">Constraints</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F1]">
                    {activeTable.columns.map((col) => (
                      <tr key={col.cid}>
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#111918]">
                          {col.name}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[#415350]">
                          {col.type || 'TEXT'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[#5A6B68]">
                          {[
                            col.pk ? 'PRIMARY KEY' : null,
                            col.notnull ? 'NOT NULL' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'NULLABLE'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-[#121C1B] text-[#E6F0EE] p-4 overflow-x-auto">
                <div className="text-[11px] font-mono text-[#9BB0AC] mb-2">
                  SQLite DDL ({activeTable.name})
                </div>
                <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap">
                  <code>{activeTable.sql}</code>
                </pre>
              </div>
            </div>
          ) : (
            <div className="p-6 text-xs text-[#5A6B68]">Loading SQLite metadata...</div>
          )}
        </div>
      </div>

      {/* Task 4: Background Tasks & Docker Containerization */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 rounded-xl border border-[#DCE4E2] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#0F6E6E]" />
              <h2 className="font-display text-base font-bold text-[#111918]">
                Asynchronous Background Worker Queue
              </h2>
            </div>
            {!session && (
              <button
                type="button"
                onClick={() => onNavigateAuth('auth')}
                className="text-xs font-semibold text-[#0F6E6E] hover:underline cursor-pointer"
              >
                Sign in to trigger jobs
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {JOB_DEFINITIONS.map((def) => (
              <div
                key={def.type}
                className="rounded-lg border border-[#E2EAE8] bg-[#FAFBFB] p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-semibold text-[#111918]">{def.label}</div>
                  <p className="text-xs text-[#5A6B68] mt-1 leading-relaxed">
                    {def.description}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={enqueuingType === def.type}
                  onClick={() => handleTriggerJob(def.type)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F6E6E] text-white hover:bg-[#0B5656] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>{enqueuingType === def.type ? 'Queuing...' : 'Run Job'}</span>
                </button>
              </div>
            ))}
          </div>

          {jobError && (
            <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {jobError}
            </p>
          )}

          <div className="space-y-2.5 pt-2">
            <h3 className="text-xs font-semibold text-[#5A6B68]">
              Execution History ({jobs.length})
            </h3>
            {jobs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D3DFDD] p-6 text-center text-xs text-[#5A6B68]">
                No background jobs executed yet. Trigger a job above to observe async worker
                progress and download its generated artifact.
              </div>
            ) : (
              <div className="space-y-2.5">
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-lg border border-[#E2EAE8] p-3.5 space-y-2 bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold text-[#111918]">
                          {job.id}
                        </span>
                        <span className="text-xs text-[#5A6B68]">· {job.job_type}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            job.status === 'completed'
                              ? 'text-[#0F6E6E]'
                              : job.status === 'failed'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {job.status.toUpperCase()} ({job.progress}%)
                        </span>

                        {job.has_artifact && (
                          <button
                            type="button"
                            onClick={() => handleDownloadArtifact(job)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-[#EDF2F1] text-[#0F6E6E] hover:bg-[#DDE8E5] cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>{job.artifact_filename}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[#2E3F3C]">{job.summary}</p>

                    <div className="rounded-md bg-[#121C1B] text-[#CDE0DC] px-3 py-2 font-mono text-[11px] space-y-0.5 overflow-x-auto">
                      {job.logs.map((line, idx) => (
                        <div key={idx}>{line}</div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Docker & Deployment Summary Card */}
        <div className="rounded-xl border border-[#DCE4E2] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Container className="w-4 h-4 text-[#0F6E6E]" />
            <h2 className="font-display text-base font-bold text-[#111918]">
              Docker Containerization
            </h2>
          </div>
          <p className="text-xs text-[#5A6B68] leading-relaxed">
            The complete Python microservice packages FastAPI, Uvicorn, SQLite persistence volume,
            and non-root execution into a multi-stage container build.
          </p>

          <div className="rounded-lg bg-[#121C1B] text-[#E6F0EE] p-3.5 text-xs font-mono space-y-1.5 overflow-x-auto">
            <div className="text-[#9BB0AC]"># Build &amp; start containerized stack</div>
            <div>docker compose up --build -d</div>
            <div className="text-[#9BB0AC] pt-2"># Verify OpenAPI docs &amp; health</div>
            <div>curl -fsS http://127.0.0.1:8000/docs</div>
          </div>

          <ul className="space-y-2 text-xs text-[#2E3F3C]">
            <li>· Multi-stage wheel compilation on python:3.12-slim</li>
            <li>· Unprivileged non-root <code className="font-mono">appuser</code> runtime</li>
            <li>· Named Docker volume <code className="font-mono">bookstore_data</code> for SQLite</li>
            <li>· Built-in container <code className="font-mono">HEALTHCHECK</code> probe</li>
          </ul>

          <button
            type="button"
            onClick={onOpenTaskPack}
            className="w-full py-2 px-4 text-xs font-semibold rounded-lg bg-[#EDF2F1] text-[#0F6E6E] hover:bg-[#DCE7E5] transition-colors cursor-pointer"
          >
            Inspect Dockerfile &amp; Compose in Task Pack
          </button>
        </div>
      </div>
    </section>
  );
}

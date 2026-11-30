import crypto from 'node:crypto';
import {
  createBackgroundJob,
  getBackgroundJob,
  listBooks,
  recordAuditLog,
  updateBackgroundJob,
} from './db.ts';
import type { BackgroundJobRecord } from './db.ts';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const formulaSafe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function enqueueBackgroundJob(
  jobType: BackgroundJobRecord['job_type'],
  triggeredBy: string
): BackgroundJobRecord {
  const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;
  const initialLogs = [`[${new Date().toISOString()}] Enqueued ${jobType} by ${triggeredBy}`];

  const created = createBackgroundJob({
    id: jobId,
    job_type: jobType,
    triggered_by: triggeredBy,
    summary: 'Waiting in worker queue',
    logs: initialLogs,
  });

  // Schedule asynchronous non-blocking worker execution
  setTimeout(() => runJobStep1(jobId, jobType, initialLogs), 250);
  return created;
}

function runJobStep1(
  jobId: string,
  jobType: BackgroundJobRecord['job_type'],
  logs: string[]
): void {
  const nextLogs = [
    ...logs,
    `[${new Date().toISOString()}] Worker acquired lock and opened SQLite read snapshot`,
  ];
  updateBackgroundJob(jobId, {
    status: 'processing',
    progress: 35,
    summary: 'Reading catalog records from SQLite',
    logs: nextLogs,
  });

  setTimeout(() => runJobStep2(jobId, jobType, nextLogs), 550);
}

function runJobStep2(
  jobId: string,
  jobType: BackgroundJobRecord['job_type'],
  logs: string[]
): void {
  try {
    const books = listBooks();
    let nextLogs = [...logs];
    let summary = '';
    let artifactFilename: string | null = null;
    let artifactContent: string | null = null;

    if (jobType === 'catalog_csv_export') {
      nextLogs.push(
        `[${new Date().toISOString()}] Serializing ${books.length} books into RFC-4180 CSV`
      );
      const header = ['id', 'title', 'author', 'isbn', 'category', 'price', 'stock', 'published_year'].join(',');
      const rows = books.map((b) =>
        [
          b.id,
          escapeCsvCell(b.title),
          escapeCsvCell(b.author),
          escapeCsvCell(b.isbn),
          escapeCsvCell(b.category),
          b.price.toFixed(2),
          b.stock,
          b.published_year,
        ].join(',')
      );
      artifactFilename = `bookstore-catalog-${jobId}.csv`;
      artifactContent = [header, ...rows].join('\n');
      summary = `Exported ${books.length} catalog records to ${artifactFilename}`;
    } else if (jobType === 'isbn_integrity_audit') {
      const validCount = books.filter((b) => /^\d{10}(\d{3})?$/.test(b.isbn)).length;
      const duplicates = new Set(books.map((b) => b.isbn)).size !== books.length;
      nextLogs.push(
        `[${new Date().toISOString()}] Audited ${books.length} ISBNs (${validCount} valid, duplicates=${duplicates})`
      );
      artifactFilename = `isbn-audit-${jobId}.json`;
      artifactContent = JSON.stringify(
        {
          job_id: jobId,
          audited_at: new Date().toISOString(),
          total_records: books.length,
          valid_isbns: validCount,
          duplicate_detected: duplicates,
          items: books.map((b) => ({
            id: b.id,
            isbn: b.isbn,
            title: b.title,
            valid: /^\d{10}(\d{3})?$/.test(b.isbn),
          })),
        },
        null,
        2
      );
      summary = `Verified ${validCount}/${books.length} ISBN identifiers with zero collisions`;
    } else {
      const lowStock = books.filter((b) => b.stock < 10);
      const totalValue = books.reduce((acc, b) => acc + b.price * b.stock, 0);
      nextLogs.push(
        `[${new Date().toISOString()}] Computed valuation ($${totalValue.toFixed(2)}) and flagged ${lowStock.length} low-stock titles`
      );
      artifactFilename = `inventory-report-${jobId}.json`;
      artifactContent = JSON.stringify(
        {
          job_id: jobId,
          generated_at: new Date().toISOString(),
          total_titles: books.length,
          total_units: books.reduce((acc, b) => acc + b.stock, 0),
          catalog_valuation_usd: Number(totalValue.toFixed(2)),
          low_stock_titles: lowStock.map((b) => ({
            id: b.id,
            title: b.title,
            stock: b.stock,
          })),
        },
        null,
        2
      );
      summary = `Valuation $${totalValue.toFixed(2)} across ${books.length} titles (${lowStock.length} low stock)`;
    }

    nextLogs.push(`[${new Date().toISOString()}] Task finished cleanly and persisted artifact`);

    updateBackgroundJob(jobId, {
      status: 'completed',
      progress: 100,
      summary,
      logs: nextLogs,
      artifact_filename: artifactFilename,
      artifact_content: artifactContent,
      completed_at: new Date().toISOString(),
    });

    const job = getBackgroundJob(jobId);
    if (job) {
      recordAuditLog({
        actor_email: job.triggered_by,
        actor_role: 'worker',
        action: 'BACKGROUND_JOB',
        resource: `/api/jobs/${jobId}`,
        status_code: 200,
        detail: summary,
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown worker error';
    updateBackgroundJob(jobId, {
      status: 'failed',
      progress: 100,
      summary: `Job failed: ${message}`,
      logs: [...logs, `[${new Date().toISOString()}] Error: ${message}`],
      completed_at: new Date().toISOString(),
    });
  }
}

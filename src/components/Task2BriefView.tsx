import { useState } from 'react';
import { ArrowRight, Check, Play, ShieldCheck } from 'lucide-react';
import { PROGRAM_TASKS } from '../data/taskPack';
import type { MilestoneVerification, WorkspaceTab } from '../types/api';

interface Task2BriefViewProps {
  verification?: MilestoneVerification;
  onVerifyTask2: () => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenCode: () => void;
}

export function Task2BriefView({
  verification,
  onVerifyTask2,
  onNavigateTab,
  onOpenCode,
}: Task2BriefViewProps) {
  const [verifying, setVerifying] = useState(false);
  const task2 = PROGRAM_TASKS.find((t) => t.id === 2)!;

  async function handleVerify() {
    setVerifying(true);
    try {
      await onVerifyTask2();
    } finally {
      setVerifying(false);
    }
  }

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111918]">
            Task 2 · Specification &amp; Deliverable
          </h1>
          <p className="mt-1 text-sm text-[#5A6B68]">
            OAuth2PasswordBearer security scheme, salted password hashing, and route-level JWT claims extraction
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCode}
          className="text-sm font-semibold text-[#0F6E6E] hover:text-[#0B5656] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Inspect FastAPI Implementation
        </button>
      </div>

      <div className="rounded-xl bg-white border border-[#0F6E6E]/55 shadow-[0_1px_3px_rgba(15,110,110,0.06)]">
        <div className="px-5 py-4 flex items-center justify-between gap-4 border-b border-[#E8EEEC]">
          <div className="flex items-center gap-4 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#0F6E6E] text-white flex items-center justify-center text-sm font-semibold tabular-nums shrink-0">
              2
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[#111918]">
                {task2.title}
              </h2>
              <p className="text-sm text-[#5A6B68] mt-0.5">{task2.summary}</p>
            </div>
          </div>
          <span className="text-xs font-medium text-[#4B615E] bg-[#EDF2F1] px-2.5 py-1 rounded-md whitespace-nowrap shrink-0">
            {task2.weekLabel}
          </span>
        </div>

        <div className="p-5 space-y-5">
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-[#5A6B68]">
              Detailed problem statement &amp; requirements
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#22302E]">
              {task2.problemStatement}
            </p>
          </div>

          <div className="rounded-lg bg-[#F4F7F6] border border-[#E2EAE8] p-4">
            <h3 className="text-xs font-semibold tracking-wide text-[#0F6E6E]">
              Suggested technical approach
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#2B3B38]">
              {task2.technicalApproach}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#5A6B68]">
            <span className="font-semibold text-[#415350]">Recommended tools:</span>
            <span className="font-mono text-[#1D2B29]">
              {task2.recommendedTools.join(' · ')}
            </span>
          </div>

          <div className="flex items-start gap-2 text-sm text-[#0E5B46]">
            <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#0F6E6E]" />
            <span>
              <strong className="font-semibold">Expected deliverable:</strong>{' '}
              {task2.expectedDeliverable}
            </span>
          </div>

          {verification && (
            <div className="rounded-lg border border-[#DCE4E2] bg-[#FAFBFB] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111918] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#0F6E6E]" />
                  Live Task 2 Verification ({verification.verified ? 'Passed' : 'Attention Required'})
                </span>
                {verification.last_checked_at && (
                  <span className="font-mono text-[#647572]">
                    {new Date(verification.last_checked_at).toLocaleTimeString()}
                  </span>
                )}
              </div>
              <ul className="space-y-1.5">
                {verification.checks.map((check) => (
                  <li
                    key={check.label}
                    className="flex items-start justify-between gap-3 text-xs text-[#2E3F3C]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`font-mono font-semibold ${
                          check.passed ? 'text-[#0F6E6E]' : 'text-[#B91C1C]'
                        }`}
                      >
                        [{check.passed ? 'PASS' : 'FAIL'}]
                      </span>
                      <span>{check.label}</span>
                    </span>
                    <span className="font-mono text-[#5A6B68] text-right">{check.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F1]">
            <button
              type="button"
              disabled={verifying}
              onClick={handleVerify}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#C9D6D3] bg-white text-[#111918] hover:bg-[#F4F7F6] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#0F6E6E]" />
              <span>{verifying ? 'Verifying...' : 'Run Task 2 Verification'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('auth')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6E6E] text-white hover:bg-[#0B5656] transition-colors cursor-pointer"
            >
              <span>Open Auth &amp; JWT Console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

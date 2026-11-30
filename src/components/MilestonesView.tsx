import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { PROGRAM_TASKS } from '../data/taskPack';
import type { MilestoneVerification, WorkspaceTab } from '../types/api';

interface MilestonesViewProps {
  verifications: Record<number, MilestoneVerification>;
  onVerifyTask: (taskId: number) => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenTaskPack: () => void;
}

export function MilestonesView({
  verifications,
  onVerifyTask,
  onNavigateTab,
  onOpenTaskPack,
}: MilestonesViewProps) {
  const [expandedTaskId, setExpandedTaskId] = useState<number>(2);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);

  const verifiedCount = PROGRAM_TASKS.filter((t) => verifications[t.id]?.verified).length;

  async function handleRunVerification(taskId: number) {
    setVerifyingId(taskId);
    try {
      await onVerifyTask(taskId);
    } finally {
      setVerifyingId(null);
    }
  }

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#111918]">
            Program Tasks &amp; Milestones (4 Weeks)
          </h1>
          <p className="mt-1 text-sm text-[#5A6B68]">
            Structured task catalogue designed to build practical portfolio proof ·{' '}
            <span className="tabular-nums font-medium text-[#111918]">
              {verifiedCount}/{PROGRAM_TASKS.length} verified
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTaskPack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F6E6E] hover:text-[#0B5656] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F6E6E]"
        >
          <span>View Full Task Pack</span>
          <ExternalLink className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3.5">
        {PROGRAM_TASKS.map((task) => {
          const isExpanded = expandedTaskId === task.id;
          const verification = verifications[task.id];
          const isVerified = Boolean(verification?.verified);
          const isRunning = verifyingId === task.id;

          return (
            <div
              key={task.id}
              className={`rounded-xl bg-white transition-colors ${
                isExpanded
                  ? 'border border-[#0F6E6E]/55 shadow-[0_1px_3px_rgba(15,110,110,0.06)]'
                  : 'border border-[#DCE4E2] hover:border-[#B9C9C6]'
              }`}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpandedTaskId(isExpanded ? 0 : task.id)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0F6E6E] rounded-xl"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold tabular-nums shrink-0 transition-colors ${
                      isExpanded || isVerified
                        ? 'bg-[#0F6E6E] text-white'
                        : 'bg-[#DCE6E4] text-[#4B615E]'
                    }`}
                  >
                    {isVerified && !isExpanded ? <Check className="w-4 h-4" /> : task.id}
                  </span>

                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-[#111918] leading-snug">
                      {task.title}
                    </h2>
                    <p className="text-sm text-[#5A6B68] mt-0.5 line-clamp-1">
                      {task.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-medium text-[#4B615E] bg-[#EDF2F1] px-2.5 py-1 rounded-md tabular-nums whitespace-nowrap">
                    {task.weekLabel}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[#5A6B68]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#5A6B68]" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="px-5 pb-5 pt-2 border-t border-[#E8EEEC] space-y-5">
                  <div>
                    <h3 className="text-xs font-semibold tracking-wide text-[#5A6B68]">
                      Detailed problem statement &amp; requirements
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#22302E]">
                      {task.problemStatement}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#F4F7F6] border border-[#E2EAE8] p-4">
                    <h3 className="text-xs font-semibold tracking-wide text-[#0F6E6E]">
                      Suggested technical approach
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2B3B38]">
                      {task.technicalApproach}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#5A6B68]">
                    <span className="font-semibold text-[#415350]">Recommended tools:</span>
                    <span className="font-mono text-[#1D2B29]">
                      {task.recommendedTools.join(' · ')}
                    </span>
                  </div>

                  <div className="flex items-start gap-2 text-sm text-[#0E5B46] pt-1">
                    <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#0F6E6E]" />
                    <span>
                      <strong className="font-semibold">Expected deliverable:</strong>{' '}
                      {task.expectedDeliverable}
                    </span>
                  </div>

                  {verification && (
                    <div className="rounded-lg border border-[#DCE4E2] bg-[#FAFBFB] p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#111918] inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#0F6E6E]" />
                          Live Backend Verification ({verification.verified ? 'Passed' : 'Attention Required'})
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
                            <span className="font-mono text-[#5A6B68] text-right">
                              {check.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F1]">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => handleRunVerification(task.id)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#C9D6D3] bg-white text-[#111918] hover:bg-[#F4F7F6] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 text-[#0F6E6E]" />
                      <span>{isRunning ? 'Verifying...' : 'Run Live Verification'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigateTab(task.workbenchTab)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6E6E] text-white hover:bg-[#0B5656] transition-colors cursor-pointer"
                    >
                      <span>{task.workbenchLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

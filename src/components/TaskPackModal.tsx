import { useState } from 'react';
import { Check, Copy, Download, FileCode2, X } from 'lucide-react';
import { TASK_PACK_FILES } from '../data/taskPack';

interface TaskPackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TaskPackModal({ isOpen, onClose }: TaskPackModalProps) {
  const [selectedPath, setSelectedPath] = useState<string>('app/auth.py');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeFile =
    TASK_PACK_FILES.find((file) => file.path === selectedPath) ?? TASK_PACK_FILES[0];

  async function handleCopyFile() {
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedPath(activeFile.path);
    setTimeout(() => setCopiedPath(null), 1800);
  }

  function handleDownloadFile() {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.path.split('/').pop() ?? 'file.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleDownloadSetupScript() {
    const lines: string[] = [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      'mkdir -p app data tests',
    ];
    for (const file of TASK_PACK_FILES) {
      lines.push(`cat <<'EOF_${file.path.replace(/[^A-Za-z0-9]/g, '_')}' > "${file.path}"`);
      lines.push(file.content.trimEnd());
      lines.push(`EOF_${file.path.replace(/[^A-Za-z0-9]/g, '_')}`);
    }
    const script = `${lines.join('\n')}\n`;
    const blob = new Blob([script], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bootstrap-bookstore-fastapi.sh';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-pack-title"
      className="fixed inset-0 z-50 bg-[#111918]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#DCE4E2] rounded-xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#E6ECEA] flex items-center justify-between gap-4">
          <div>
            <h2 id="task-pack-title" className="font-display text-lg font-bold text-[#111918]">
              Full FastAPI &amp; Docker Task Pack
            </h2>
            <p className="text-xs text-[#5A6B68] mt-0.5">
              Complete Python implementation covering Weeks 1–4 · {TASK_PACK_FILES.length} source files
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadSetupScript}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C9D6D3] text-[#111918] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0F6E6E]" />
              <span>Export Bootstrap Script</span>
            </button>
            <button
              type="button"
              aria-label="Close task pack"
              onClick={onClose}
              className="p-2 rounded-lg text-[#5A6B68] hover:text-[#111918] hover:bg-[#EDF2F1] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[240px_1fr]">
          <aside className="border-b md:border-b-0 md:border-r border-[#E6ECEA] bg-[#F8FAFA] p-3 overflow-y-auto">
            <div className="text-xs font-semibold text-[#5A6B68] px-2 py-1.5">
              Project Files
            </div>
            <ul className="space-y-1">
              {TASK_PACK_FILES.map((file) => {
                const isSelected = file.path === activeFile.path;
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full flex items-center gap-2 px-2.5 py-2 text-xs font-mono rounded-lg text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F6E6E] text-white font-semibold'
                          : 'text-[#2B3B38] hover:bg-[#E9F0EE]'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{file.path}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <div className="flex flex-col min-h-0">
            <div className="px-4 py-3 border-b border-[#E6ECEA] flex flex-wrap items-center justify-between gap-3 bg-white">
              <div className="min-w-0">
                <div className="font-mono text-xs font-semibold text-[#111918]">
                  {activeFile.path}
                </div>
                <div className="text-xs text-[#5A6B68] mt-0.5">{activeFile.summary}</div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyFile}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCE4E2] text-[#111918] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F6E6E]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFile}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#EDF2F1] text-[#111918] hover:bg-[#DFEAE7] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save File</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[#121C1B] text-[#E6F0EE] p-4">
              <pre className="text-xs leading-relaxed font-mono whitespace-pre">
                <code>{activeFile.content}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

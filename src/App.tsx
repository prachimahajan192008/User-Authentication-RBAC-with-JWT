import { useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { AuthRbacView } from './components/AuthRbacView';
import { Task2BriefView } from './components/Task2BriefView';
import { TaskPackModal } from './components/TaskPackModal';
import type { AuthSession, MilestoneVerification, WorkspaceTab } from './types/api';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('auth');
  const [taskPackOpen, setTaskPackOpen] = useState<boolean>(false);
  // Session token stays strictly in React memory (never persisted to localStorage)
  const [session, setSession] = useState<AuthSession | null>(null);
  const [task2Verification, setTask2Verification] = useState<MilestoneVerification | undefined>(
    undefined
  );

  useEffect(() => {
    async function loadTask2Verification() {
      try {
        const res = await fetch('/api/milestones');
        if (!res.ok) return;
        const data = (await res.json()) as { items: MilestoneVerification[] };
        const found = (data.items ?? []).find((item) => item.task_id === 2);
        if (found) setTask2Verification(found);
      } catch {
        // Ignore initial load errors while server warms up
      }
    }
    void loadTask2Verification();
  }, []);

  async function handleVerifyTask2() {
    const res = await fetch('/api/milestones/2/verify', { method: 'POST' });
    if (!res.ok) return;
    const result = (await res.json()) as MilestoneVerification;
    setTask2Verification(result);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F5] text-[#111918]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenTaskPack={() => setTaskPackOpen(true)}
      />

      <main className="flex-1">
        {(activeTab === 'auth' || activeTab === 'routes') && (
          <AuthRbacView
            session={session}
            onSessionChange={setSession}
            focusSection={activeTab}
            verification={task2Verification}
            onVerifyTask2={handleVerifyTask2}
          />
        )}

        {activeTab === 'brief' && (
          <Task2BriefView
            verification={task2Verification}
            onVerifyTask2={handleVerifyTask2}
            onNavigateTab={setActiveTab}
            onOpenCode={() => setTaskPackOpen(true)}
          />
        )}
      </main>

      <TaskPackModal isOpen={taskPackOpen} onClose={() => setTaskPackOpen(false)} />
    </div>
  );
}

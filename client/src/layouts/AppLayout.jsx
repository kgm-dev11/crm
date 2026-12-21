import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { LeadFormModal } from '@/components/leads/LeadFormModal';
import { useHealthStatus } from '@/hooks/useHealthStatus';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickLeadOpen, setQuickLeadOpen] = useState(false);
  const health = useHealthStatus();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onMenuClick={() => setSidebarOpen(true)}
          onQuickAddLead={() => setQuickLeadOpen(true)}
          health={health}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
          <Outlet context={{ health, openQuickLead: () => setQuickLeadOpen(true) }} />
        </main>
      </div>

      <LeadFormModal open={quickLeadOpen} onClose={() => setQuickLeadOpen(false)} />
    </div>
  );
}

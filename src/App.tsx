import { useState } from 'react';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { NAV_GROUPS, isNavSubItem, type NavSubItem } from './components/layout/navigation';
import { ToastProvider } from './components/Toast';
import { EgyOpdList } from './components/opd/EgyOpdList';
import { EgyLostOpportunitiesList } from './components/opd/EgyLostOpportunitiesList';
import { EgyOverusesList } from './components/opd/EgyOverusesList';
import { KsaOpdList } from './components/opd/KsaOpdList';
import { KsaLostOpportunitiesList } from './components/opd/KsaLostOpportunitiesList';
import { KsaOverusesList } from './components/opd/KsaOverusesList';

function WorkspacePlaceholder({ groupLabel, itemLabel }: { groupLabel: string; itemLabel: string }) {
  return (
    <div className="workspace-placeholder">
      <div className="empty-icon empty-icon-lg">
        <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>
      <div className="empty-title empty-title-lg">
        {groupLabel} — {itemLabel}
      </div>
      <div className="empty-sub">This workspace is being prepared. Screens and workflows for Medical Audit will appear here.</div>
    </div>
  );
}

function App() {
  const [activeGroup, setActiveGroup] = useState('opd');
  const [activeItem, setActiveItem] = useState('egy-opd');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const group = NAV_GROUPS.find((g) => g.id === activeGroup);
  const item = group?.items.find((i): i is NavSubItem => isNavSubItem(i) && i.id === activeItem);

  function renderWorkspace() {
    if (activeGroup === 'opd' && activeItem === 'egy-opd') return <EgyOpdList />;
    if (activeGroup === 'opd' && activeItem === 'egy-lost') return <EgyLostOpportunitiesList />;
    if (activeGroup === 'opd' && activeItem === 'egy-overuse') return <EgyOverusesList />;
    if (activeGroup === 'opd' && activeItem === 'ksa-opd') return <KsaOpdList />;
    if (activeGroup === 'opd' && activeItem === 'ksa-lost') return <KsaLostOpportunitiesList />;
    if (activeGroup === 'opd' && activeItem === 'ksa-overuse') return <KsaOverusesList />;
    return <WorkspacePlaceholder groupLabel={group?.label ?? ''} itemLabel={item?.label ?? ''} />;
  }

  return (
    <ToastProvider>
      <div className="app-shell">
        <Navbar sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen((o) => !o)} />
        <Sidebar
          activeGroup={activeGroup}
          activeItem={activeItem}
          open={sidebarOpen}
          onSelect={(groupId, itemId) => {
            setActiveGroup(groupId);
            setActiveItem(itemId);
          }}
        />
        <div className={`main-content${sidebarOpen ? '' : ' full'}`}>{renderWorkspace()}</div>
      </div>
    </ToastProvider>
  );
}

export default App;

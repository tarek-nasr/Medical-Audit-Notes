import { useState } from 'react';
import { PulseNavigation, createDataverseClient } from 'pulse-shared-navigation';
import { MicrosoftDataverseService } from './generated/services/MicrosoftDataverseService';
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
import { EgyErList } from './components/er/EgyErList';
import { EgyErLostOpportunitiesList } from './components/er/EgyErLostOpportunitiesList';
import { EgyErOverusesList } from './components/er/EgyErOverusesList';
import { EgyErClinicalFindingsList } from './components/er/EgyErClinicalFindingsList';
import { KsaErList } from './components/er/KsaErList';
import { KsaErLostOpportunitiesList } from './components/er/KsaErLostOpportunitiesList';
import { KsaErOverusesList } from './components/er/KsaErOverusesList';
import { KsaErClinicalFindingsList } from './components/er/KsaErClinicalFindingsList';
import { IpdList } from './components/ipd/IpdList';
import { IpdClinicalFindingsList } from './components/ipd/IpdClinicalFindingsList';
import { IpdOverusesList } from './components/ipd/IpdOverusesList';
import { EgyDentalList } from './components/dental/EgyDentalList';
import { EgyDentalLostOpportunitiesList } from './components/dental/EgyDentalLostOpportunitiesList';
import { KsaDentalList } from './components/dental/KsaDentalList';
import { KsaDentalLostOpportunitiesList } from './components/dental/KsaDentalLostOpportunitiesList';

// Created once: a new client per render would reset Pulse's cached user lookup and reload its data.
const pulseClient = createDataverseClient(MicrosoftDataverseService);
const POWER_APP_ID = 'd7bf2fe6-020f-48e9-82c3-097f180833a7';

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
  // Below 768px the sidebar becomes a full-height overlay (see design-system.css) rather than
  // pushing content, so it should start closed there instead of covering the whole screen.
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768);
  // The shared Andalusia Pulse navigation is a slide-in drawer (opened from the navbar) that sits
  // over this app's own sidebar, rather than docked beside it.
  const [pulseOpen, setPulseOpen] = useState(false);

  const group = NAV_GROUPS.find((g) => g.id === activeGroup);
  const item = group?.items.find((i): i is NavSubItem => isNavSubItem(i) && i.id === activeItem);

  function renderWorkspace() {
    if (activeGroup === 'opd' && activeItem === 'egy-opd') return <EgyOpdList />;
    if (activeGroup === 'opd' && activeItem === 'egy-lost') return <EgyLostOpportunitiesList />;
    if (activeGroup === 'opd' && activeItem === 'egy-overuse') return <EgyOverusesList />;
    if (activeGroup === 'opd' && activeItem === 'ksa-opd') return <KsaOpdList />;
    if (activeGroup === 'opd' && activeItem === 'ksa-lost') return <KsaLostOpportunitiesList />;
    if (activeGroup === 'opd' && activeItem === 'ksa-overuse') return <KsaOverusesList />;
    if (activeGroup === 'er' && activeItem === 'egy-er') return <EgyErList />;
    if (activeGroup === 'er' && activeItem === 'egy-er-lost') return <EgyErLostOpportunitiesList />;
    if (activeGroup === 'er' && activeItem === 'egy-er-overuse') return <EgyErOverusesList />;
    if (activeGroup === 'er' && activeItem === 'egy-er-clinical-finding') return <EgyErClinicalFindingsList />;
    if (activeGroup === 'er' && activeItem === 'ksa-er') return <KsaErList />;
    if (activeGroup === 'er' && activeItem === 'ksa-er-lost') return <KsaErLostOpportunitiesList />;
    if (activeGroup === 'er' && activeItem === 'ksa-er-overuse') return <KsaErOverusesList />;
    if (activeGroup === 'er' && activeItem === 'ksa-er-clinical-finding') return <KsaErClinicalFindingsList />;
    if (activeGroup === 'ipd' && activeItem === 'ipd-audit') return <IpdList />;
    if (activeGroup === 'ipd' && activeItem === 'ipd-clinical-finding') return <IpdClinicalFindingsList />;
    if (activeGroup === 'ipd' && activeItem === 'ipd-overuse') return <IpdOverusesList />;
    if (activeGroup === 'dental' && activeItem === 'egy-dental') return <EgyDentalList />;
    if (activeGroup === 'dental' && activeItem === 'egy-dental-lost') return <EgyDentalLostOpportunitiesList />;
    if (activeGroup === 'dental' && activeItem === 'ksa-dental') return <KsaDentalList />;
    if (activeGroup === 'dental' && activeItem === 'ksa-dental-lost') return <KsaDentalLostOpportunitiesList />;
    return <WorkspacePlaceholder groupLabel={group?.label ?? ''} itemLabel={item?.label ?? ''} />;
  }

  return (
    <ToastProvider>
      <div className="app-shell">
        <PulseNavigation
          client={pulseClient}
          variant="overlay"
          isOpen={pulseOpen}
          onClose={() => setPulseOpen(false)}
          powerAppId={POWER_APP_ID}
          className="pulse-nav"
        />
        <Navbar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
          pulseOpen={pulseOpen}
          onTogglePulse={() => setPulseOpen((o) => !o)}
        />
        <Sidebar
          activeGroup={activeGroup}
          activeItem={activeItem}
          open={sidebarOpen}
          onSelect={(groupId, itemId) => {
            setActiveGroup(groupId);
            setActiveItem(itemId);
            // On mobile the sidebar overlays the page, so keeping it open after navigating
            // would hide the workspace the user just chose.
            if (window.innerWidth <= 768) setSidebarOpen(false);
          }}
        />
        {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
        <div className={`main-content${sidebarOpen ? '' : ' full'}`}>{renderWorkspace()}</div>
      </div>
    </ToastProvider>
  );
}

export default App;

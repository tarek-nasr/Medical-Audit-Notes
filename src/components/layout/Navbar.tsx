import { initials, useCurrentUser } from '../../hooks/useCurrentUser';

interface NavbarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  pulseOpen: boolean;
  onTogglePulse: () => void;
}

export function Navbar({ sidebarOpen, onToggleSidebar, pulseOpen, onTogglePulse }: NavbarProps) {
  const user = useCurrentUser();

  return (
    <div className="navbar">
      <button
        className={`icon-btn pulse-toggle${pulseOpen ? ' active' : ''}`}
        aria-label={pulseOpen ? 'Close Andalusia Pulse' : 'Open Andalusia Pulse'}
        aria-expanded={pulseOpen}
        title="Andalusia Pulse"
        type="button"
        onClick={onTogglePulse}
      >
        {/* Layers mark, matching the Pulse sidebar logo. */}
        <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 2 10 5-10 5L2 7l10-5Z" />
          <path d="m2 17 10 5 10-5" />
          <path d="m2 12 10 5 10-5" />
        </svg>
      </button>
      <button className="icon-btn sidebar-toggle" aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'} type="button" onClick={onToggleSidebar}>
        <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {sidebarOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
        </svg>
      </button>
      <span className="app-name">Medical Audit</span>
      <div className="navbar-spacer" />
      <div className="navbar-right">
        {user && (
          <div className="navbar-profile" title={user.email}>
            <span className="navbar-avatar">{initials(user.fullName)}</span>
            <span className="navbar-profile-text">
              <span className="navbar-profile-name">{user.fullName}</span>
              <span className="navbar-profile-role">{user.title || user.email}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState, type ReactElement } from 'react';
import { NAV_GROUPS, isNavSubItem, type NavIcon } from './navigation';
import { APP_VERSION } from '../../appVersion';

const ICON_PATHS: Record<NavIcon, ReactElement> = {
  clipboard: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4h6v2H9z" />
      <path d="M9 11h6M9 15h4" />
    </>
  ),
  activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </>
  ),
  tooth: (
    <path d="M12 3c-2.5 0-4 1.6-4 4 0 1.4.4 2.3.8 3.4.5 1.4.9 3 .6 6.1-.1 1.4.6 2.5 1.6 2.5s1.3-1 1.5-2c.2-1.1.5-1.6 1-1.6s.8.5 1 1.6c.2 1 .5 2 1.5 2s1.7-1.1 1.6-2.5c-.3-3.1.1-4.7.6-6.1.4-1.1.8-2 .8-3.4 0-2.4-1.5-4-4-4z" />
  ),
};

function GroupIcon({ name }: { name: NavIcon }) {
  return (
    <svg className="icon nav-group-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {ICON_PATHS[name]}
    </svg>
  );
}

interface SidebarProps {
  activeGroup: string;
  activeItem: string;
  open: boolean;
  onSelect: (groupId: string, itemId: string) => void;
}

export function Sidebar({ activeGroup, activeItem, open, onSelect }: SidebarProps) {
  const [expanded, setExpanded] = useState(activeGroup);

  return (
    <div className={`sidebar${open ? '' : ' collapsed'}`}>
      <div className="sidebar-nav">
        {NAV_GROUPS.map((group) => {
          const isExpanded = expanded === group.id;
          return (
            <div className="nav-group" key={group.id}>
              <div
                className={`nav-group-header${isExpanded ? ' expanded' : ''}`}
                onClick={() => setExpanded(isExpanded ? '' : group.id)}
              >
                <GroupIcon name={group.icon} />
                <span className="nav-group-label">{group.label}</span>
                <svg
                  className={`icon nav-group-chevron${isExpanded ? ' rotated' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </div>
              {isExpanded && (
                <div className="nav-subitem-list">
                  {group.items.map((entry, i) => {
                    if (!isNavSubItem(entry)) return <div className="nav-subitem-divider" key={`divider-${i}`} />;
                    const isActive = activeGroup === group.id && activeItem === entry.id;
                    return (
                      <div
                        key={entry.id}
                        className={`nav-subitem${isActive ? ' active' : ''}`}
                        onClick={() => onSelect(group.id, entry.id)}
                      >
                        <span className="nav-subitem-dot" />
                        <span>{entry.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {APP_VERSION && <div className="sidebar-version">Version {APP_VERSION}</div>}
    </div>
  );
}

import { useState } from 'react';
import { SearchableSelect, type SelectOption } from '../common/SearchableSelect';
import { searchDoctors } from '../../hooks/useRefLists';
import { Loader } from '../common/Loader';

interface AssignUserModalProps {
  count: number;
  onClose: () => void;
  onConfirm: (user: SelectOption) => Promise<void>;
}

export function AssignUserModal({ count, onClose, onConfirm }: AssignUserModalProps) {
  const [user, setUser] = useState<SelectOption | null>(null);
  const [assigning, setAssigning] = useState(false);

  async function handleConfirm() {
    if (!user) return;
    setAssigning(true);
    try {
      await onConfirm(user);
    } finally {
      setAssigning(false);
    }
  }

  return (
    <div className="oa-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="oa-modal oa-modal-sm">
        <div className="oa-mhd">
          <div>
            <div className="oa-mht">Assign to User</div>
            <div className="oa-mhs">{count} item{count === 1 ? '' : 's'} selected</div>
          </div>
          <button className="oa-mcl" onClick={onClose}>✕</button>
        </div>
        <div className="oa-tp active">
          <div className="oa-fg">
            <label className="oa-fl">User</label>
            <SearchableSelect value={user} onChange={setUser} search={searchDoctors} placeholder="Search user…" />
          </div>
        </div>
        <div className="oa-mft">
          <span className="oa-sm" />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="oa-cnb" onClick={onClose}>Cancel</button>
            <button className="oa-svb" onClick={handleConfirm} disabled={!user || assigning}>
              {assigning ? <Loader inline size="small" label="Assigning…" /> : 'Assign'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

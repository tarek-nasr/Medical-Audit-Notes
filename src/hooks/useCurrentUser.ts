import { useEffect, useState } from 'react';
import { getContext } from '@microsoft/power-apps/app';
import { SystemusersService } from '../dataverse/services';

export interface CurrentUser {
  fullName: string;
  email: string;
  /** Job title from the user's Dataverse systemuser row, when set. */
  title?: string;
}

/** The signed-in user, from the Power Apps host context plus their Dataverse systemuser record. */
export function useCurrentUser(): CurrentUser | null {
  const [user, setUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { user: ctx } = await getContext();
        const base: CurrentUser = { fullName: ctx.fullName || ctx.userPrincipalName || 'User', email: ctx.userPrincipalName || '' };
        if (cancelled) return;
        setUser(base);
        if (!ctx.objectId) return;
        const res = await SystemusersService.getAll({
          select: ['systemuserid', 'fullname', 'title'],
          filter: `azureactivedirectoryobjectid eq ${ctx.objectId}`,
          top: 1,
        });
        const row = res.success ? res.data[0] : undefined;
        if (!cancelled && row) setUser({ ...base, fullName: row.fullname || base.fullName, title: row.title || undefined });
      } catch {
        // Outside the Power Apps host (e.g. plain `vite` dev) there is no context — leave the profile empty.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return user;
}

export function initials(name: string): string {
  const parts = name.replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0][0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

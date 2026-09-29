import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmDialog, type ConfirmOptions } from '../components/common/ConfirmDialog';

interface PendingConfirm extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

/**
 * In-app replacement for window.confirm — the native dialog shows the host's
 * "…powerplatformusercontent.com says" header and ignores the app's styling.
 * Returns an async confirm() plus the dialog element to render.
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, React.ReactNode] {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  );

  const close = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok);
      setPending(null);
    },
    [pending],
  );

  // Portalled to <body>: the audit modal's overlay uses backdrop-filter, which would otherwise
  // make it the containing block for this fixed-position dialog.
  return [confirm, pending ? createPortal(<ConfirmDialog {...pending} onClose={close} />, document.body) : null];
}

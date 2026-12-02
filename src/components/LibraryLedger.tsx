import { useRef, useState } from 'react';
import { applyRestore, downloadBackup, readBackup, type RestorePlan } from '../lib/backup';
import { Modal } from './Modal';

/** Two quiet buttons under the bookcase: back up the whole library, or restore one. */
export function LibraryLedger() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [plan, setPlan] = useState<RestorePlan | null>(null);
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null);

  const backup = async () => {
    const n = await downloadBackup();
    setMessage({ title: 'Library backed up', text: `${n} ${n === 1 ? 'volume' : 'volumes'} saved to a backup file.` });
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      const p = await readBackup(file);
      if (p.books.length === 0) {
        setMessage({ title: 'Nothing to restore', text: 'Your library already has everything in that backup.' });
      } else {
        setPlan(p);
      }
    } catch (e) {
      setMessage({ title: 'Can’t restore that file', text: e instanceof Error ? e.message : String(e) });
    }
  };

  const restore = async () => {
    if (!plan) return;
    await applyRestore(plan);
    const n = plan.books.length;
    setPlan(null);
    setMessage({ title: 'Library restored', text: `${n} ${n === 1 ? 'volume' : 'volumes'} restored.` });
  };

  return (
    <div className="library-ledger">
      <button type="button" className="pixel-btn ghost small" onClick={() => void backup()}>
        Back up library
      </button>
      <button type="button" className="pixel-btn ghost small" onClick={() => fileRef.current?.click()}>
        Restore
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <Modal open={!!plan} onClose={() => setPlan(null)} title="Restore from backup">
        {plan && (
          <>
            <p className="dialog-note">
              {plan.added > 0 && (
                <>
                  {plan.added} new {plan.added === 1 ? 'volume' : 'volumes'} will be added.{' '}
                </>
              )}
              {plan.updated > 0 && (
                <>
                  {plan.updated} {plan.updated === 1 ? 'volume' : 'volumes'} will be replaced by a newer copy from the backup.{' '}
                </>
              )}
              Anything you’ve written more recently than the backup is kept.
            </p>
            <div className="dialog-actions">
              <button type="button" className="pixel-btn ghost" onClick={() => setPlan(null)}>
                Cancel
              </button>
              <button type="button" className="pixel-btn" onClick={() => void restore()}>
                Restore
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={!!message} onClose={() => setMessage(null)} title={message?.title ?? ''}>
        <p className="dialog-note">{message?.text}</p>
        <div className="dialog-actions">
          <button type="button" className="pixel-btn" onClick={() => setMessage(null)} autoFocus>
            OK
          </button>
        </div>
      </Modal>
    </div>
  );
}

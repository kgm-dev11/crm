import { AlertTriangle, Archive, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

/**
 * Reusable confirmation modal for Archive, Restore, and Permanent Delete actions.
 * Replaces native browser window.confirm() dialogs across all CRM modules.
 */
export function ConfirmActionModal({
  open,
  onClose,
  onConfirm,
  mode = 'archive', // 'archive' | 'delete' | 'restore'
  title,
  description,
  recordLabel,
  recordMeta,
  confirmLabel,
  loading = false,
}) {
  const isDelete = mode === 'delete';
  const isRestore = mode === 'restore';

  const icon = isDelete ? (
    <Trash2 className="h-5 w-5 text-red-600" />
  ) : isRestore ? (
    <RotateCcw className="h-5 w-5 text-emerald-600" />
  ) : (
    <Archive className="h-5 w-5 text-amber-600" />
  );

  const badgeBg = isDelete
    ? 'bg-red-50 border-red-200 text-red-800'
    : isRestore
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : 'bg-amber-50 border-amber-200 text-amber-800';

  return (
    <Dialog
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      description={description}
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={isDelete ? 'destructive' : 'default'}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className={`flex items-start gap-3 rounded-lg border p-3.5 text-xs ${badgeBg}`}>
          <div className="shrink-0 pt-0.5">{icon}</div>
          <div className="min-w-0 space-y-1">
            {recordLabel && <p className="font-semibold">{recordLabel}</p>}
            {recordMeta && <p className="opacity-90">{recordMeta}</p>}
            <p className="pt-0.5 leading-relaxed">
              {isDelete
                ? 'This permanently removes the record from the database and cannot be undone.'
                : isRestore
                  ? 'This restores the record back to active CRM lists and selection menus.'
                  : 'This hides the record from active lists while preserving all linked historical records and audit logs. You can restore it anytime.'}
            </p>
          </div>
        </div>
        {isDelete && (
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            The backend blocks permanent deletion if linked trips, bookings, or invoices exist.
          </p>
        )}
      </div>
    </Dialog>
  );
}

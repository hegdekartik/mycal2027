import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onClose,
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    // Fallback light-dismiss for browsers without <dialog closedby> (Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      return () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }
  }, []);

  const handleClose = () => {
    const dialog = ref.current;
    if (dialog) {
      const val = dialog.returnValue;
      dialog.returnValue = '';
      if (val === 'confirm') {
        onConfirm();
      }
    }
    onClose();
  };

  return (
    <dialog
      ref={ref}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="w-full max-w-md"
    >
      <div className="bg-white rounded-2xl border border-[#e5e2da] shadow-2xl p-6 text-[#18181b]">
        <div className="flex items-start justify-between gap-4">
          <h1 id={titleId} className="text-lg font-semibold tracking-tight">
            {title}
          </h1>
          <form method="dialog">
            <button
              type="submit"
              value="cancel"
              aria-label="Close dialog"
              className="w-9 h-9 -mt-1.5 -mr-1.5 rounded-full flex items-center justify-center text-[#57534e] hover:bg-stone-100 hover:text-[#18181b] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#57534e]">{description}</p>

        <form method="dialog" className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="submit"
            value="cancel"
            autoFocus
            className="min-h-11 px-4 rounded-xl border border-[#e5e2da] bg-white text-sm font-medium text-[#18181b] hover:bg-stone-50 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            value="confirm"
            className={`min-h-11 px-5 rounded-xl text-sm font-semibold text-white transition-colors ${
              destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#18181b] hover:bg-zinc-800'
            }`}
          >
            {confirmLabel}
          </button>
        </form>
      </div>
    </dialog>
  );
};

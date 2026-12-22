import React from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#18181b] border-2 border-zinc-700 rounded-xl max-w-sm w-full p-5 shadow-2xl flex flex-col gap-4 text-zinc-100">
        <h3 className={`font-bold text-base ${danger ? 'text-red-400' : 'text-zinc-100'}`}>
          {title}
        </h3>
        <p className="text-sm text-zinc-400 whitespace-pre-line leading-relaxed">
          {message}
        </p>
        <div className="flex gap-2 justify-end pt-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold transition active:scale-95 cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition active:scale-95 cursor-pointer ${
              danger
                ? 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-900/40'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface ToastItem {
  id: string | number;
  message?: string;
  text?: string;
  type?: 'info' | 'success' | 'warn' | 'error';
}

export type ToastMessage = ToastItem;

export const ToastContainer: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: any) => void;
}> = ({ toasts, onDismiss }) => {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 max-w-md w-[calc(100vw-2rem)] sm:w-full pointer-events-none">
      {toasts.map((t) => {
        const displayMessage = (t.message || t.text || '').trim();
        if (!displayMessage) return null;

        const styleConfig =
          t.type === 'error'
            ? {
                box: 'border-rose-500/90 bg-zinc-950/95 text-rose-100 shadow-[0_8px_24px_rgba(244,63,94,0.35)]',
                badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
                icon: '🚨'
              }
            : t.type === 'warn'
            ? {
                box: 'border-amber-500/90 bg-zinc-950/95 text-amber-100 shadow-[0_8px_24px_rgba(245,158,11,0.35)]',
                badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
                icon: '⚠️'
              }
            : t.type === 'success'
            ? {
                box: 'border-emerald-500/90 bg-zinc-950/95 text-emerald-100 shadow-[0_8px_24px_rgba(16,185,129,0.35)]',
                badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
                icon: '✅'
              }
            : {
                box: 'border-cyan-500/90 bg-zinc-950/95 text-zinc-100 shadow-[0_8px_24px_rgba(6,182,212,0.3)]',
                badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
                icon: '📢'
              };

        return (
          <div
            key={t.id}
            onClick={() => onDismiss(t.id)}
            className={`pointer-events-auto px-3 py-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-between gap-2.5 backdrop-blur-md animate-bounce-in cursor-pointer transition-transform hover:scale-[1.01] ${styleConfig.box}`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                className={`w-6 h-6 rounded-lg border flex items-center justify-center text-xs shrink-0 ${styleConfig.badge}`}
              >
                {styleConfig.icon}
              </span>
              <span className="leading-snug break-words text-left text-[11px] sm:text-xs font-extrabold">
                {displayMessage}
              </span>
            </div>
            <span className="text-[10px] opacity-60 hover:opacity-100 shrink-0 px-1">✕</span>
          </div>
        );
      })}
    </div>
  );
};

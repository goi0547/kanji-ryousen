import { useId } from 'react';

interface TimeUpDialogProps {
  open: boolean;
  onProceedToGrading: () => void;
}

export function TimeUpDialog({
  open,
  onProceedToGrading,
}: TimeUpDialogProps) {
  const messageId = useId();

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={messageId}
        className="w-full max-w-sm rounded-none border border-foreground/20 bg-background p-6 shadow-lg"
      >
        <p
          id={messageId}
          className="text-center text-base font-bold leading-relaxed tracking-wider text-foreground"
        >
          試験終了時間です。
        </p>

        <div className="mt-6 flex items-center justify-center">
          <button
            type="button"
            onClick={onProceedToGrading}
            className="min-w-44 cursor-pointer rounded-none border border-red-600 bg-red-600 px-6 py-2.5 text-sm font-medium tracking-wider text-white transition-colors touch-manipulation hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
          >
            採点画面へ移動
          </button>
        </div>
      </div>
    </div>
  );
}

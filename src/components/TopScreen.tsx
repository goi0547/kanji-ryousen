interface TopScreenProps {
  onStartExam: () => void;
  onViewHistory: () => void;
}

export function TopScreen({ onStartExam, onViewHistory }: TopScreenProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-8 text-center">
      <p className="text-muted-foreground">
        漢字の検定問題の過去問・模擬試験の手書き解答および自己採点を補助するWebツールです。
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onStartExam}
          className="min-w-52 cursor-pointer rounded-none border border-foreground bg-foreground px-10 py-3.5 text-base font-medium tracking-widest text-background transition-colors touch-manipulation hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          試験を解く
        </button>

        <button
          type="button"
          onClick={onViewHistory}
          className="min-w-52 cursor-pointer rounded-none border border-foreground bg-background px-10 py-3.5 text-base font-medium tracking-widest text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          記録を見る
        </button>
      </div>
    </div>
  );
}

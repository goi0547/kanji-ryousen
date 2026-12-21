import { useEffect, useState } from 'react';
import { calculateRemainingSeconds } from '@/utils/examTimer';

interface UseExamTimerResult {
  remainingSeconds: number | null;
  isTimeUp: boolean;
}

export function useExamTimer(
  timerEndAt: number | null,
  timerDurationSeconds: number | null,
  active: boolean,
): UseExamTimerResult {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active || timerEndAt === null) {
      return;
    }

    const syncNow = () => {
      const current = Date.now();
      setNowMs(current);
      if (current >= timerEndAt) {
        window.clearInterval(intervalId);
      }
    };

    const intervalId = window.setInterval(syncNow, 250);
    document.addEventListener('visibilitychange', syncNow);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', syncNow);
    };
  }, [active, timerEndAt]);

  if (!active || timerEndAt === null) {
    return {
      remainingSeconds: null,
      isTimeUp: false,
    };
  }

  const remainingSeconds = calculateRemainingSeconds(
    timerEndAt,
    nowMs,
    timerDurationSeconds ?? undefined,
  );

  return {
    remainingSeconds,
    isTimeUp: remainingSeconds <= 0,
  };
}

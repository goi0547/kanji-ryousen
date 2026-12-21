export const TIMER_WARNING_RATIO = 0.1;

export function isTimerWarning(
  remainingSeconds: number,
  totalDurationSeconds: number | null,
): boolean {
  if (totalDurationSeconds === null || totalDurationSeconds <= 0) {
    return false;
  }
  return remainingSeconds <= totalDurationSeconds * TIMER_WARNING_RATIO + 1e-9;
}

export function calculateRemainingSeconds(
  timerEndAt: number,
  nowMs: number,
  maxSeconds?: number,
): number {
  const rawSeconds = Math.max(0, Math.ceil((timerEndAt - nowMs) / 1000));
  if (maxSeconds !== undefined && maxSeconds >= 0) {
    return Math.min(maxSeconds, rawSeconds);
  }
  return rawSeconds;
}

export function formatRemainingTime(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationLabel(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  if (minutes > 0 && seconds > 0) {
    return `${minutes}分${seconds}秒`;
  }
  if (minutes > 0) {
    return `${minutes}分`;
  }
  return `${seconds}秒`;
}

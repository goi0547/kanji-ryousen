import { describe, expect, it } from 'vitest';
import {
  calculateRemainingSeconds,
  formatDurationLabel,
  formatRemainingTime,
  isTimerWarning,
} from './examTimer';

describe('examTimer utilities', () => {
  it('終了予定時刻と現在時刻から残り秒数を切り上げ計算し、上限と0でクランプする', () => {
    const start = 1_000_000;
    const end = start + 90_000;

    expect(calculateRemainingSeconds(end, start, 90)).toBe(90);
    expect(calculateRemainingSeconds(end, start - 5_000, 90)).toBe(90);
    expect(calculateRemainingSeconds(end, start + 250, 90)).toBe(90);
    expect(calculateRemainingSeconds(end, start + 1_000, 90)).toBe(89);
    expect(calculateRemainingSeconds(end, end - 1, 90)).toBe(1);
    expect(calculateRemainingSeconds(end, end, 90)).toBe(0);
    expect(calculateRemainingSeconds(end, end + 5_000, 90)).toBe(0);
  });

  it('残り秒数をMM:SS形式に整形する', () => {
    expect(formatRemainingTime(90)).toBe('01:30');
    expect(formatRemainingTime(3600)).toBe('60:00');
    expect(formatRemainingTime(5)).toBe('00:05');
    expect(formatRemainingTime(0)).toBe('00:00');
    expect(formatRemainingTime(-10)).toBe('00:00');
  });

  it('試験時間（秒）を自然な日本語表記に整形する', () => {
    expect(formatDurationLabel(90)).toBe('1分30秒');
    expect(formatDurationLabel(3600)).toBe('60分');
    expect(formatDurationLabel(60)).toBe('1分');
    expect(formatDurationLabel(45)).toBe('45秒');
  });

  it('残り時間が総試験時間の10%以下のとき警告状態と判定する', () => {
    // 90秒（1分30秒）→ 9秒以下で警告
    expect(isTimerWarning(10, 90)).toBe(false);
    expect(isTimerWarning(9, 90)).toBe(true);
    expect(isTimerWarning(0, 90)).toBe(true);

    // 3600秒（60分）→ 360秒（6分）以下で警告
    expect(isTimerWarning(361, 3600)).toBe(false);
    expect(isTimerWarning(360, 3600)).toBe(true);

    // 総試験時間が不明・不正な場合はfalse
    expect(isTimerWarning(5, null)).toBe(false);
    expect(isTimerWarning(0, 0)).toBe(false);
  });
});

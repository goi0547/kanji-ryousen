import { describe, expect, it } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
} from '@/repositories/builtInTemplates';
import { buildExamResultRecord } from '@/utils/examResult';
import { buildOfficialScoreTrendSeries } from './scoreTrend';

describe('scoreTrend utilities', () => {
  it('本試験形式のみを抽出し、一級本試験と準一級本試験に分けて時系列昇順で集計する', () => {
    const level1Old = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-10T10:00:00.000Z',
        'l1-1',
        { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 1 },
      ),
      totalEarned: 145,
    };
    const level1New = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-20T10:00:00.000Z',
        'l1-2',
        { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 2 },
      ),
      totalEarned: 168,
    };
    const level1Mock = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-15T10:00:00.000Z',
        'l1-mock',
        { examFormat: 'mock', examName: '第1回予想模試', attemptNumber: 1 },
      ),
      totalEarned: 180,
    };
    const pre1Official = {
      ...buildExamResultRecord(
        KANKEN_PRE_1_TEMPLATE,
        {},
        '2026-12-18T10:00:00.000Z',
        'p1-1',
        { examFormat: 'official', examName: 'H30-1本試験', attemptNumber: 1 },
      ),
      totalEarned: 172,
    };

    const records = [level1New, pre1Official, level1Mock, level1Old];

    const level1Series = buildOfficialScoreTrendSeries(records, 'kanken-1');
    expect(level1Series.category.label).toBe('一級本試験');
    expect(level1Series.points.map((point) => point.id)).toEqual([
      'l1-1',
      'l1-2',
    ]);
    expect(level1Series.points[0]?.xLabel).toBe('R5-3');
    expect(level1Series.points[1]?.xLabel).toBe('R5-3(2)');
    expect(level1Series.stats).toEqual({
      count: 2,
      latestScore: 168,
      highestScore: 168,
      averageScore: 156.5,
      passedCount: 1,
    });
    expect(level1Series.passingScore).toBe(160);

    const pre1Series = buildOfficialScoreTrendSeries(records, 'kanken-pre-1');
    expect(pre1Series.category.label).toBe('準一級本試験');
    expect(pre1Series.points).toHaveLength(1);
    expect(pre1Series.points[0]).toMatchObject({
      id: 'p1-1',
      xLabel: 'H30-1',
      earned: 172,
      passStatus: 'passed',
    });
    expect(pre1Series.stats).toEqual({
      count: 1,
      latestScore: 172,
      highestScore: 172,
      averageScore: 172,
      passedCount: 1,
    });
  });

  it('該当する本試験記録がない場合は空配列とstats: nullを返す', () => {
    const mockOnly = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {},
      '2026-12-20T10:00:00.000Z',
      'mock-only',
      { examFormat: 'mock', examName: '模試' },
    );

    const series = buildOfficialScoreTrendSeries([mockOnly], 'kanken-1');
    expect(series.points).toEqual([]);
    expect(series.stats).toBeNull();
    expect(series.maxScore).toBe(200);
    expect(series.passingScore).toBe(160);
  });
});

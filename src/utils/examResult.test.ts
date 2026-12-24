import { describe, expect, it } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
} from '@/repositories/builtInTemplates';
import {
  buildExamResultRecord,
  calculateNextAttemptNumber,
  calculateScorePercentage,
  countUngradedQuestions,
  evaluatePassStatus,
  normalizeExamResultRecord,
  resolveAttemptNumbers,
} from './examResult';

describe('examResult utilities', () => {
  it('テンプレートと正誤マップから手書き座標を含まない軽量な結果レコードを生成する', () => {
    const record = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {
        'sec-1-main-q1': 'correct',
        'sec-1-main-q2': 'incorrect',
        'sec-4-1-q1': 'correct',
        'sec-9-2-q1': 'correct',
      },
      '2026-12-11T15:30:00.000Z',
      'result-test-1',
      { examFormat: 'official', examName: 'R5-3本試験' },
    );

    expect(record).toMatchObject({
      version: 1,
      id: 'result-test-1',
      templateId: 'preset-kanken-1',
      templateName: '一級',
      examFormat: 'official',
      examName: 'R5-3本試験',
      totalEarned: 4,
      totalMax: 200,
      passingScore: 160,
      totalQuestions: 130,
      correctCount: 3,
      incorrectCount: 1,
      ungradedCount: 126,
    });
    expect(record.majorSections).toHaveLength(9);
    expect(record.gradesByQuestion).toEqual({
      'sec-1-main-q1': 'correct',
      'sec-1-main-q2': 'incorrect',
      'sec-4-1-q1': 'correct',
      'sec-9-2-q1': 'correct',
    });
    expect(JSON.stringify(record)).not.toContain('strokes');
  });

  it('未採点設問数と得点率を正しく計算する', () => {
    expect(
      countUngradedQuestions(KANKEN_LEVEL_1_TEMPLATE, {
        'sec-1-main-q1': 'correct',
        'sec-1-main-q2': 'incorrect',
      }),
    ).toBe(128);

    expect(calculateScorePercentage(160, 200)).toBe(80);
    expect(calculateScorePercentage(161, 200)).toBe(80.5);
    expect(calculateScorePercentage(0, 0)).toBe(0);

    expect(evaluatePassStatus(160, 160)).toBe('passed');
    expect(evaluatePassStatus(185, 160)).toBe('passed');
    expect(evaluatePassStatus(159, 160)).toBe('failed');
    expect(evaluatePassStatus(100, undefined)).toBeUndefined();
  });

  it('normalizeExamResultRecordは有効なレコードを復元し不正データを除外する', () => {
    const valid = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      { 'sec-1-main-q1': 'correct' },
      '2026-12-11T15:30:00.000Z',
      'result-valid',
    );

    expect(normalizeExamResultRecord(valid)).toEqual(valid);
    expect(
      normalizeExamResultRecord({ ...valid, attemptNumber: 0 }),
    ).toBeNull();
    expect(
      normalizeExamResultRecord({ ...valid, examFormat: 'invalid-format' }),
    ).toBeNull();
    expect(normalizeExamResultRecord({ version: 99, id: 'bad' })).toBeNull();
    expect(normalizeExamResultRecord(null)).toBeNull();
  });

  it('同じテンプレート・同じ試験名の実施回数を算出・解決できる', () => {
    const first = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {},
      '2026-12-10T10:00:00.000Z',
      'r-1',
      { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 1 },
    );
    const second = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {},
      '2026-12-11T10:00:00.000Z',
      'r-2',
      { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 2 },
    );
    const pre1First = buildExamResultRecord(
      KANKEN_PRE_1_TEMPLATE,
      {},
      '2026-12-12T10:00:00.000Z',
      'r-pre1',
      { examFormat: 'official', examName: 'R5-3本試験' },
    );
    const unnamed = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {},
      '2026-12-13T10:00:00.000Z',
      'r-unnamed',
    );

    expect(
      calculateNextAttemptNumber([], KANKEN_LEVEL_1_TEMPLATE.id, 'R5-3本試験'),
    ).toBe(1);
    expect(
      calculateNextAttemptNumber(
        [second, first, pre1First],
        KANKEN_LEVEL_1_TEMPLATE.id,
        'R5-3本試験',
      ),
    ).toBe(3);
    expect(
      calculateNextAttemptNumber(
        [second, first, pre1First],
        KANKEN_PRE_1_TEMPLATE.id,
        'R5-3本試験',
      ),
    ).toBe(2);
    expect(
      calculateNextAttemptNumber([first], KANKEN_LEVEL_1_TEMPLATE.id, ''),
    ).toBeUndefined();

    expect(resolveAttemptNumbers([second, pre1First, first, unnamed])).toEqual({
      'r-1': 1,
      'r-2': 2,
      'r-pre1': 1,
    });
  });
});

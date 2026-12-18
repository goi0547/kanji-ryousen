import { describe, expect, it } from 'vitest';
import { KANKEN_LEVEL_1_TEMPLATE } from '@/repositories/builtInTemplates';
import type { ExamTemplate } from '@/types/examTemplate';
import {
  formatFreeExamName,
  formatOfficialExamName,
  getDefaultOfficialFiscalYearCode,
  getOfficialFiscalYearOptions,
  MAX_EXAM_NAME_LENGTH,
  normalizeFreeRoundInput,
  parsePositiveRound,
  resolveSetupExamMetadata,
  sanitizeExamName,
  supportsExamFormatSelection,
} from './examMetadata';

const CUSTOM_TEMPLATE: ExamTemplate = {
  version: 1,
  id: 'custom-1',
  name: 'カスタム模試',
  isBuiltIn: false,
  majorSections: [],
};

describe('examMetadata utilities', () => {
  it('令和と平成の年度選択肢を生成し、令和5年度第3回や平成30年度第1回を正しく整形する', () => {
    const options = getOfficialFiscalYearOptions(new Date(2026, 11, 18));

    expect(options.reiwa[0]?.code).toBe('R8');
    expect(options.reiwa.at(-1)?.code).toBe('R1');
    expect(options.reiwa.at(-1)?.label).toBe('R1（令和元年度）');
    expect(options.heisei[0]?.code).toBe('H30');
    expect(options.heisei.at(-1)?.code).toBe('H1');
    expect(options.heisei.at(-1)?.label).toBe('H1（平成元年度）');

    expect(formatOfficialExamName('R5', 3)).toBe('R5-3本試験');
    expect(formatOfficialExamName('H30', 1)).toBe('H30-1本試験');
  });

  it('基準日から既定の令和年度コードを計算する（1〜3月は前年度扱い）', () => {
    expect(getDefaultOfficialFiscalYearCode(new Date(2026, 11, 18))).toBe('R8');
    expect(getDefaultOfficialFiscalYearCode(new Date(2026, 1, 15))).toBe('R7');
  });

  it('テンプレート種別と形式に応じて適切なexamFormatとexamNameを決定する', () => {
    expect(supportsExamFormatSelection(KANKEN_LEVEL_1_TEMPLATE)).toBe(true);
    expect(supportsExamFormatSelection(CUSTOM_TEMPLATE)).toBe(false);

    expect(
      resolveSetupExamMetadata({
        template: KANKEN_LEVEL_1_TEMPLATE,
        examFormat: 'official',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '無視される入力',
      }),
    ).toEqual({
      examFormat: 'official',
      examName: 'R5-3本試験',
    });

    expect(
      resolveSetupExamMetadata({
        template: KANKEN_LEVEL_1_TEMPLATE,
        examFormat: 'mock',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '  予想模試 第2回  ',
      }),
    ).toEqual({
      examFormat: 'mock',
      examName: '予想模試 第2回',
    });

    expect(
      resolveSetupExamMetadata({
        template: KANKEN_LEVEL_1_TEMPLATE,
        examFormat: 'mock',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '○○模試',
        freeRound: '2',
      }),
    ).toEqual({
      examFormat: 'mock',
      examName: '第2回○○模試',
    });

    expect(
      resolveSetupExamMetadata({
        template: KANKEN_LEVEL_1_TEMPLATE,
        examFormat: 'mock',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '   ',
        freeRound: '3',
      }),
    ).toEqual({
      examFormat: 'mock',
      examName: '第3回模試',
    });

    expect(
      resolveSetupExamMetadata({
        template: KANKEN_LEVEL_1_TEMPLATE,
        examFormat: 'mock',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '   ',
      }),
    ).toEqual({
      examFormat: 'mock',
      examName: '模試',
    });

    expect(
      resolveSetupExamMetadata({
        template: CUSTOM_TEMPLATE,
        examFormat: 'official',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '四字熟語ドリル',
      }),
    ).toEqual({
      examName: '四字熟語ドリル',
    });

    expect(
      resolveSetupExamMetadata({
        template: CUSTOM_TEMPLATE,
        examFormat: 'official',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '四字熟語ドリル',
        freeRound: '５',
      }),
    ).toEqual({
      examName: '第5回四字熟語ドリル',
    });

    expect(
      resolveSetupExamMetadata({
        template: CUSTOM_TEMPLATE,
        examFormat: 'official',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '',
        freeRound: '1',
      }),
    ).toEqual({
      examName: '第1回',
    });

    expect(
      resolveSetupExamMetadata({
        template: CUSTOM_TEMPLATE,
        examFormat: 'official',
        officialFiscalYear: 'R5',
        officialRound: 3,
        freeExamName: '',
      }),
    ).toEqual({});
  });

  it('任意の回の入力値を正の整数として正規化し、第n回形式で整形できる', () => {
    expect(normalizeFreeRoundInput('１２回')).toBe('12');
    expect(normalizeFreeRoundInput('003')).toBe('3');
    expect(normalizeFreeRoundInput('0')).toBe('');
    expect(normalizeFreeRoundInput('abc')).toBe('');

    expect(parsePositiveRound('4')).toBe(4);
    expect(parsePositiveRound('０')).toBeUndefined();
    expect(parsePositiveRound('')).toBeUndefined();
    expect(parsePositiveRound(-1)).toBeUndefined();

    expect(formatFreeExamName('○○模試', 3)).toBe('第3回○○模試');
    expect(formatFreeExamName('○○模試', undefined)).toBe('○○模試');
    expect(formatFreeExamName(undefined, 2)).toBe('第2回');
  });

  it('試験名の前後空白を除去し最大文字数で切り詰める', () => {
    expect(sanitizeExamName('  テスト  ')).toBe('テスト');
    expect(sanitizeExamName('   ')).toBeUndefined();
    expect(sanitizeExamName(123)).toBeUndefined();
    expect(sanitizeExamName('あ'.repeat(60))).toHaveLength(MAX_EXAM_NAME_LENGTH);
  });
});

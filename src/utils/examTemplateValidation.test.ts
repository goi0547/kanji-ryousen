import { describe, expect, it } from 'vitest';
import { BUILT_IN_TEMPLATES } from '@/repositories/builtInTemplates';
import { validateExamTemplate } from './examTemplateValidation';

describe('validateExamTemplate', () => {
  it('組み込みテンプレート（一級・準一級）はすべてバリデーションを通過する', () => {
    for (const preset of BUILT_IN_TEMPLATES) {
      const result = validateExamTemplate(preset);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.template).toEqual(preset);
      }
    }
  });

  it('未対応バージョンや必須項目欠損をエラーとして検出する', () => {
    const result = validateExamTemplate({
      version: 999,
      id: '',
      name: '  ',
      isBuiltIn: false,
      majorSections: [],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('重複する小問ID・不正な設問数や配点・不正な採番形式を拒否する', () => {
    const result = validateExamTemplate({
      version: 1,
      id: 'custom-invalid',
      name: '不正テンプレート',
      isBuiltIn: false,
      majorSections: [
        {
          id: 'sec-1',
          label: '（一）',
          subSections: [
            {
              id: 'dup-sub',
              questionCount: 0,
              pointsPerQuestion: 1.5,
              numberingStyle: 'roman',
            },
            {
              id: 'dup-sub',
              questionCount: 5,
              pointsPerQuestion: 2,
              numberingStyle: 'number',
            },
          ],
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((message) => message.includes('重複'))).toBe(true);
      expect(result.errors.some((message) => message.includes('設問数'))).toBe(true);
      expect(result.errors.some((message) => message.includes('配点'))).toBe(true);
      expect(result.errors.some((message) => message.includes('設問番号形式'))).toBe(true);
    }
  });

  it('合格点は未設定・満点以下の正の整数を許容し、範囲外や非整数を拒否する', () => {
    const base = {
      version: 1,
      id: 'custom-pass-test',
      name: '合格点テスト',
      isBuiltIn: false,
      majorSections: [
        {
          id: 'sec-1',
          label: '（一）',
          subSections: [
            {
              id: 'sec-1-main',
              questionCount: 10,
              pointsPerQuestion: 2,
              numberingStyle: 'number',
            },
          ],
        },
      ],
    };

    // 合格点未設定
    const withoutPassing = validateExamTemplate(base);
    expect(withoutPassing.ok).toBe(true);
    if (withoutPassing.ok) {
      expect(withoutPassing.template.passingScore).toBeUndefined();
    }

    // 任意の合格点（満点20に対して16）
    const withPassing = validateExamTemplate({ ...base, passingScore: 16 });
    expect(withPassing.ok).toBe(true);
    if (withPassing.ok) {
      expect(withPassing.template.passingScore).toBe(16);
    }

    // 満点超過（21）や 0 / 小数は拒否
    const overMax = validateExamTemplate({ ...base, passingScore: 21 });
    expect(overMax.ok).toBe(false);

    const zeroPassing = validateExamTemplate({ ...base, passingScore: 0 });
    expect(zeroPassing.ok).toBe(false);

    const decimalPassing = validateExamTemplate({ ...base, passingScore: 15.5 });
    expect(decimalPassing.ok).toBe(false);
  });

  it('試験時間（timeLimitSeconds）は未設定または正の整数を許容し、0以下や小数を拒否する', () => {
    const base = {
      version: 1,
      id: 'custom-time-test',
      name: '時間設定テスト',
      isBuiltIn: false,
      majorSections: [
        {
          id: 'sec-1',
          label: '（一）',
          subSections: [
            {
              id: 'sec-1-main',
              questionCount: 5,
              pointsPerQuestion: 2,
              numberingStyle: 'number',
            },
          ],
        },
      ],
    };

    const withTime = validateExamTemplate({ ...base, timeLimitSeconds: 90 });
    expect(withTime.ok).toBe(true);
    if (withTime.ok) {
      expect(withTime.template.timeLimitSeconds).toBe(90);
    }

    expect(validateExamTemplate({ ...base, timeLimitSeconds: 0 }).ok).toBe(false);
    expect(validateExamTemplate({ ...base, timeLimitSeconds: 1.5 }).ok).toBe(false);
  });
});

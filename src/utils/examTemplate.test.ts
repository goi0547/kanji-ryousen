import { describe, expect, it } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
} from '@/repositories/builtInTemplates';
import {
  expandTemplateQuestions,
  findQuestionById,
  formatQuestionNumber,
  getAdjacentQuestions,
  getTemplateSummary,
} from './examTemplate';

describe('examTemplate utilities', () => {
  it('数字形式とカタカナ形式の設問番号を正しく採番する', () => {
    expect(formatQuestionNumber(0, 'number')).toBe('1');
    expect(formatQuestionNumber(29, 'number')).toBe('30');

    expect(formatQuestionNumber(0, 'katakana')).toBe('ア');
    expect(formatQuestionNumber(9, 'katakana')).toBe('コ');
    expect(formatQuestionNumber(45, 'katakana')).toBe('ン');
    expect(formatQuestionNumber(46, 'katakana')).toBe('ア2');
  });

  it('一級テンプレートは大問9・全130問・合計200点・合格点160点の構成である', () => {
    const summary = getTemplateSummary(KANKEN_LEVEL_1_TEMPLATE);

    expect(summary).toEqual({
      majorSectionCount: 9,
      totalQuestions: 130,
      totalPoints: 200,
      passingScore: 160,
      timeLimitSeconds: 3600,
    });
  });

  it('一級テンプレートの各ブロックの設問数・配点・採番方式が仕様通り展開される', () => {
    const questions = expandTemplateQuestions(KANKEN_LEVEL_1_TEMPLATE);
    expect(questions).toHaveLength(130);

    // すべての設問IDが一意であること
    const uniqueIds = new Set(questions.map((q) => q.id));
    expect(uniqueIds.size).toBe(130);

    // 各大問・小問ごとの設問数・配点・先頭/末尾ラベルを検証
    const expectedBlocks = [
      { subId: 'sec-1-main', count: 30, points: 1, first: '（一） 1', last: '（一） 30' },
      { subId: 'sec-2-main', count: 20, points: 2, first: '（二） 1', last: '（二） 20' },
      { subId: 'sec-3-main', count: 5, points: 2, first: '（三） 1', last: '（三） 5' },
      { subId: 'sec-4-1', count: 10, points: 2, first: '（四） 問1 1', last: '（四） 問1 10' },
      { subId: 'sec-4-2', count: 5, points: 2, first: '（四） 問2 1', last: '（四） 問2 5' },
      { subId: 'sec-5-main', count: 10, points: 1, first: '（五） 1', last: '（五） 10' },
      { subId: 'sec-6-main', count: 10, points: 1, first: '（六） 1', last: '（六） 10' },
      { subId: 'sec-7-main', count: 10, points: 2, first: '（七） 1', last: '（七） 10' },
      { subId: 'sec-8-main', count: 10, points: 2, first: '（八） 1', last: '（八） 10' },
      { subId: 'sec-9-1', count: 10, points: 2, first: '（九） 問1 1', last: '（九） 問1 10' },
      { subId: 'sec-9-2', count: 10, points: 1, first: '（九） 問2 ア', last: '（九） 問2 コ' },
    ];

    for (const block of expectedBlocks) {
      const blockQuestions = questions.filter((q) => q.subSectionId === block.subId);
      expect(blockQuestions).toHaveLength(block.count);
      expect(blockQuestions.every((q) => q.points === block.points)).toBe(true);
      expect(blockQuestions[0]?.displayLabel).toBe(block.first);
      expect(blockQuestions[blockQuestions.length - 1]?.displayLabel).toBe(
        block.last,
      );
    }

    // カタカナ採番は大問（九）問2のみであること
    const katakanaQuestions = questions.filter((q) =>
      /^[ア-ン]/.test(q.questionNumberLabel),
    );
    expect(katakanaQuestions).toHaveLength(10);
    expect(katakanaQuestions.every((q) => q.subSectionId === 'sec-9-2')).toBe(
      true,
    );
    expect(katakanaQuestions.map((q) => q.questionNumberLabel)).toEqual([
      'ア',
      'イ',
      'ウ',
      'エ',
      'オ',
      'カ',
      'キ',
      'ク',
      'ケ',
      'コ',
    ]);
  });

  it('findQuestionByIdで特定の設問を取得できる', () => {
    const target = findQuestionById(KANKEN_LEVEL_1_TEMPLATE, 'sec-9-2-q1');

    expect(target).toMatchObject({
      id: 'sec-9-2-q1',
      majorSectionLabel: '（九）',
      subSectionLabel: '問2',
      questionNumberLabel: 'ア',
      displayLabel: '（九） 問2 ア',
      points: 1,
    });
    expect(findQuestionById(KANKEN_LEVEL_1_TEMPLATE, 'unknown-id')).toBeUndefined();
  });

  it('準一級テンプレートは大問10・全130問・合計200点・合格点160点で、大問（十）問2のみカタカナ採番である', () => {
    expect(getTemplateSummary(KANKEN_PRE_1_TEMPLATE)).toEqual({
      majorSectionCount: 10,
      totalQuestions: 130,
      totalPoints: 200,
      passingScore: 160,
      timeLimitSeconds: 3600,
    });

    const questions = expandTemplateQuestions(KANKEN_PRE_1_TEMPLATE);
    expect(questions).toHaveLength(130);
    expect(new Set(questions.map((q) => q.id)).size).toBe(130);

    const expectedBlocks = [
      { subId: 'sec-1-main', count: 30, points: 1, first: '（一） 1', last: '（一） 30' },
      { subId: 'sec-2-main', count: 10, points: 1, first: '（二） 1', last: '（二） 10' },
      { subId: 'sec-3-main', count: 10, points: 1, first: '（三） 1', last: '（三） 10' },
      { subId: 'sec-4-main', count: 5, points: 2, first: '（四） 1', last: '（四） 5' },
      { subId: 'sec-5-main', count: 20, points: 2, first: '（五） 1', last: '（五） 20' },
      { subId: 'sec-6-main', count: 5, points: 2, first: '（六） 1', last: '（六） 5' },
      { subId: 'sec-7-1', count: 10, points: 2, first: '（七） 問1 1', last: '（七） 問1 10' },
      { subId: 'sec-7-2', count: 5, points: 2, first: '（七） 問2 1', last: '（七） 問2 5' },
      { subId: 'sec-8-main', count: 10, points: 2, first: '（八） 1', last: '（八） 10' },
      { subId: 'sec-9-main', count: 10, points: 2, first: '（九） 1', last: '（九） 10' },
      { subId: 'sec-10-1', count: 5, points: 2, first: '（十） 問1 1', last: '（十） 問1 5' },
      { subId: 'sec-10-2', count: 10, points: 1, first: '（十） 問2 ア', last: '（十） 問2 コ' },
    ];

    for (const block of expectedBlocks) {
      const blockQuestions = questions.filter((q) => q.subSectionId === block.subId);
      expect(blockQuestions).toHaveLength(block.count);
      expect(blockQuestions.every((q) => q.points === block.points)).toBe(true);
      expect(blockQuestions[0]?.displayLabel).toBe(block.first);
      expect(blockQuestions[blockQuestions.length - 1]?.displayLabel).toBe(
        block.last,
      );
    }

    const katakanaQuestions = questions.filter((q) =>
      /^[ア-ン]/.test(q.questionNumberLabel),
    );
    expect(katakanaQuestions).toHaveLength(10);
    expect(katakanaQuestions.every((q) => q.subSectionId === 'sec-10-2')).toBe(
      true,
    );
  });

  it('getAdjacentQuestionsで大問・小問をまたいだ前後の設問を取得できる', () => {
    const questions = expandTemplateQuestions(KANKEN_LEVEL_1_TEMPLATE);

    // 先頭設問
    const atFirst = getAdjacentQuestions(questions, 'sec-1-main-q1');
    expect(atFirst.previous).toBeUndefined();
    expect(atFirst.next?.id).toBe('sec-1-main-q2');

    // 大問またぎ: （一）30 → （二）1
    const atMajorEnd = getAdjacentQuestions(questions, 'sec-1-main-q30');
    expect(atMajorEnd.previous?.id).toBe('sec-1-main-q29');
    expect(atMajorEnd.next?.id).toBe('sec-2-main-q1');

    // 小問またぎ: （四）問1 10 → （四）問2 1
    const atSubEnd = getAdjacentQuestions(questions, 'sec-4-1-q10');
    expect(atSubEnd.next?.id).toBe('sec-4-2-q1');

    // 小問・採番形式またぎ: （九）問1 10 → （九）問2 ア
    const atNineSubEnd = getAdjacentQuestions(questions, 'sec-9-1-q10');
    expect(atNineSubEnd.next?.id).toBe('sec-9-2-q1');
    expect(atNineSubEnd.next?.displayLabel).toBe('（九） 問2 ア');

    // 最終設問
    const atLast = getAdjacentQuestions(questions, 'sec-9-2-q10');
    expect(atLast.previous?.id).toBe('sec-9-2-q9');
    expect(atLast.next).toBeUndefined();
  });
});

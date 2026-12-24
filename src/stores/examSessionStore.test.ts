import { beforeEach, describe, expect, it } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE_ID,
  KANKEN_PRE_1_TEMPLATE_ID,
} from '@/repositories/builtInTemplates';
import type { Stroke } from '@/types/handwriting';
import {
  ACTIVE_EXAM_STORAGE_KEY,
  extractPersistedSession,
  extractPersistedStrokes,
  useExamSessionStore,
} from './examSessionStore';

function makeStroke(
  id: string,
  tool: Stroke['tool'] = 'pen',
  widthPreset: Stroke['widthPreset'] = 'medium',
): Stroke {
  return {
    id,
    tool,
    widthPreset,
    points: [
      { x: 0.2, y: 0.3, pressure: 0.5 },
      { x: 0.4, y: 0.6, pressure: 0.7 },
    ],
  };
}

describe('useExamSessionStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useExamSessionStore.getState().resetSession();
  });

  it('初期状態は一級テンプレートの先頭設問が選択され、phaseはidleである', () => {
    const state = useExamSessionStore.getState();

    expect(state.phase).toBe('idle');
    expect(state.templateId).toBe(KANKEN_LEVEL_1_TEMPLATE_ID);
    expect(state.currentQuestionId).toBe('sec-1-main-q1');
    expect(state.historiesByQuestion).toEqual({});
  });

  it('startExam・startGradingでphaseが遷移しlocalStorageへ永続化される', () => {
    const store = useExamSessionStore.getState();

    store.startExam(KANKEN_PRE_1_TEMPLATE_ID, {
      examFormat: 'official',
      examName: 'R5-3本試験',
      timerEnabled: true,
    });
    expect(useExamSessionStore.getState().phase).toBe('exam');
    expect(useExamSessionStore.getState().templateId).toBe(
      KANKEN_PRE_1_TEMPLATE_ID,
    );
    expect(useExamSessionStore.getState().examFormat).toBe('official');
    expect(useExamSessionStore.getState().examName).toBe('R5-3本試験');
    expect(useExamSessionStore.getState().timerDurationSeconds).toBe(3600);
    expect(useExamSessionStore.getState().timerEndAt).not.toBeNull();
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).toContain(
      '"phase":"exam"',
    );
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).toContain(
      `"templateId":"${KANKEN_PRE_1_TEMPLATE_ID}"`,
    );
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).toContain(
      '"examFormat":"official"',
    );
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).toContain(
      '"examName":"R5-3本試験"',
    );
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).toContain(
      '"timerDurationSeconds":3600',
    );

    store.selectQuestion('sec-10-2-q10');
    expect(useExamSessionStore.getState().currentQuestionId).toBe(
      'sec-10-2-q10',
    );

    store.startGrading();
    expect(useExamSessionStore.getState().phase).toBe('grading');
    expect(useExamSessionStore.getState().timerEndAt).toBeNull();
    expect(useExamSessionStore.getState().timerDurationSeconds).toBeNull();
    expect(useExamSessionStore.getState().currentQuestionId).toBe(
      'sec-1-main-q1',
    );
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).toContain(
      '"phase":"grading"',
    );
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).toContain(
      '"currentQuestionId":"sec-1-main-q1"',
    );
  });

  it('設問を切り替えても各設問の手書きストロークと履歴が独立して保持される', () => {
    const s1 = makeStroke('s1');
    const s2 = makeStroke('s2');
    const s3 = makeStroke('s3');

    const store = useExamSessionStore.getState();
    store.addStroke(s1);
    store.selectQuestion('sec-9-2-q1');
    store.addStroke(s2);
    store.addStroke(s3);
    store.undo();

    // 大問（九）問2 ア は s2 のみ残り、redo 履歴に s3 がある
    const q9History =
      useExamSessionStore.getState().historiesByQuestion['sec-9-2-q1'];
    expect(q9History?.strokes).toEqual([s2]);
    expect(q9History?.redoStack).toHaveLength(1);

    // 大問（一）1 に戻ると s1 が保持されている
    store.selectQuestion('sec-1-main-q1');
    const q1History =
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1'];
    expect(q1History?.strokes).toEqual([s1]);

    const saved = window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
    expect(saved).not.toBeNull();
    expect(saved).toContain('sec-1-main-q1');
    expect(saved).toContain('sec-9-2-q1');
    expect(saved).not.toContain('undoStack');
  });

  it('ペンと消しゴムの切り替えおよび各ツールの太さを独立して保持できる', () => {
    const store = useExamSessionStore.getState();

    expect(store.activeTool).toBe('pen');
    expect(store.penWidth).toBe('medium');
    expect(store.eraserWidth).toBe('medium');

    store.setStrokeWidth('pen', 'thin');
    store.setActiveTool('eraser');
    store.setStrokeWidth('eraser', 'thick');

    const updated = useExamSessionStore.getState();
    expect(updated.activeTool).toBe('eraser');
    expect(updated.penWidth).toBe('thin');
    expect(updated.eraserWidth).toBe('thick');
  });

  it('全部消す・一画戻す・やり直すの状態遷移が選択中設問で正しく動作する', () => {
    const s1 = makeStroke('s1', 'pen', 'medium');
    const s2 = makeStroke('s2', 'eraser', 'thick');

    const store = useExamSessionStore.getState();
    store.addStroke(s1);
    store.addStroke(s2);
    store.clearStrokes();
    expect(
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1']
        ?.strokes,
    ).toEqual([]);

    store.undo();
    expect(
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1']
        ?.strokes,
    ).toEqual([s1, s2]);

    store.undo();
    expect(
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1']
        ?.strokes,
    ).toEqual([s1]);

    store.redo();
    expect(
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1']
        ?.strokes,
    ).toEqual([s1, s2]);

    store.redo();
    expect(
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1']
        ?.strokes,
    ).toEqual([]);
  });

  it('旧形式（v1単一キャンバス）およびv2永続化データから安全に復元できる', () => {
    const legacyRestored = extractPersistedSession({
      strokes: [
        {
          id: 'legacy-1',
          points: [{ x: 0.2, y: 0.4, pressure: 0.5 }],
        },
      ],
    });
    expect(legacyRestored.templateId).toBe(KANKEN_LEVEL_1_TEMPLATE_ID);
    expect(legacyRestored.currentQuestionId).toBe('sec-1-main-q1');
    expect(
      legacyRestored.historiesByQuestion['sec-1-main-q1']?.strokes,
    ).toEqual([
      {
        id: 'legacy-1',
        tool: 'pen',
        widthPreset: 'medium',
        points: [{ x: 0.2, y: 0.4, pressure: 0.5 }],
      },
    ]);

    const examTimerRestored = extractPersistedSession({
      phase: 'exam',
      templateId: KANKEN_LEVEL_1_TEMPLATE_ID,
      timerEndAt: 2_000_000,
      timerDurationSeconds: 3600,
      currentQuestionId: 'sec-1-main-q1',
      strokesByQuestion: {},
    });
    expect(examTimerRestored.timerEndAt).toBe(2_000_000);
    expect(examTimerRestored.timerDurationSeconds).toBe(3600);

    const v2Restored = extractPersistedSession({
      phase: 'grading',
      templateId: KANKEN_LEVEL_1_TEMPLATE_ID,
      examFormat: 'mock',
      examName: '予想模試1',
      currentQuestionId: 'sec-9-2-q10',
      strokesByQuestion: {
        'sec-9-2-q10': [makeStroke('k10')],
        'invalid-question-id': [makeStroke('ignored')],
      },
    });
    expect(v2Restored.phase).toBe('grading');
    expect(v2Restored.examFormat).toBe('mock');
    expect(v2Restored.examName).toBe('予想模試1');
    expect(v2Restored.currentQuestionId).toBe('sec-9-2-q10');
    expect(
      v2Restored.historiesByQuestion['sec-9-2-q10']?.strokes,
    ).toHaveLength(1);
    expect(
      v2Restored.historiesByQuestion['invalid-question-id'],
    ).toBeUndefined();

    const gradedRestored = extractPersistedSession({
      phase: 'grading',
      templateId: KANKEN_LEVEL_1_TEMPLATE_ID,
      currentQuestionId: 'sec-1-main-q1',
      strokesByQuestion: {},
      gradesByQuestion: {
        'sec-1-main-q1': 'correct',
        'sec-1-main-q2': 'incorrect',
        'sec-1-main-q3': 'unknown',
        'invalid-id': 'correct',
      },
    });
    expect(gradedRestored.gradesByQuestion).toEqual({
      'sec-1-main-q1': 'correct',
      'sec-1-main-q2': 'incorrect',
    });

    expect(
      extractPersistedStrokes([
        { id: 'ok', points: [{ x: 0.1, y: 0.1, pressure: 0.5 }] },
        { invalid: true },
      ]),
    ).toHaveLength(1);
  });

  it('一時的なstorageErrorはlocalStorageへ永続化されない', () => {
    useExamSessionStore.setState({ storageError: '容量エラー' });
    useExamSessionStore.getState().addStroke(makeStroke('stroke-2'));

    const saved = window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
    expect(saved).not.toContain('容量エラー');

    useExamSessionStore.getState().clearStorageError();
    expect(useExamSessionStore.getState().storageError).toBeNull();
  });

  it('問題ごとに正誤（correct/incorrect）を記録・切り替え・解除でき、localStorageへ保存される', () => {
    const store = useExamSessionStore.getState();

    store.toggleQuestionGrade('sec-1-main-q1', 'correct');
    store.toggleQuestionGrade('sec-1-main-q2', 'incorrect');
    expect(useExamSessionStore.getState().gradesByQuestion).toEqual({
      'sec-1-main-q1': 'correct',
      'sec-1-main-q2': 'incorrect',
    });

    const saved = window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
    expect(saved).toContain('"sec-1-main-q1":"correct"');
    expect(saved).toContain('"sec-1-main-q2":"incorrect"');

    // 別結果へ上書き
    store.toggleQuestionGrade('sec-1-main-q1', 'incorrect');
    expect(useExamSessionStore.getState().gradesByQuestion['sec-1-main-q1']).toBe(
      'incorrect',
    );

    // 同じ結果を押すと未採点へ戻る
    store.toggleQuestionGrade('sec-1-main-q1', 'incorrect');
    expect(
      useExamSessionStore.getState().gradesByQuestion['sec-1-main-q1'],
    ).toBeUndefined();

    // 不正な設問IDは無視される
    store.toggleQuestionGrade('invalid-question-id', 'correct');
    expect(
      useExamSessionStore.getState().gradesByQuestion['invalid-question-id'],
    ).toBeUndefined();
  });

  it('completeGradingでは結果シート出力用に手書き座標を保持し、resetSessionで破棄される', () => {
    const store = useExamSessionStore.getState();
    store.startExam();
    store.addStroke(makeStroke('s-for-sheet'));
    store.startGrading();
    store.toggleQuestionGrade('sec-1-main-q1', 'correct');

    store.completeGrading('result-final-1');

    const atResult = useExamSessionStore.getState();
    expect(atResult.phase).toBe('result');
    expect(atResult.lastCompletedResultId).toBe('result-final-1');
    expect(atResult.historiesByQuestion['sec-1-main-q1']?.strokes).toHaveLength(
      1,
    );

    const savedAtResult = window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
    expect(savedAtResult).toContain('"phase":"result"');
    expect(savedAtResult).toContain('"lastCompletedResultId":"result-final-1"');
    expect(savedAtResult).toContain('s-for-sheet');

    // トップへ戻る（resetSession）タイミングで手書き座標を破棄
    store.resetSession();
    expect(useExamSessionStore.getState().historiesByQuestion).toEqual({});
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).not.toContain(
      's-for-sheet',
    );
  });

  it('記録閲覧画面の状態と展開中の記録IDがlocalStorageへ永続化・復元される', () => {
    const store = useExamSessionStore.getState();

    store.openHistory();
    store.setHistoryTab('chart');
    store.setHistoryTrendCategory('kanken-pre-1');
    store.toggleHistoryRecordExpanded('rec-1');
    expect(useExamSessionStore.getState().phase).toBe('history');
    expect(useExamSessionStore.getState().historyTab).toBe('chart');
    expect(useExamSessionStore.getState().historyTrendCategory).toBe(
      'kanken-pre-1',
    );
    expect(useExamSessionStore.getState().expandedHistoryRecordIds).toEqual([
      'rec-1',
    ]);

    const saved = window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
    expect(saved).toContain('"phase":"history"');
    expect(saved).toContain('"historyTab":"chart"');
    expect(saved).toContain('"historyTrendCategory":"kanken-pre-1"');
    expect(saved).toContain('"expandedHistoryRecordIds":["rec-1"]');

    const restored = extractPersistedSession({
      phase: 'history',
      templateId: KANKEN_LEVEL_1_TEMPLATE_ID,
      currentQuestionId: 'sec-1-main-q1',
      historyTab: 'chart',
      historyTrendCategory: 'kanken-pre-1',
      expandedHistoryRecordIds: ['rec-1', 'rec-1', '', 123],
      strokesByQuestion: {},
    });
    expect(restored.phase).toBe('history');
    expect(restored.historyTab).toBe('chart');
    expect(restored.historyTrendCategory).toBe('kanken-pre-1');
    expect(restored.expandedHistoryRecordIds).toEqual(['rec-1']);

    store.closeHistory();
    expect(useExamSessionStore.getState().phase).toBe('idle');
    expect(useExamSessionStore.getState().historyTab).toBe('list');
    expect(useExamSessionStore.getState().historyTrendCategory).toBe(
      'kanken-1',
    );
    expect(useExamSessionStore.getState().expandedHistoryRecordIds).toEqual([]);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
} from '@/repositories/builtInTemplates';
import { buildExamResultRecord } from '@/utils/examResult';
import {
  EXAM_HISTORY_STORAGE_KEY,
  extractPersistedHistory,
  useExamHistoryStore,
} from './examHistoryStore';

describe('useExamHistoryStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useExamHistoryStore.setState({ records: [], storageError: null });
  });

  it('採点結果を履歴へ保存・取得でき、localStorageには手書き座標が含まれない', () => {
    const record = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      { 'sec-1-main-q1': 'correct', 'sec-2-main-q1': 'incorrect' },
      '2026-12-11T15:35:00.000Z',
      'res-1',
    );

    useExamHistoryStore.getState().addRecord(record);

    expect(useExamHistoryStore.getState().records).toHaveLength(1);
    expect(useExamHistoryStore.getState().getRecordById('res-1')).toEqual(record);

    const saved = window.localStorage.getItem(EXAM_HISTORY_STORAGE_KEY);
    expect(saved).not.toBeNull();
    expect(saved).toContain('"id":"res-1"');
    expect(saved).not.toContain('strokes');
  });

  it('extractPersistedHistoryは不正なレコードや重複IDを安全に除外する', () => {
    const valid = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      { 'sec-1-main-q1': 'correct' },
      '2026-12-11T15:35:00.000Z',
      'res-dup',
    );

    const restored = extractPersistedHistory({
      records: [valid, valid, { invalid: true }, { version: 99, id: 'old' }],
    });

    expect(restored.records).toEqual([valid]);
  });

  it('同じテンプレート・同じ試験名の記録を追加するたびに実施回数（attemptNumber）が自動で増える', () => {
    const store = useExamHistoryStore.getState();

    store.addRecord(
      buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        { 'sec-1-main-q1': 'correct' },
        '2026-12-20T10:00:00.000Z',
        'r-1',
        { examFormat: 'official', examName: 'R5-3本試験' },
      ),
    );
    store.addRecord(
      buildExamResultRecord(
        KANKEN_PRE_1_TEMPLATE,
        { 'sec-1-main-q1': 'correct' },
        '2026-12-20T11:00:00.000Z',
        'r-pre1',
        { examFormat: 'official', examName: 'R5-3本試験' },
      ),
    );
    store.addRecord(
      buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        { 'sec-1-main-q1': 'correct' },
        '2026-12-21T10:00:00.000Z',
        'r-2',
        { examFormat: 'official', examName: 'R5-3本試験' },
      ),
    );
    store.addRecord(
      buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-21T11:00:00.000Z',
        'r-unnamed',
      ),
    );

    const state = useExamHistoryStore.getState();
    expect(state.getRecordById('r-1')?.attemptNumber).toBe(1);
    expect(state.getRecordById('r-pre1')?.attemptNumber).toBe(1);
    expect(state.getRecordById('r-2')?.attemptNumber).toBe(2);
    expect(state.getRecordById('r-unnamed')?.attemptNumber).toBeUndefined();
  });

  it('deleteRecordで指定した1件のみを削除しlocalStorageにも反映される', () => {
    const store = useExamHistoryStore.getState();
    store.addRecord(
      buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-20T10:00:00.000Z',
        'del-1',
        { examFormat: 'official', examName: 'R5-3本試験' },
      ),
    );
    store.addRecord(
      buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-21T10:00:00.000Z',
        'del-2',
        { examFormat: 'official', examName: 'R5-3本試験' },
      ),
    );

    store.deleteRecord('del-1');

    const state = useExamHistoryStore.getState();
    expect(state.records).toHaveLength(1);
    expect(state.getRecordById('del-1')).toBeUndefined();
    expect(state.getRecordById('del-2')).toBeDefined();

    const saved = window.localStorage.getItem(EXAM_HISTORY_STORAGE_KEY);
    expect(saved).not.toContain('del-1');
    expect(saved).toContain('del-2');
  });
});

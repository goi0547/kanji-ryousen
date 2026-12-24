import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_LEVEL_1_TEMPLATE_ID,
} from '@/repositories/builtInTemplates';
import { examTemplateRepository } from '@/repositories/examTemplateRepository';
import {
  isExamFormat,
  type ExamFormat,
  type ExamStartOptions,
} from '@/types/examMetadata';
import type { ExamTemplate } from '@/types/examTemplate';
import { isGradeResult, type GradeResult } from '@/types/grading';
import type {
  CanvasHistoryState,
  DrawingTool,
  NormalizedPoint,
  Stroke,
  StrokeWidthPreset,
} from '@/types/handwriting';
import {
  clearAllStrokes,
  createInitialCanvasHistory,
  pushStroke,
  redoCanvasAction,
  undoCanvasAction,
} from '@/utils/canvasHistory';
import {
  sanitizeExamName,
  supportsExamFormatSelection,
} from '@/utils/examMetadata';
import { expandTemplateQuestions } from '@/utils/examTemplate';
import { isDrawingTool, isStrokeWidthPreset } from '@/utils/handwriting';
import { createSafeLocalStorage } from '@/utils/safeStorage';
import type { OfficialTrendCategory } from '@/utils/scoreTrend';

export const ACTIVE_EXAM_STORAGE_KEY = 'kanji-ryousen-active-session';

export const EMPTY_STROKES: readonly Stroke[] = Object.freeze([]);
export const EMPTY_CANVAS_HISTORY: CanvasHistoryState = Object.freeze({
  strokes: [],
  undoStack: [],
  redoStack: [],
});

export type ExamSessionPhase =
  | 'idle'
  | 'history'
  | 'exam'
  | 'grading'
  | 'result';

export type HistoryViewTab = 'list' | 'chart';

interface PersistedExamSession {
  phase: ExamSessionPhase;
  templateId: string;
  examFormat?: ExamFormat;
  examName?: string;
  timerEndAt?: number | null;
  timerDurationSeconds?: number | null;
  currentQuestionId: string;
  lastCompletedResultId: string | null;
  historyTab?: HistoryViewTab;
  historyTrendCategory?: OfficialTrendCategory;
  expandedHistoryRecordIds?: string[];
  strokesByQuestion: Record<string, Stroke[]>;
  gradesByQuestion: Record<string, GradeResult>;
}

interface ExamSessionState {
  phase: ExamSessionPhase;
  templateId: string;
  examFormat: ExamFormat | undefined;
  examName: string;
  timerEndAt: number | null;
  timerDurationSeconds: number | null;
  currentQuestionId: string;
  lastCompletedResultId: string | null;
  historyTab: HistoryViewTab;
  historyTrendCategory: OfficialTrendCategory;
  expandedHistoryRecordIds: string[];
  historiesByQuestion: Record<string, CanvasHistoryState>;
  gradesByQuestion: Record<string, GradeResult>;
  activeTool: DrawingTool;
  penWidth: StrokeWidthPreset;
  eraserWidth: StrokeWidthPreset;
  storageError: string | null;
  openHistory: () => void;
  closeHistory: () => void;
  setHistoryTab: (tab: HistoryViewTab) => void;
  setHistoryTrendCategory: (category: OfficialTrendCategory) => void;
  toggleHistoryRecordExpanded: (recordId: string) => void;
  removeExpandedHistoryRecordId: (recordId: string) => void;
  startExam: (templateId?: string, options?: ExamStartOptions) => void;
  startGrading: () => void;
  completeGrading: (resultId: string) => void;
  selectQuestion: (questionId: string) => void;
  addStroke: (stroke: Stroke) => void;
  undo: () => void;
  redo: () => void;
  clearStrokes: () => void;
  toggleQuestionGrade: (questionId: string, result: GradeResult) => void;
  setActiveTool: (tool: DrawingTool) => void;
  setStrokeWidth: (tool: DrawingTool, width: StrokeWidthPreset) => void;
  resetSession: (templateId?: string) => void;
  clearStorageError: () => void;
}

const QUOTA_ERROR_MESSAGE =
  'ブラウザの保存容量が上限に達したため、手書きデータの一時保存に失敗しました。';

export function resolveActiveTemplate(templateId: string): ExamTemplate {
  return (
    examTemplateRepository.getTemplateById(templateId) ??
    KANKEN_LEVEL_1_TEMPLATE
  );
}

export function getFirstQuestionId(template: ExamTemplate): string {
  return expandTemplateQuestions(template)[0]?.id ?? '';
}

function isNormalizedPoint(value: unknown): value is NormalizedPoint {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.x === 'number' &&
    typeof candidate.y === 'number' &&
    typeof candidate.pressure === 'number'
  );
}

function normalizePersistedStroke(value: unknown): Stroke | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || !Array.isArray(candidate.points)) {
    return null;
  }

  const points = candidate.points.filter(isNormalizedPoint);
  if (points.length === 0) {
    return null;
  }

  return {
    id: candidate.id,
    tool: isDrawingTool(candidate.tool) ? candidate.tool : 'pen',
    widthPreset: isStrokeWidthPreset(candidate.widthPreset)
      ? candidate.widthPreset
      : 'medium',
    points,
  };
}

export function extractPersistedStrokes(rawStrokes: unknown): Stroke[] {
  if (!Array.isArray(rawStrokes)) {
    return [];
  }

  return rawStrokes
    .map(normalizePersistedStroke)
    .filter((stroke): stroke is Stroke => stroke !== null);
}

export function isExamSessionPhase(value: unknown): value is ExamSessionPhase {
  return (
    value === 'idle' ||
    value === 'history' ||
    value === 'exam' ||
    value === 'grading' ||
    value === 'result'
  );
}

export function isHistoryViewTab(value: unknown): value is HistoryViewTab {
  return value === 'list' || value === 'chart';
}

export function isOfficialTrendCategory(
  value: unknown,
): value is OfficialTrendCategory {
  return value === 'kanken-1' || value === 'kanken-pre-1';
}

export function extractPersistedSession(
  persistedState: unknown,
): {
  phase: ExamSessionPhase;
  templateId: string;
  examFormat: ExamFormat | undefined;
  examName: string;
  timerEndAt: number | null;
  timerDurationSeconds: number | null;
  currentQuestionId: string;
  lastCompletedResultId: string | null;
  historyTab: HistoryViewTab;
  historyTrendCategory: OfficialTrendCategory;
  expandedHistoryRecordIds: string[];
  historiesByQuestion: Record<string, CanvasHistoryState>;
  gradesByQuestion: Record<string, GradeResult>;
} {
  const defaultTemplate = resolveActiveTemplate(KANKEN_LEVEL_1_TEMPLATE_ID);
  const defaultQuestionId = getFirstQuestionId(defaultTemplate);

  if (typeof persistedState !== 'object' || persistedState === null) {
    return {
      phase: 'idle',
      templateId: defaultTemplate.id,
      examFormat: undefined,
      examName: '',
      timerEndAt: null,
      timerDurationSeconds: null,
      currentQuestionId: defaultQuestionId,
      lastCompletedResultId: null,
      historyTab: 'list',
      historyTrendCategory: 'kanken-1',
      expandedHistoryRecordIds: [],
      historiesByQuestion: {},
      gradesByQuestion: {},
    };
  }

  const record = persistedState as Record<string, unknown>;
  const lastCompletedResultId =
    typeof record.lastCompletedResultId === 'string' &&
    record.lastCompletedResultId.trim().length > 0
      ? record.lastCompletedResultId
      : null;
  const rawPhase: ExamSessionPhase = isExamSessionPhase(record.phase)
    ? record.phase
    : 'idle';
  const phase: ExamSessionPhase =
    rawPhase === 'result' && !lastCompletedResultId ? 'idle' : rawPhase;
  const templateId =
    typeof record.templateId === 'string' && record.templateId.trim().length > 0
      ? record.templateId
      : KANKEN_LEVEL_1_TEMPLATE_ID;
  const template = resolveActiveTemplate(templateId);
  const validQuestionIds = new Set(
    expandTemplateQuestions(template).map((question) => question.id),
  );
  const fallbackQuestionId = getFirstQuestionId(template);

  const currentQuestionId =
    typeof record.currentQuestionId === 'string' &&
    validQuestionIds.has(record.currentQuestionId)
      ? record.currentQuestionId
      : fallbackQuestionId;

  const historiesByQuestion: Record<string, CanvasHistoryState> = {};

  if (
    typeof record.strokesByQuestion === 'object' &&
    record.strokesByQuestion !== null &&
    !Array.isArray(record.strokesByQuestion)
  ) {
    for (const [questionId, rawStrokes] of Object.entries(
      record.strokesByQuestion as Record<string, unknown>,
    )) {
      if (!validQuestionIds.has(questionId)) {
        continue;
      }
      const strokes = extractPersistedStrokes(rawStrokes);
      if (strokes.length > 0) {
        historiesByQuestion[questionId] = createInitialCanvasHistory(strokes);
      }
    }
  } else if (Array.isArray(record.strokes)) {
    // 旧バージョン（単一キャンバス）からの安全な移行
    const legacyStrokes = extractPersistedStrokes(record.strokes);
    if (legacyStrokes.length > 0 && fallbackQuestionId) {
      historiesByQuestion[fallbackQuestionId] =
        createInitialCanvasHistory(legacyStrokes);
    }
  }

  const gradesByQuestion: Record<string, GradeResult> = {};
  if (
    typeof record.gradesByQuestion === 'object' &&
    record.gradesByQuestion !== null &&
    !Array.isArray(record.gradesByQuestion)
  ) {
    for (const [questionId, rawGrade] of Object.entries(
      record.gradesByQuestion as Record<string, unknown>,
    )) {
      if (validQuestionIds.has(questionId) && isGradeResult(rawGrade)) {
        gradesByQuestion[questionId] = rawGrade;
      }
    }
  }

  const examFormat =
    supportsExamFormatSelection(template) && isExamFormat(record.examFormat)
      ? record.examFormat
      : undefined;
  const examName = sanitizeExamName(record.examName) ?? '';
  const timerEndAt =
    phase === 'exam' &&
    typeof record.timerEndAt === 'number' &&
    Number.isFinite(record.timerEndAt) &&
    record.timerEndAt > 0
      ? record.timerEndAt
      : null;
  const timerDurationSeconds =
    timerEndAt !== null
      ? typeof record.timerDurationSeconds === 'number' &&
        Number.isFinite(record.timerDurationSeconds) &&
        record.timerDurationSeconds > 0
        ? record.timerDurationSeconds
        : (template.timeLimitSeconds ?? null)
      : null;

  const expandedHistoryRecordIds =
    phase === 'history' && Array.isArray(record.expandedHistoryRecordIds)
      ? Array.from(
          new Set(
            record.expandedHistoryRecordIds.filter(
              (item): item is string =>
                typeof item === 'string' && item.trim().length > 0,
            ),
          ),
        )
      : [];

  const historyTab: HistoryViewTab =
    phase === 'history' && isHistoryViewTab(record.historyTab)
      ? record.historyTab
      : 'list';
  const historyTrendCategory: OfficialTrendCategory =
    phase === 'history' && isOfficialTrendCategory(record.historyTrendCategory)
      ? record.historyTrendCategory
      : 'kanken-1';

  return {
    phase,
    templateId: template.id,
    examFormat,
    examName,
    timerEndAt,
    timerDurationSeconds,
    currentQuestionId,
    lastCompletedResultId,
    historyTab,
    historyTrendCategory,
    expandedHistoryRecordIds,
    historiesByQuestion,
    gradesByQuestion,
  };
}

function updateQuestionHistory(
  state: ExamSessionState,
  updater: (current: CanvasHistoryState) => CanvasHistoryState,
): Partial<ExamSessionState> {
  const questionId = state.currentQuestionId;
  if (!questionId) {
    return {};
  }

  const currentHistory =
    state.historiesByQuestion[questionId] ?? createInitialCanvasHistory();
  const nextHistory = updater(currentHistory);

  if (nextHistory === currentHistory) {
    return {};
  }

  return {
    historiesByQuestion: {
      ...state.historiesByQuestion,
      [questionId]: nextHistory,
    },
  };
}

function serializeStrokesByQuestion(
  historiesByQuestion: Record<string, CanvasHistoryState>,
): Record<string, Stroke[]> {
  const result: Record<string, Stroke[]> = {};
  for (const [questionId, history] of Object.entries(historiesByQuestion)) {
    if (history.strokes.length > 0) {
      result[questionId] = history.strokes;
    }
  }
  return result;
}

const DEFAULT_FIRST_QUESTION_ID = getFirstQuestionId(KANKEN_LEVEL_1_TEMPLATE);

export const useExamSessionStore = create<ExamSessionState>()(
  persist(
    (set) => ({
      phase: 'idle',
      templateId: KANKEN_LEVEL_1_TEMPLATE_ID,
      examFormat: undefined,
      examName: '',
      timerEndAt: null,
      timerDurationSeconds: null,
      currentQuestionId: DEFAULT_FIRST_QUESTION_ID,
      lastCompletedResultId: null,
      historyTab: 'list',
      historyTrendCategory: 'kanken-1',
      expandedHistoryRecordIds: [],
      historiesByQuestion: {},
      gradesByQuestion: {},
      activeTool: 'pen',
      penWidth: 'medium',
      eraserWidth: 'medium',
      storageError: null,
      openHistory: () =>
        set({
          phase: 'history',
          historyTab: 'list',
          historyTrendCategory: 'kanken-1',
          expandedHistoryRecordIds: [],
        }),
      closeHistory: () =>
        set({
          phase: 'idle',
          historyTab: 'list',
          historyTrendCategory: 'kanken-1',
          expandedHistoryRecordIds: [],
        }),
      setHistoryTab: (tab) => set({ historyTab: tab }),
      setHistoryTrendCategory: (category) =>
        set({ historyTrendCategory: category }),
      toggleHistoryRecordExpanded: (recordId) =>
        set((state) => {
          const exists = state.expandedHistoryRecordIds.includes(recordId);
          return {
            expandedHistoryRecordIds: exists
              ? state.expandedHistoryRecordIds.filter((id) => id !== recordId)
              : [...state.expandedHistoryRecordIds, recordId],
          };
        }),
      removeExpandedHistoryRecordId: (recordId) =>
        set((state) => ({
          expandedHistoryRecordIds: state.expandedHistoryRecordIds.filter(
            (id) => id !== recordId,
          ),
          lastCompletedResultId:
            state.lastCompletedResultId === recordId
              ? null
              : state.lastCompletedResultId,
        })),
      startExam: (templateId, options) =>
        set((state) => {
          const template = resolveActiveTemplate(templateId ?? state.templateId);
          const examFormat =
            supportsExamFormatSelection(template) &&
            isExamFormat(options?.examFormat)
              ? options.examFormat
              : undefined;
          const examName = sanitizeExamName(options?.examName) ?? '';
          const shouldStartTimer =
            options?.timerEnabled === true &&
            typeof template.timeLimitSeconds === 'number' &&
            template.timeLimitSeconds > 0;
          const timerDurationSeconds = shouldStartTimer
            ? (template.timeLimitSeconds ?? null)
            : null;
          const timerEndAt =
            timerDurationSeconds !== null
              ? Date.now() + timerDurationSeconds * 1000
              : null;
          return {
            phase: 'exam',
            templateId: template.id,
            examFormat,
            examName,
            timerEndAt,
            timerDurationSeconds,
            currentQuestionId: getFirstQuestionId(template),
            lastCompletedResultId: null,
            historyTab: 'list',
            historyTrendCategory: 'kanken-1',
            expandedHistoryRecordIds: [],
            historiesByQuestion: {},
            gradesByQuestion: {},
          };
        }),
      startGrading: () =>
        set((state) => {
          const template = resolveActiveTemplate(state.templateId);
          return {
            phase: 'grading',
            timerEndAt: null,
            timerDurationSeconds: null,
            currentQuestionId: getFirstQuestionId(template),
          };
        }),
      completeGrading: (resultId) =>
        set({
          phase: 'result',
          lastCompletedResultId: resultId,
        }),
      selectQuestion: (questionId) =>
        set((state) => {
          if (state.currentQuestionId === questionId) {
            return state;
          }
          const template = resolveActiveTemplate(state.templateId);
          const exists = expandTemplateQuestions(template).some(
            (question) => question.id === questionId,
          );
          return exists ? { currentQuestionId: questionId } : state;
        }),
      addStroke: (stroke) =>
        set((state) =>
          updateQuestionHistory(state, (history) => pushStroke(history, stroke)),
        ),
      undo: () =>
        set((state) => updateQuestionHistory(state, undoCanvasAction)),
      redo: () =>
        set((state) => updateQuestionHistory(state, redoCanvasAction)),
      clearStrokes: () =>
        set((state) => updateQuestionHistory(state, clearAllStrokes)),
      toggleQuestionGrade: (questionId, result) =>
        set((state) => {
          const template = resolveActiveTemplate(state.templateId);
          const exists = expandTemplateQuestions(template).some(
            (question) => question.id === questionId,
          );
          if (!exists) {
            return state;
          }

          const current = state.gradesByQuestion[questionId];
          if (current === result) {
            const nextGrades = { ...state.gradesByQuestion };
            delete nextGrades[questionId];
            return { gradesByQuestion: nextGrades };
          }

          return {
            gradesByQuestion: {
              ...state.gradesByQuestion,
              [questionId]: result,
            },
          };
        }),
      setActiveTool: (tool) => set({ activeTool: tool }),
      setStrokeWidth: (tool, width) =>
        set(tool === 'pen' ? { penWidth: width } : { eraserWidth: width }),
      resetSession: (templateId = KANKEN_LEVEL_1_TEMPLATE_ID) => {
        const template = resolveActiveTemplate(templateId);
        set({
          phase: 'idle',
          templateId: template.id,
          examFormat: undefined,
          examName: '',
          timerEndAt: null,
          timerDurationSeconds: null,
          currentQuestionId: getFirstQuestionId(template),
          lastCompletedResultId: null,
          historyTab: 'list',
          historyTrendCategory: 'kanken-1',
          expandedHistoryRecordIds: [],
          historiesByQuestion: {},
          gradesByQuestion: {},
          activeTool: 'pen',
          penWidth: 'medium',
          eraserWidth: 'medium',
          storageError: null,
        });
      },
      clearStorageError: () => set({ storageError: null }),
    }),
    {
      name: ACTIVE_EXAM_STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() =>
        createSafeLocalStorage(() => {
          useExamSessionStore.setState({ storageError: QUOTA_ERROR_MESSAGE });
        }),
      ),
      partialize: (state): PersistedExamSession => ({
        phase: state.phase,
        templateId: state.templateId,
        ...(state.examFormat ? { examFormat: state.examFormat } : {}),
        ...(state.examName ? { examName: state.examName } : {}),
        ...(state.timerEndAt !== null
          ? {
              timerEndAt: state.timerEndAt,
              timerDurationSeconds: state.timerDurationSeconds,
            }
          : {}),
        currentQuestionId: state.currentQuestionId,
        lastCompletedResultId: state.lastCompletedResultId,
        ...(state.phase === 'history'
          ? {
              historyTab: state.historyTab,
              historyTrendCategory: state.historyTrendCategory,
            }
          : {}),
        ...(state.phase === 'history' &&
        state.expandedHistoryRecordIds.length > 0
          ? { expandedHistoryRecordIds: state.expandedHistoryRecordIds }
          : {}),
        strokesByQuestion: serializeStrokesByQuestion(state.historiesByQuestion),
        gradesByQuestion: state.gradesByQuestion,
      }),
      migrate: (persistedState) => extractPersistedSession(persistedState),
      merge: (persistedState, currentState) => {
        const restored = extractPersistedSession(persistedState);
        return {
          ...currentState,
          ...restored,
        };
      },
    },
  ),
);

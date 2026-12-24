import { isExamFormat, type ExamMetadata } from '@/types/examMetadata';
import type { ExamTemplate } from '@/types/examTemplate';
import {
  EXAM_RESULT_SCHEMA_VERSION,
  type ExamResultRecord,
} from '@/types/examResult';
import { isGradeResult, type GradeResult } from '@/types/grading';
import { sanitizeExamName } from '@/utils/examMetadata';
import { expandTemplateQuestions } from '@/utils/examTemplate';
import { calculateExamScores, type MajorSectionScore, type SubSectionScore } from '@/utils/scoring';

function createResultId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `result-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildExamResultRecord(
  template: ExamTemplate,
  gradesByQuestion: Readonly<Record<string, GradeResult>>,
  completedAt = new Date().toISOString(),
  id = createResultId(),
  metadata?: ExamMetadata,
): ExamResultRecord {
  const questions = expandTemplateQuestions(template);
  const summary = calculateExamScores(template, gradesByQuestion);
  const sanitizedExamName = sanitizeExamName(metadata?.examName);
  const examFormat = isExamFormat(metadata?.examFormat)
    ? metadata.examFormat
    : undefined;
  const attemptNumber =
    sanitizedExamName && isPositiveInteger(metadata?.attemptNumber)
      ? metadata.attemptNumber
      : undefined;

  const sanitizedGrades: Record<string, GradeResult> = {};
  let correctCount = 0;
  let incorrectCount = 0;

  for (const question of questions) {
    const grade = gradesByQuestion[question.id];
    if (grade === 'correct') {
      sanitizedGrades[question.id] = 'correct';
      correctCount += 1;
    } else if (grade === 'incorrect') {
      sanitizedGrades[question.id] = 'incorrect';
      incorrectCount += 1;
    }
  }

  const ungradedCount = Math.max(
    0,
    questions.length - correctCount - incorrectCount,
  );

  return {
    version: EXAM_RESULT_SCHEMA_VERSION,
    id,
    templateId: template.id,
    templateName: template.name,
    ...(examFormat ? { examFormat } : {}),
    ...(sanitizedExamName ? { examName: sanitizedExamName } : {}),
    ...(attemptNumber !== undefined ? { attemptNumber } : {}),
    completedAt,
    totalEarned: summary.total.earned,
    totalMax: summary.total.max,
    ...(template.passingScore !== undefined
      ? { passingScore: template.passingScore }
      : {}),
    totalQuestions: questions.length,
    correctCount,
    incorrectCount,
    ungradedCount,
    majorSections: summary.majorSections,
    gradesByQuestion: sanitizedGrades,
  };
}

export function countUngradedQuestions(
  template: ExamTemplate,
  gradesByQuestion: Readonly<Record<string, GradeResult>>,
): number {
  const questions = expandTemplateQuestions(template);
  let ungraded = 0;
  for (const question of questions) {
    if (!isGradeResult(gradesByQuestion[question.id])) {
      ungraded += 1;
    }
  }
  return ungraded;
}

export type PassStatus = 'passed' | 'failed';

export function evaluatePassStatus(
  totalEarned: number,
  passingScore: number | undefined,
): PassStatus | undefined {
  if (passingScore === undefined) {
    return undefined;
  }
  return totalEarned >= passingScore ? 'passed' : 'failed';
}

export function calculateScorePercentage(earned: number, max: number): number {
  if (max <= 0) {
    return 0;
  }
  return Math.round((earned / max) * 1000) / 10;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

export function calculateNextAttemptNumber(
  existingRecords: readonly ExamResultRecord[],
  templateId: string,
  examName: string | undefined,
): number | undefined {
  const normalizedName = sanitizeExamName(examName);
  if (!normalizedName) {
    return undefined;
  }

  let maxAttempt = 0;
  let matchCount = 0;
  for (const existing of existingRecords) {
    if (
      existing.templateId === templateId &&
      sanitizeExamName(existing.examName) === normalizedName
    ) {
      matchCount += 1;
      if (
        isPositiveInteger(existing.attemptNumber) &&
        existing.attemptNumber > maxAttempt
      ) {
        maxAttempt = existing.attemptNumber;
      }
    }
  }

  return Math.max(maxAttempt, matchCount) + 1;
}

export function resolveAttemptNumbers(
  records: readonly ExamResultRecord[],
): Readonly<Record<string, number>> {
  const resolved: Record<string, number> = {};
  const chronological = [...records].sort((a, b) =>
    a.completedAt.localeCompare(b.completedAt),
  );
  const countsByKey = new Map<string, number>();

  for (const record of chronological) {
    const normalizedName = sanitizeExamName(record.examName);
    if (!normalizedName) {
      continue;
    }
    const key = `${record.templateId}::${normalizedName}`;
    const nextSequential = (countsByKey.get(key) ?? 0) + 1;
    const attempt = isPositiveInteger(record.attemptNumber)
      ? record.attemptNumber
      : nextSequential;
    resolved[record.id] = attempt;
    countsByKey.set(key, Math.max(nextSequential, attempt));
  }

  return resolved;
}

function parseSubSectionScore(value: unknown): SubSectionScore | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.subSectionId !== 'string' ||
    !isNonNegativeNumber(value.earned) ||
    !isNonNegativeNumber(value.max)
  ) {
    return null;
  }
  if (value.label !== undefined && typeof value.label !== 'string') {
    return null;
  }

  return {
    subSectionId: value.subSectionId,
    ...(value.label !== undefined ? { label: value.label } : {}),
    earned: value.earned,
    max: value.max,
  };
}

function parseMajorSectionScore(value: unknown): MajorSectionScore | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.majorSectionId !== 'string' ||
    typeof value.label !== 'string' ||
    !isNonNegativeNumber(value.earned) ||
    !isNonNegativeNumber(value.max) ||
    !Array.isArray(value.subSections)
  ) {
    return null;
  }

  const subSections: SubSectionScore[] = [];
  for (const rawSub of value.subSections) {
    const parsedSub = parseSubSectionScore(rawSub);
    if (!parsedSub) {
      return null;
    }
    subSections.push(parsedSub);
  }

  return {
    majorSectionId: value.majorSectionId,
    label: value.label,
    earned: value.earned,
    max: value.max,
    subSections,
  };
}

export function normalizeExamResultRecord(
  value: unknown,
): ExamResultRecord | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    value.version !== EXAM_RESULT_SCHEMA_VERSION ||
    typeof value.id !== 'string' ||
    value.id.trim().length === 0 ||
    typeof value.templateId !== 'string' ||
    typeof value.templateName !== 'string' ||
    (value.examFormat !== undefined && !isExamFormat(value.examFormat)) ||
    (value.examName !== undefined && typeof value.examName !== 'string') ||
    (value.attemptNumber !== undefined &&
      !isPositiveInteger(value.attemptNumber)) ||
    typeof value.completedAt !== 'string' ||
    !isNonNegativeNumber(value.totalEarned) ||
    !isNonNegativeNumber(value.totalMax) ||
    (value.passingScore !== undefined &&
      !isNonNegativeNumber(value.passingScore)) ||
    !isNonNegativeNumber(value.totalQuestions) ||
    !isNonNegativeNumber(value.correctCount) ||
    !isNonNegativeNumber(value.incorrectCount) ||
    !isNonNegativeNumber(value.ungradedCount) ||
    !Array.isArray(value.majorSections) ||
    !isRecord(value.gradesByQuestion)
  ) {
    return null;
  }

  const majorSections: MajorSectionScore[] = [];
  for (const rawMajor of value.majorSections) {
    const parsedMajor = parseMajorSectionScore(rawMajor);
    if (!parsedMajor) {
      return null;
    }
    majorSections.push(parsedMajor);
  }

  const gradesByQuestion: Record<string, GradeResult> = {};
  for (const [questionId, rawGrade] of Object.entries(value.gradesByQuestion)) {
    if (isGradeResult(rawGrade)) {
      gradesByQuestion[questionId] = rawGrade;
    }
  }

  const sanitizedExamName = sanitizeExamName(value.examName);
  const attemptNumber =
    sanitizedExamName && isPositiveInteger(value.attemptNumber)
      ? value.attemptNumber
      : undefined;

  return {
    version: EXAM_RESULT_SCHEMA_VERSION,
    id: value.id,
    templateId: value.templateId,
    templateName: value.templateName,
    ...(isExamFormat(value.examFormat) ? { examFormat: value.examFormat } : {}),
    ...(sanitizedExamName ? { examName: sanitizedExamName } : {}),
    ...(attemptNumber !== undefined ? { attemptNumber } : {}),
    completedAt: value.completedAt,
    totalEarned: value.totalEarned,
    totalMax: value.totalMax,
    ...(typeof value.passingScore === 'number'
      ? { passingScore: value.passingScore }
      : {}),
    totalQuestions: value.totalQuestions,
    correctCount: value.correctCount,
    incorrectCount: value.incorrectCount,
    ungradedCount: value.ungradedCount,
    majorSections,
    gradesByQuestion,
  };
}

export function formatCompletedAt(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}/${month}/${day} ${hours}:${minutes}`;
}

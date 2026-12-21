import type {
  ExamQuestion,
  ExamTemplate,
  ExamTemplateSummary,
  QuestionNumberingStyle,
} from '@/types/examTemplate';

export const KATAKANA_LABELS = [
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
  'サ',
  'シ',
  'ス',
  'セ',
  'ソ',
  'タ',
  'チ',
  'ツ',
  'テ',
  'ト',
  'ナ',
  'ニ',
  'ヌ',
  'ネ',
  'ノ',
  'ハ',
  'ヒ',
  'フ',
  'ヘ',
  'ホ',
  'マ',
  'ミ',
  'ム',
  'メ',
  'モ',
  'ヤ',
  'ユ',
  'ヨ',
  'ラ',
  'リ',
  'ル',
  'レ',
  'ロ',
  'ワ',
  'ヲ',
  'ン',
] as const;

export function formatQuestionNumber(
  questionIndex: number,
  numberingStyle: QuestionNumberingStyle,
): string {
  const safeIndex = Math.max(0, Math.floor(questionIndex));

  if (numberingStyle === 'number') {
    return String(safeIndex + 1);
  }

  const baseChar = KATAKANA_LABELS[safeIndex % KATAKANA_LABELS.length] ?? 'ア';
  const cycle = Math.floor(safeIndex / KATAKANA_LABELS.length);

  return cycle === 0 ? baseChar : `${baseChar}${cycle + 1}`;
}

export function createQuestionId(
  subSectionId: string,
  questionIndex: number,
): string {
  return `${subSectionId}-q${questionIndex + 1}`;
}

export function formatQuestionDisplayLabel(
  majorSectionLabel: string,
  subSectionLabel: string | undefined,
  questionNumberLabel: string,
): string {
  return subSectionLabel
    ? `${majorSectionLabel} ${subSectionLabel} ${questionNumberLabel}`
    : `${majorSectionLabel} ${questionNumberLabel}`;
}

export function expandTemplateQuestions(template: ExamTemplate): ExamQuestion[] {
  const questions: ExamQuestion[] = [];

  for (const majorSection of template.majorSections) {
    for (const subSection of majorSection.subSections) {
      for (let i = 0; i < subSection.questionCount; i += 1) {
        const questionNumberLabel = formatQuestionNumber(
          i,
          subSection.numberingStyle,
        );
        questions.push({
          id: createQuestionId(subSection.id, i),
          globalIndex: questions.length,
          majorSectionId: majorSection.id,
          majorSectionLabel: majorSection.label,
          subSectionId: subSection.id,
          subSectionLabel: subSection.label,
          questionIndex: i,
          questionNumberLabel,
          displayLabel: formatQuestionDisplayLabel(
            majorSection.label,
            subSection.label,
            questionNumberLabel,
          ),
          points: subSection.pointsPerQuestion,
        });
      }
    }
  }

  return questions;
}

export function getTemplateSummary(template: ExamTemplate): ExamTemplateSummary {
  let totalQuestions = 0;
  let totalPoints = 0;

  for (const majorSection of template.majorSections) {
    for (const subSection of majorSection.subSections) {
      totalQuestions += subSection.questionCount;
      totalPoints += subSection.questionCount * subSection.pointsPerQuestion;
    }
  }

  return {
    majorSectionCount: template.majorSections.length,
    totalQuestions,
    totalPoints,
    ...(template.passingScore !== undefined
      ? { passingScore: template.passingScore }
      : {}),
    ...(template.timeLimitSeconds !== undefined
      ? { timeLimitSeconds: template.timeLimitSeconds }
      : {}),
  };
}

export function findQuestionById(
  template: ExamTemplate,
  questionId: string,
): ExamQuestion | undefined {
  return expandTemplateQuestions(template).find(
    (question) => question.id === questionId,
  );
}

export interface AdjacentQuestions {
  previous?: ExamQuestion;
  next?: ExamQuestion;
}

export function getAdjacentQuestions(
  questions: readonly ExamQuestion[],
  currentQuestionId: string,
): AdjacentQuestions {
  const index = questions.findIndex(
    (question) => question.id === currentQuestionId,
  );
  if (index < 0) {
    return {};
  }

  return {
    previous: index > 0 ? questions[index - 1] : undefined,
    next: index < questions.length - 1 ? questions[index + 1] : undefined,
  };
}

import {
  EXAM_TEMPLATE_SCHEMA_VERSION,
  type ExamTemplate,
  type MajorSection,
  type QuestionNumberingStyle,
  type SubSection,
} from '@/types/examTemplate';

export type TemplateValidationResult =
  | { ok: true; template: ExamTemplate }
  | { ok: false; errors: string[] };

const MAX_QUESTIONS_PER_SUBSECTION = 200;
const MAX_POINTS_PER_QUESTION = 100;
const MAX_TIME_LIMIT_SECONDS = 86400;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

export function isQuestionNumberingStyle(
  value: unknown,
): value is QuestionNumberingStyle {
  return value === 'number' || value === 'katakana';
}

export function validateExamTemplate(input: unknown): TemplateValidationResult {
  if (!isRecord(input)) {
    return {
      ok: false,
      errors: ['テンプレートの形式が不正です。'],
    };
  }

  const errors: string[] = [];

  if (input.version !== EXAM_TEMPLATE_SCHEMA_VERSION) {
    errors.push(
      `テンプレートのバージョンが未対応です（対応バージョン: ${EXAM_TEMPLATE_SCHEMA_VERSION}）。`,
    );
  }

  if (!isNonEmptyString(input.id)) {
    errors.push('テンプレートIDは必須です。');
  }

  if (!isNonEmptyString(input.name)) {
    errors.push('テンプレート名は必須です。');
  }

  if (typeof input.isBuiltIn !== 'boolean') {
    errors.push('組み込みテンプレートフラグが不正です。');
  }

  if (!Array.isArray(input.majorSections) || input.majorSections.length === 0) {
    errors.push('大問は1つ以上設定してください。');
  }

  const validatedMajorSections: MajorSection[] = [];
  const seenMajorIds = new Set<string>();
  const seenSubIds = new Set<string>();

  if (Array.isArray(input.majorSections)) {
    input.majorSections.forEach((rawMajor, majorIdx) => {
      const majorPrefix = `大問${majorIdx + 1}`;
      if (!isRecord(rawMajor)) {
        errors.push(`${majorPrefix}の形式が不正です。`);
        return;
      }

      if (!isNonEmptyString(rawMajor.id)) {
        errors.push(`${majorPrefix}のIDは必須です。`);
      } else if (seenMajorIds.has(rawMajor.id)) {
        errors.push(`${majorPrefix}のID「${rawMajor.id}」が重複しています。`);
      } else {
        seenMajorIds.add(rawMajor.id);
      }

      if (!isNonEmptyString(rawMajor.label)) {
        errors.push(`${majorPrefix}のラベルは必須です。`);
      }

      if (
        !Array.isArray(rawMajor.subSections) ||
        rawMajor.subSections.length === 0
      ) {
        errors.push(`${majorPrefix}には小問・設問グループを1つ以上設定してください。`);
        return;
      }

      const validatedSubSections: SubSection[] = [];

      rawMajor.subSections.forEach((rawSub, subIdx) => {
        const subPrefix = `${majorPrefix}のグループ${subIdx + 1}`;
        if (!isRecord(rawSub)) {
          errors.push(`${subPrefix}の形式が不正です。`);
          return;
        }

        if (!isNonEmptyString(rawSub.id)) {
          errors.push(`${subPrefix}のIDは必須です。`);
        } else if (seenSubIds.has(rawSub.id)) {
          errors.push(`${subPrefix}のID「${rawSub.id}」が重複しています。`);
        } else {
          seenSubIds.add(rawSub.id);
        }

        if (rawSub.label !== undefined && !isNonEmptyString(rawSub.label)) {
          errors.push(`${subPrefix}の小問ラベルが空です。`);
        }

        if (
          !isPositiveInteger(rawSub.questionCount) ||
          rawSub.questionCount > MAX_QUESTIONS_PER_SUBSECTION
        ) {
          errors.push(
            `${subPrefix}の設問数は1〜${MAX_QUESTIONS_PER_SUBSECTION}の整数で指定してください。`,
          );
        }

        if (
          !isPositiveInteger(rawSub.pointsPerQuestion) ||
          rawSub.pointsPerQuestion > MAX_POINTS_PER_QUESTION
        ) {
          errors.push(
            `${subPrefix}の配点は1〜${MAX_POINTS_PER_QUESTION}の整数で指定してください。`,
          );
        }

        if (!isQuestionNumberingStyle(rawSub.numberingStyle)) {
          errors.push(`${subPrefix}の設問番号形式が不正です。`);
        }

        if (
          isNonEmptyString(rawSub.id) &&
          isPositiveInteger(rawSub.questionCount) &&
          rawSub.questionCount <= MAX_QUESTIONS_PER_SUBSECTION &&
          isPositiveInteger(rawSub.pointsPerQuestion) &&
          rawSub.pointsPerQuestion <= MAX_POINTS_PER_QUESTION &&
          isQuestionNumberingStyle(rawSub.numberingStyle)
        ) {
          validatedSubSections.push({
            id: rawSub.id.trim(),
            ...(isNonEmptyString(rawSub.label)
              ? { label: rawSub.label.trim() }
              : {}),
            questionCount: rawSub.questionCount,
            pointsPerQuestion: rawSub.pointsPerQuestion,
            numberingStyle: rawSub.numberingStyle,
          });
        }
      });

      if (isNonEmptyString(rawMajor.id) && isNonEmptyString(rawMajor.label)) {
        validatedMajorSections.push({
          id: rawMajor.id.trim(),
          label: rawMajor.label.trim(),
          subSections: validatedSubSections,
        });
      }
    });
  }

  if (input.passingScore !== undefined) {
    const totalPoints = validatedMajorSections.reduce(
      (sum, major) =>
        sum +
        major.subSections.reduce(
          (subSum, sub) => subSum + sub.questionCount * sub.pointsPerQuestion,
          0,
        ),
      0,
    );

    if (!isPositiveInteger(input.passingScore)) {
      errors.push('合格点は1以上の整数で指定してください。');
    } else if (totalPoints > 0 && input.passingScore > totalPoints) {
      errors.push(`合格点は満点（${totalPoints}点）以下で指定してください。`);
    }
  }

  if (input.timeLimitSeconds !== undefined) {
    if (
      !isPositiveInteger(input.timeLimitSeconds) ||
      input.timeLimitSeconds > MAX_TIME_LIMIT_SECONDS
    ) {
      errors.push(
        `試験時間は1〜${MAX_TIME_LIMIT_SECONDS}秒の整数で指定してください。`,
      );
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    template: {
      version: EXAM_TEMPLATE_SCHEMA_VERSION,
      id: (input.id as string).trim(),
      name: (input.name as string).trim(),
      isBuiltIn: input.isBuiltIn as boolean,
      ...(typeof input.passingScore === 'number'
        ? { passingScore: input.passingScore }
        : {}),
      ...(typeof input.timeLimitSeconds === 'number'
        ? { timeLimitSeconds: input.timeLimitSeconds }
        : {}),
      majorSections: validatedMajorSections,
      ...(isNonEmptyString(input.createdAt)
        ? { createdAt: input.createdAt }
        : {}),
      ...(isNonEmptyString(input.updatedAt)
        ? { updatedAt: input.updatedAt }
        : {}),
    },
  };
}

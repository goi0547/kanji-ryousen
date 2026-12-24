import { useMemo } from 'react';
import { resolveActiveTemplate } from '@/stores/examSessionStore';
import type { ExamResultRecord } from '@/types/examResult';
import type { ExamQuestion, ExamTemplate } from '@/types/examTemplate';
import type { GradeResult } from '@/types/grading';
import { cn } from '@/utils/cn';
import { expandTemplateQuestions } from '@/utils/examTemplate';
import { formatScoreFraction } from '@/utils/scoring';

interface SectionBreakdownListProps {
  record: ExamResultRecord;
  template?: ExamTemplate;
  compact?: boolean;
}

function QuestionGradeChips({
  questions,
  gradesByQuestion,
}: {
  questions: readonly ExamQuestion[];
  gradesByQuestion: Readonly<Record<string, GradeResult>>;
}) {
  if (questions.length === 0) {
    return null;
  }

  return (
    <div
      className="mt-2 flex flex-wrap gap-1"
      aria-label="設問ごとの正誤一覧"
    >
      {questions.map((question) => {
        const grade = gradesByQuestion[question.id];
        const symbol =
          grade === 'correct' ? '○' : grade === 'incorrect' ? '×' : '-';
        const statusLabel =
          grade === 'correct'
            ? '正解'
            : grade === 'incorrect'
              ? '不正解'
              : '未採点';

        return (
          <span
            key={question.id}
            data-question-id={question.id}
            data-question-grade={grade ?? 'ungraded'}
            title={`${question.displayLabel}：${statusLabel}`}
            className={cn(
              'inline-flex min-w-9 items-center justify-center gap-0.5 border px-1.5 py-0.5 text-[11px] leading-none tabular-nums',
              grade === 'correct'
                ? 'border-red-300 bg-red-50 text-red-700'
                : grade === 'incorrect'
                  ? 'border-blue-300 bg-blue-50 text-blue-700'
                  : 'border-border bg-neutral-50 text-muted-foreground',
            )}
          >
            <span>{question.questionNumberLabel}</span>
            <span className="font-bold" aria-label={statusLabel}>
              {symbol}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export function SectionBreakdownList({
  record,
  template,
  compact = false,
}: SectionBreakdownListProps) {
  const resolvedTemplate = template ?? resolveActiveTemplate(record.templateId);
  const questionsBySubSection = useMemo(() => {
    const map = new Map<string, ExamQuestion[]>();
    if (resolvedTemplate.id !== record.templateId) {
      return map;
    }
    for (const question of expandTemplateQuestions(resolvedTemplate)) {
      const list = map.get(question.subSectionId);
      if (list) {
        list.push(question);
      } else {
        map.set(question.subSectionId, [question]);
      }
    }
    return map;
  }, [resolvedTemplate, record.templateId]);

  return (
    <ul className="divide-y divide-border">
      {record.majorSections.map((major) => {
        const majorRatio =
          major.max > 0 ? Math.min(100, (major.earned / major.max) * 100) : 0;
        const hasSubLabels = major.subSections.some(
          (sub) => sub.label !== undefined,
        );

        return (
          <li
            key={major.majorSectionId}
            data-result-section={major.majorSectionId}
            className={compact ? 'py-2.5' : 'py-3'}
          >
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="font-bold text-foreground">{major.label}</span>
              <span className="font-bold tabular-nums text-foreground">
                {formatScoreFraction(major)}
                <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                  点
                </span>
              </span>
            </div>

            <div
              className="mt-1.5 h-1.5 w-full bg-neutral-200"
              aria-hidden="true"
            >
              <div
                className="h-full bg-foreground/80"
                style={{ width: `${majorRatio}%` }}
              />
            </div>

            {hasSubLabels ? (
              <div className="mt-2.5 space-y-2.5 pl-2">
                {major.subSections.map((sub) => {
                  const subQuestions =
                    questionsBySubSection.get(sub.subSectionId) ?? [];

                  return (
                    <div key={sub.subSectionId}>
                      <div
                        data-result-subsection={sub.subSectionId}
                        className="inline-flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground"
                      >
                        {sub.label && (
                          <span className="border border-foreground/60 px-1 py-0.5 text-[11px] leading-none text-foreground">
                            {sub.label}
                          </span>
                        )}
                        <span className="font-medium text-foreground">
                          {formatScoreFraction(sub)}
                        </span>
                      </div>
                      <QuestionGradeChips
                        questions={subQuestions}
                        gradesByQuestion={record.gradesByQuestion}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <QuestionGradeChips
                questions={major.subSections.flatMap(
                  (sub) => questionsBySubSection.get(sub.subSectionId) ?? [],
                )}
                gradesByQuestion={record.gradesByQuestion}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

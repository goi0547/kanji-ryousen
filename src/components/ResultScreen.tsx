import { useMemo } from 'react';
import { ResultSheetPanel } from '@/components/ResultSheetPanel';
import { resolveActiveTemplate } from '@/stores/examSessionStore';
import type { ExamResultRecord } from '@/types/examResult';
import type { ExamQuestion, ExamTemplate } from '@/types/examTemplate';
import type { GradeResult } from '@/types/grading';
import type { Stroke } from '@/types/handwriting';
import { cn } from '@/utils/cn';
import {
  calculateScorePercentage,
  evaluatePassStatus,
  formatCompletedAt,
} from '@/utils/examResult';
import { expandTemplateQuestions } from '@/utils/examTemplate';
import { formatScoreFraction } from '@/utils/scoring';

interface ResultScreenProps {
  record: ExamResultRecord;
  template?: ExamTemplate;
  strokesByQuestion?: Readonly<Record<string, readonly Stroke[]>>;
  storageError?: string | null;
  onReturnTop: () => void;
}

const EMPTY_STROKES_MAP: Readonly<Record<string, readonly Stroke[]>> =
  Object.freeze({});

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

export function ResultScreen({
  record,
  template,
  strokesByQuestion = EMPTY_STROKES_MAP,
  storageError,
  onReturnTop,
}: ResultScreenProps) {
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
  const percentage = calculateScorePercentage(
    record.totalEarned,
    record.totalMax,
  );
  const passStatus = evaluatePassStatus(
    record.totalEarned,
    record.passingScore,
  );
  const pointsShort =
    record.passingScore !== undefined
      ? Math.max(0, record.passingScore - record.totalEarned)
      : 0;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
      <section
        aria-label="合計得点"
        className="border border-foreground/20 bg-background p-6 text-center shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <span className="border border-border px-2 py-0.5 text-foreground">
            {record.templateName}
          </span>
          {record.examName && (
            <span
              data-result-exam-name
              className="font-bold tracking-wider text-foreground"
            >
              {record.examName}
            </span>
          )}
          <span>採点結果</span>
          <span className="tabular-nums">
            {formatCompletedAt(record.completedAt)}
          </span>
        </div>

        <p className="mt-4 text-4xl font-bold tracking-wider tabular-nums text-foreground md:text-5xl">
          <span>{record.totalEarned}</span>
          <span className="mx-1.5 text-2xl font-normal text-muted-foreground md:text-3xl">
            /
          </span>
          <span className="text-2xl font-normal text-muted-foreground md:text-3xl">
            {record.totalMax}
          </span>
          <span className="ml-1 text-base font-normal text-muted-foreground">
            点
          </span>
        </p>

        <p className="mt-2 text-sm tabular-nums text-muted-foreground">
          得点率 {percentage.toFixed(1)}%
        </p>

        {passStatus !== undefined && record.passingScore !== undefined && (
          <div
            data-pass-status={passStatus}
            className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs tabular-nums"
          >
            <span
              className={cn(
                'border-2 px-3 py-0.5 text-sm font-bold tracking-widest',
                passStatus === 'passed'
                  ? 'border-red-600 bg-red-50 text-red-700'
                  : 'border-blue-700 bg-blue-50 text-blue-800',
              )}
            >
              {passStatus === 'passed' ? '合格' : '不合格'}
            </span>
            <span className="text-muted-foreground">
              合格点 {record.passingScore}点
              {passStatus === 'failed' ? `（あと${pointsShort}点）` : ''}
            </span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-border pt-3 text-xs tabular-nums text-muted-foreground">
          <span>
            正解 <strong className="text-red-700">{record.correctCount}</strong>
            問
          </span>
          <span>
            不正解{' '}
            <strong className="text-blue-700">{record.incorrectCount}</strong>問
          </span>
          {record.ungradedCount > 0 && (
            <span>
              未採点{' '}
              <strong className="text-foreground">{record.ungradedCount}</strong>
              問
            </span>
          )}
          <span>全 {record.totalQuestions}問</span>
        </div>
      </section>

      <section
        aria-label="大問ごとの得点"
        className="border border-border bg-background p-5 shadow-xs"
      >
        <h2 className="border-b border-border pb-2 text-sm font-bold tracking-wider text-foreground">
          大問ごとの得点
        </h2>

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
                className="py-3"
              >
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="font-bold text-foreground">
                    {major.label}
                  </span>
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
      </section>

      <ResultSheetPanel
        template={resolvedTemplate}
        record={record}
        strokesByQuestion={strokesByQuestion}
      />

      {storageError && (
        <p role="alert" className="text-center text-xs text-destructive">
          {storageError}
        </p>
      )}

      <div className="flex flex-col items-center gap-2 pt-1">
        <p className="text-center text-xs text-muted-foreground">
          トップへ戻ると今回の手書きデータは破棄されます（採点結果は履歴として保存されます）。
        </p>
        <button
          type="button"
          onClick={onReturnTop}
          className="min-w-52 cursor-pointer rounded-none border border-foreground bg-foreground px-8 py-3 text-sm font-medium tracking-widest text-background transition-colors touch-manipulation hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          トップへ戻る
        </button>
      </div>
    </div>
  );
}

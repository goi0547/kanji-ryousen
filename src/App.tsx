import { Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ExamScreen } from '@/components/ExamScreen';
import { ExamSetupDialog } from '@/components/ExamSetupDialog';
import { HistoryScreen } from '@/components/HistoryScreen';
import { ResultScreen } from '@/components/ResultScreen';
import { TimeUpDialog } from '@/components/TimeUpDialog';
import { TopScreen } from '@/components/TopScreen';
import { useExamTimer } from '@/hooks/useExamTimer';
import { useExamHistoryStore } from '@/stores/examHistoryStore';
import {
  resolveActiveTemplate,
  useExamSessionStore,
} from '@/stores/examSessionStore';
import type { Stroke } from '@/types/handwriting';
import { cn } from '@/utils/cn';
import {
  buildExamResultRecord,
  countUngradedQuestions,
} from '@/utils/examResult';
import {
  formatRemainingTime,
  isTimerWarning,
} from '@/utils/examTimer';

type ActiveDialog =
  | 'setup-exam'
  | 'finish-exam'
  | 'finalize-grading'
  | 'return-top'
  | null;

export default function App() {
  const phase = useExamSessionStore((state) => state.phase);
  const templateId = useExamSessionStore((state) => state.templateId);
  const examFormat = useExamSessionStore((state) => state.examFormat);
  const examName = useExamSessionStore((state) => state.examName);
  const timerEndAt = useExamSessionStore((state) => state.timerEndAt);
  const timerDurationSeconds = useExamSessionStore(
    (state) => state.timerDurationSeconds,
  );
  const historiesByQuestion = useExamSessionStore(
    (state) => state.historiesByQuestion,
  );
  const gradesByQuestion = useExamSessionStore(
    (state) => state.gradesByQuestion,
  );
  const lastCompletedResultId = useExamSessionStore(
    (state) => state.lastCompletedResultId,
  );
  const historyTab = useExamSessionStore((state) => state.historyTab);
  const historyTrendCategory = useExamSessionStore(
    (state) => state.historyTrendCategory,
  );
  const expandedHistoryRecordIds = useExamSessionStore(
    (state) => state.expandedHistoryRecordIds,
  );
  const openHistory = useExamSessionStore((state) => state.openHistory);
  const closeHistory = useExamSessionStore((state) => state.closeHistory);
  const setHistoryTab = useExamSessionStore((state) => state.setHistoryTab);
  const setHistoryTrendCategory = useExamSessionStore(
    (state) => state.setHistoryTrendCategory,
  );
  const toggleHistoryRecordExpanded = useExamSessionStore(
    (state) => state.toggleHistoryRecordExpanded,
  );
  const removeExpandedHistoryRecordId = useExamSessionStore(
    (state) => state.removeExpandedHistoryRecordId,
  );
  const startExam = useExamSessionStore((state) => state.startExam);
  const startGrading = useExamSessionStore((state) => state.startGrading);
  const completeGrading = useExamSessionStore((state) => state.completeGrading);
  const resetSession = useExamSessionStore((state) => state.resetSession);

  const historyRecords = useExamHistoryStore((state) => state.records);
  const addHistoryRecord = useExamHistoryStore((state) => state.addRecord);
  const deleteHistoryRecord = useExamHistoryStore((state) => state.deleteRecord);
  const historyStorageError = useExamHistoryStore(
    (state) => state.storageError,
  );
  const latestResultRecord = useExamHistoryStore((state) =>
    lastCompletedResultId
      ? state.records.find((record) => record.id === lastCompletedResultId)
      : undefined,
  );

  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const { remainingSeconds, isTimeUp } = useExamTimer(
    timerEndAt,
    timerDurationSeconds,
    phase === 'exam',
  );

  const isCompactLayout = phase === 'exam' || phase === 'grading';
  const showResultScreen = phase === 'result' && latestResultRecord !== undefined;
  const showHistoryScreen = phase === 'history';

  const strokesByQuestionForSheet = useMemo(() => {
    if (!showResultScreen) {
      return undefined;
    }
    const map: Record<string, readonly Stroke[]> = {};
    for (const [questionId, history] of Object.entries(historiesByQuestion)) {
      if (history.strokes.length > 0) {
        map[questionId] = history.strokes;
      }
    }
    return map;
  }, [showResultScreen, historiesByQuestion]);

  const finalizeNotice = useMemo(() => {
    if (activeDialog !== 'finalize-grading') {
      return undefined;
    }
    const template = resolveActiveTemplate(templateId);
    const ungradedCount = countUngradedQuestions(template, gradesByQuestion);
    if (ungradedCount > 0) {
      return `未採点の問題が${ungradedCount}問あります（未採点は0点として集計されます）。確定するとこの試験の採点内容をあとから変更できません。`;
    }
    return '確定するとこの試験の採点内容をあとから変更できません。';
  }, [activeDialog, templateId, gradesByQuestion]);

  const handleConfirmFinalizeGrading = () => {
    const template = resolveActiveTemplate(templateId);
    const record = buildExamResultRecord(
      template,
      gradesByQuestion,
      undefined,
      undefined,
      {
        examFormat,
        examName,
      },
    );
    addHistoryRecord(record);
    completeGrading(record.id);
    setActiveDialog(null);
  };

  const isWarning =
    remainingSeconds !== null &&
    isTimerWarning(remainingSeconds, timerDurationSeconds);

  return (
    <div
      className={cn(
        'flex flex-col bg-background text-foreground',
        isCompactLayout
          ? 'h-dvh overflow-hidden select-none no-touch-select'
          : 'min-h-screen',
      )}
    >
      <header
        className={cn(
          'shrink-0 border-b border-border flex items-center justify-between gap-4',
          isCompactLayout ? 'px-4 py-1.5' : 'px-6 py-4',
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <h1
            className={cn(
              'shrink-0 font-bold tracking-tight',
              isCompactLayout ? 'text-base' : 'text-2xl',
            )}
          >
            漢字撩戦
          </h1>
          {isCompactLayout && examName && (
            <span
              data-exam-name="header"
              title={examName}
              className="truncate border-l border-border pl-2.5 text-xs font-medium tracking-wider text-muted-foreground"
            >
              {examName}
            </span>
          )}
        </div>

        {phase === 'exam' && (
          <div className="flex shrink-0 items-center gap-2.5">
            {remainingSeconds !== null && (
              <div
                role="timer"
                aria-label="残り時間"
                data-timer-warning={isWarning ? 'true' : 'false'}
                className={cn(
                  'inline-flex items-center gap-1 border px-2 py-1 text-xs font-bold tabular-nums tracking-wider',
                  isWarning
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-border bg-neutral-50 text-foreground',
                )}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{formatRemainingTime(remainingSeconds)}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setActiveDialog('finish-exam')}
              className="cursor-pointer rounded-none border-2 border-red-600 bg-background px-3 py-1 text-xs font-bold tracking-wider text-red-700 transition-colors touch-manipulation hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            >
              採点する
            </button>
          </div>
        )}

        {phase === 'grading' && (
          <button
            type="button"
            onClick={() => setActiveDialog('finalize-grading')}
            className="cursor-pointer rounded-none border-2 border-red-600 bg-background px-3 py-1 text-xs font-bold tracking-wider text-red-700 transition-colors touch-manipulation hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
          >
            採点を確定
          </button>
        )}
      </header>

      <main
        className={cn(
          'flex-1 min-h-0 flex',
          isCompactLayout
            ? 'flex-col'
            : showResultScreen || showHistoryScreen
              ? 'flex-col bg-neutral-100'
              : 'items-center justify-center p-6',
        )}
      >
        {showResultScreen ? (
          <ResultScreen
            record={latestResultRecord}
            strokesByQuestion={strokesByQuestionForSheet}
            storageError={historyStorageError}
            onReturnTop={() => setActiveDialog('return-top')}
          />
        ) : phase === 'exam' || phase === 'grading' ? (
          <ExamScreen mode={phase === 'grading' ? 'grading' : 'solving'} />
        ) : showHistoryScreen ? (
          <HistoryScreen
            records={historyRecords}
            activeTab={historyTab}
            onChangeTab={setHistoryTab}
            trendCategory={historyTrendCategory}
            onChangeTrendCategory={setHistoryTrendCategory}
            expandedRecordIds={expandedHistoryRecordIds}
            onToggleExpand={toggleHistoryRecordExpanded}
            onDeleteRecord={(recordId) => {
              deleteHistoryRecord(recordId);
              removeExpandedHistoryRecordId(recordId);
            }}
            onReturnTop={closeHistory}
          />
        ) : (
          <TopScreen
            onStartExam={() => setActiveDialog('setup-exam')}
            onViewHistory={openHistory}
          />
        )}
      </main>

      <footer
        className={cn(
          'shrink-0 border-t border-border text-center text-muted-foreground',
          isCompactLayout
            ? 'px-3 py-1 text-[10px] leading-tight'
            : 'px-6 py-4 text-xs',
        )}
      >
        本ツールは個人開発による非公式の学習補助ツールです。日本漢字能力検定協会とは一切関係ありません。
      </footer>

      <ExamSetupDialog
        open={activeDialog === 'setup-exam'}
        defaultTemplateId={templateId}
        onStart={({
          templateId: selectedTemplateId,
          examFormat: selectedFormat,
          examName: selectedExamName,
          timerEnabled,
        }) => {
          setActiveDialog(null);
          startExam(selectedTemplateId, {
            examFormat: selectedFormat,
            examName: selectedExamName,
            timerEnabled,
          });
        }}
        onCancel={() => setActiveDialog(null)}
      />

      <ConfirmDialog
        open={!isTimeUp && activeDialog === 'finish-exam'}
        message="試験を終了して、自己採点へ移りますか？"
        onConfirm={() => {
          setActiveDialog(null);
          startGrading();
        }}
        onCancel={() => setActiveDialog(null)}
      />

      <TimeUpDialog
        open={isTimeUp}
        onProceedToGrading={() => {
          setActiveDialog(null);
          startGrading();
        }}
      />

      <ConfirmDialog
        open={activeDialog === 'finalize-grading'}
        message="採点を確定して結果を表示しますか？"
        description={finalizeNotice}
        onConfirm={handleConfirmFinalizeGrading}
        onCancel={() => setActiveDialog(null)}
      />

      <ConfirmDialog
        open={activeDialog === 'return-top'}
        message="トップ画面へ戻りますか？"
        description="トップへ戻ると今回の手書きデータは破棄されます（結果シートPNGの保存・印刷が必要な場合は戻る前に行ってください）。採点結果のスコアと正誤は履歴として保存されます。"
        onConfirm={() => {
          setActiveDialog(null);
          resetSession();
        }}
        onCancel={() => setActiveDialog(null)}
      />
    </div>
  );
}

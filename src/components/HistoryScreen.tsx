import { ChevronDown, ChevronUp, LineChart, List, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ScoreTrendView } from '@/components/ScoreTrendView';
import { SectionBreakdownList } from '@/components/SectionBreakdownList';
import type { HistoryViewTab } from '@/stores/examSessionStore';
import type { ExamResultRecord } from '@/types/examResult';
import { cn } from '@/utils/cn';
import {
  calculateScorePercentage,
  evaluatePassStatus,
  formatCompletedAt,
  resolveAttemptNumbers,
} from '@/utils/examResult';
import type { OfficialTrendCategory } from '@/utils/scoreTrend';
import { formatScoreFraction } from '@/utils/scoring';

interface HistoryScreenProps {
  records: readonly ExamResultRecord[];
  activeTab?: HistoryViewTab;
  onChangeTab?: (tab: HistoryViewTab) => void;
  trendCategory?: OfficialTrendCategory;
  onChangeTrendCategory?: (category: OfficialTrendCategory) => void;
  expandedRecordIds?: readonly string[];
  onToggleExpand?: (recordId: string) => void;
  onDeleteRecord: (recordId: string) => void;
  onReturnTop: () => void;
}

export function HistoryScreen({
  records,
  activeTab: controlledTab,
  onChangeTab,
  trendCategory,
  onChangeTrendCategory,
  expandedRecordIds,
  onToggleExpand,
  onDeleteRecord,
  onReturnTop,
}: HistoryScreenProps) {
  const [localTab, setLocalTab] = useState<HistoryViewTab>('list');
  const [localExpandedIds, setLocalExpandedIds] = useState<string[]>([]);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const activeTab = controlledTab ?? localTab;
  const activeExpandedIds = expandedRecordIds ?? localExpandedIds;

  const handleSelectTab = (tab: HistoryViewTab) => {
    if (onChangeTab) {
      onChangeTab(tab);
      return;
    }
    setLocalTab(tab);
  };
  const attemptNumbersById = useMemo(
    () => resolveAttemptNumbers(records),
    [records],
  );
  const pendingDeleteRecord = useMemo(
    () =>
      pendingDeleteId
        ? records.find((record) => record.id === pendingDeleteId)
        : undefined,
    [records, pendingDeleteId],
  );

  const deleteConfirmDescription = useMemo(() => {
    if (!pendingDeleteRecord) {
      return undefined;
    }
    const attemptNumber = attemptNumbersById[pendingDeleteRecord.id];
    const labelParts = [
      pendingDeleteRecord.templateName,
      pendingDeleteRecord.examName,
      attemptNumber !== undefined ? `${attemptNumber}回目` : undefined,
    ].filter((part): part is string => Boolean(part));
    return `${labelParts.join(' ')}（${pendingDeleteRecord.totalEarned}/${pendingDeleteRecord.totalMax}点・${formatCompletedAt(pendingDeleteRecord.completedAt)}）を削除します。削除した記録は元に戻せません。`;
  }, [pendingDeleteRecord, attemptNumbersById]);

  const toggleExpanded = (id: string) => {
    if (onToggleExpand) {
      onToggleExpand(id);
      return;
    }
    setLocalExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-lg font-bold tracking-wider text-foreground">
            過去の記録
          </h2>
          <span className="text-xs tabular-nums text-muted-foreground">
            全 {records.length}件
          </span>
        </div>

        <button
          type="button"
          onClick={onReturnTop}
          className="cursor-pointer rounded-none border border-border bg-background px-4 py-1.5 text-xs font-medium tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          トップへ戻る
        </button>
      </div>

      <div
        role="tablist"
        aria-label="記録の表示切り替え"
        className="grid grid-cols-2 border border-border bg-background"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'list'}
          onClick={() => handleSelectTab('list')}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-1.5 border-b-2 px-4 py-2.5 text-sm tracking-wider transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            activeTab === 'list'
              ? 'border-foreground bg-foreground/5 font-bold text-foreground'
              : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          <List className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>記録一覧</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'chart'}
          onClick={() => handleSelectTab('chart')}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-1.5 border-b-2 border-l border-l-border px-4 py-2.5 text-sm tracking-wider transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            activeTab === 'chart'
              ? 'border-b-foreground bg-foreground/5 font-bold text-foreground'
              : 'border-b-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          <LineChart className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>得点推移</span>
        </button>
      </div>

      {activeTab === 'chart' ? (
        <div role="tabpanel" aria-label="得点推移">
          <ScoreTrendView
            records={records}
            selectedCategory={trendCategory}
            onSelectCategory={onChangeTrendCategory}
          />
        </div>
      ) : records.length === 0 ? (
        <section
          role="tabpanel"
          aria-label="記録一覧"
          className="border border-border bg-background p-8 text-center shadow-xs"
        >
          <p className="text-sm text-muted-foreground">
            まだ記録がありません。試験を解いて採点を確定すると、ここに記録が保存されます。
          </p>
        </section>
      ) : (
        <section
          role="tabpanel"
          aria-label="記録一覧"
          className="flex flex-col gap-4"
        >
          {records.map((record) => {
            const percentage = calculateScorePercentage(
              record.totalEarned,
              record.totalMax,
            );
            const passStatus = evaluatePassStatus(
              record.totalEarned,
              record.passingScore,
            );
            const attemptNumber = attemptNumbersById[record.id];
            const isExpanded = activeExpandedIds.includes(record.id);

            return (
              <article
                key={record.id}
                data-history-record={record.id}
                className="border border-border bg-background p-4 shadow-xs md:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="border border-border px-2 py-0.5 text-xs text-foreground">
                      {record.templateName}
                    </span>
                    {record.examName && (
                      <span
                        data-history-exam-name
                        className="text-sm font-bold tracking-wider text-foreground"
                      >
                        {record.examName}
                      </span>
                    )}
                    {attemptNumber !== undefined && (
                      <span
                        data-history-attempt-number
                        className="border border-border bg-neutral-50 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-foreground"
                      >
                        {attemptNumber}回目
                      </span>
                    )}
                    {passStatus !== undefined && (
                      <span
                        data-history-pass-status={passStatus}
                        className={cn(
                          'border px-2 py-0.5 text-xs font-bold tracking-wider',
                          passStatus === 'passed'
                            ? 'border-red-600 bg-red-50 text-red-700'
                            : 'border-blue-700 bg-blue-50 text-blue-800',
                        )}
                      >
                        {passStatus === 'passed' ? '合格' : '不合格'}
                      </span>
                    )}
                  </div>

                  <time
                    dateTime={record.completedAt}
                    className="text-xs tabular-nums text-muted-foreground"
                  >
                    {formatCompletedAt(record.completedAt)}
                  </time>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="tabular-nums text-foreground">
                    <span className="text-2xl font-bold tracking-wide">
                      {record.totalEarned}
                    </span>
                    <span className="mx-1 text-sm text-muted-foreground">/</span>
                    <span className="text-sm text-muted-foreground">
                      {record.totalMax}点
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      （{percentage.toFixed(1)}%）
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
                    <span>
                      正解{' '}
                      <strong className="text-red-700">
                        {record.correctCount}
                      </strong>
                      問
                    </span>
                    <span>
                      不正解{' '}
                      <strong className="text-blue-700">
                        {record.incorrectCount}
                      </strong>
                      問
                    </span>
                    {record.ungradedCount > 0 && (
                      <span>
                        未採点{' '}
                        <strong className="text-foreground">
                          {record.ungradedCount}
                        </strong>
                        問
                      </span>
                    )}
                  </div>
                </div>

                <div
                  aria-label="大問ごとの得点概要"
                  className="mt-3 flex flex-wrap gap-1.5 border-t border-border/70 pt-3"
                >
                  {record.majorSections.map((major) => (
                    <span
                      key={major.majorSectionId}
                      className="inline-flex items-center gap-1 border border-border bg-neutral-50 px-2 py-0.5 text-[11px] tabular-nums text-foreground"
                    >
                      <span className="font-medium">{major.label}</span>
                      <span>{formatScoreFraction(major)}</span>
                    </span>
                  ))}
                </div>

                <div className="mt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleExpanded(record.id)}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium tracking-wider text-muted-foreground transition-colors touch-manipulation hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>大問ごとの正誤内訳を閉じる</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>大問ごとの正誤内訳を表示</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(record.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-none border border-border bg-background px-2.5 py-1 text-xs tracking-wider text-muted-foreground transition-colors touch-manipulation hover:border-red-300 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>削除</span>
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-2 border-t border-border pt-1">
                      <SectionBreakdownList record={record} compact />
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      <ConfirmDialog
        open={pendingDeleteRecord !== undefined}
        message="この試験の記録を削除しますか？"
        description={deleteConfirmDescription}
        onConfirm={() => {
          if (pendingDeleteRecord) {
            onDeleteRecord(pendingDeleteRecord.id);
          }
          setPendingDeleteId(null);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}

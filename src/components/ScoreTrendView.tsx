import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ExamResultRecord } from '@/types/examResult';
import { cn } from '@/utils/cn';
import {
  buildOfficialScoreTrendSeries,
  OFFICIAL_TREND_CATEGORIES,
  type OfficialTrendCategory,
  type ScoreTrendPoint,
} from '@/utils/scoreTrend';

interface ScoreTrendViewProps {
  records: readonly ExamResultRecord[];
  selectedCategory?: OfficialTrendCategory;
  onSelectCategory?: (category: OfficialTrendCategory) => void;
}

interface CustomTooltipPayloadItem {
  payload?: ScoreTrendPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: readonly CustomTooltipPayloadItem[];
}

function ScoreTrendTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) {
    return null;
  }

  return (
    <div className="border border-foreground/20 bg-background px-3 py-2 text-xs shadow-md">
      <div className="flex items-center gap-1.5 font-bold text-foreground">
        <span>{point.examName}</span>
        {point.attemptNumber !== undefined && (
          <span className="border border-border bg-neutral-50 px-1 py-0.5 text-[10px] font-medium tabular-nums">
            {point.attemptNumber}回目
          </span>
        )}
      </div>
      <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
        {point.completedAtLabel}
      </p>
      <div className="mt-1.5 flex items-center gap-2 tabular-nums">
        <span className="text-sm font-bold text-foreground">
          {point.earned} / {point.max}点
        </span>
        <span className="text-[11px] text-muted-foreground">
          （{point.percentage.toFixed(1)}%）
        </span>
        {point.passStatus !== undefined && (
          <span
            className={cn(
              'border px-1.5 py-0.5 text-[10px] font-bold',
              point.passStatus === 'passed'
                ? 'border-red-600 bg-red-50 text-red-700'
                : 'border-blue-700 bg-blue-50 text-blue-800',
            )}
          >
            {point.passStatus === 'passed' ? '合格' : '不合格'}
          </span>
        )}
      </div>
    </div>
  );
}

export function ScoreTrendView({
  records,
  selectedCategory,
  onSelectCategory,
}: ScoreTrendViewProps) {
  const [localCategory, setLocalCategory] =
    useState<OfficialTrendCategory>('kanken-1');
  const activeCategory = selectedCategory ?? localCategory;

  const seriesByCategory = useMemo(
    () => ({
      'kanken-1': buildOfficialScoreTrendSeries(records, 'kanken-1'),
      'kanken-pre-1': buildOfficialScoreTrendSeries(records, 'kanken-pre-1'),
    }),
    [records],
  );

  const activeSeries = seriesByCategory[activeCategory];

  const pointByOrder = useMemo(() => {
    const map = new Map<number, ScoreTrendPoint>();
    for (const point of activeSeries.points) {
      map.set(point.order, point);
    }
    return map;
  }, [activeSeries.points]);

  const yTicks = useMemo(
    () =>
      activeSeries.maxScore === 200
        ? [0, 40, 80, 120, 160, 200]
        : undefined,
    [activeSeries.maxScore],
  );

  const handleSelectCategory = (category: OfficialTrendCategory) => {
    if (onSelectCategory) {
      onSelectCategory(category);
      return;
    }
    setLocalCategory(category);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="radiogroup"
          aria-label="本試験の種別"
          className="inline-flex flex-wrap gap-2"
        >
          {OFFICIAL_TREND_CATEGORIES.map((category) => {
            const isSelected = activeCategory === category.id;
            const count = seriesByCategory[category.id].points.length;

            return (
              <button
                key={category.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectCategory(category.id)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-none border px-4 py-2 text-xs tracking-wider transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  isSelected
                    ? 'border-foreground bg-foreground font-bold text-background'
                    : 'border-border bg-background text-foreground hover:bg-accent',
                )}
              >
                <span>{category.label}</span>
                <span
                  className={cn(
                    'tabular-nums text-[11px]',
                    isSelected
                      ? 'text-background/80'
                      : 'text-muted-foreground',
                  )}
                >
                  （{count}件）
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-muted-foreground">
          ※本試験形式の記録のみ集計しています
        </span>
      </div>

      {activeSeries.points.length === 0 ? (
        <section
          aria-label={`${activeSeries.category.label}の得点推移`}
          className="border border-border bg-background p-8 text-center shadow-xs"
        >
          <p className="text-sm text-muted-foreground">
            「{activeSeries.category.label}
            」の記録がまだありません。試験設定で形式に「本試験」を選んで採点を確定すると、ここに得点推移が表示されます。
          </p>
        </section>
      ) : (
        <>
          {activeSeries.stats && (
            <section
              aria-label="得点サマリー"
              data-trend-stats={activeCategory}
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
            >
              <div className="border border-border bg-background px-3.5 py-2.5 shadow-xs">
                <p className="text-[11px] text-muted-foreground">記録数</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-foreground">
                  {activeSeries.stats.count}
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    回
                  </span>
                </p>
              </div>
              <div className="border border-border bg-background px-3.5 py-2.5 shadow-xs">
                <p className="text-[11px] text-muted-foreground">最新得点</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-foreground">
                  {activeSeries.stats.latestScore}
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    点
                  </span>
                </p>
              </div>
              <div className="border border-border bg-background px-3.5 py-2.5 shadow-xs">
                <p className="text-[11px] text-muted-foreground">最高得点</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-foreground">
                  {activeSeries.stats.highestScore}
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    点
                  </span>
                </p>
              </div>
              <div className="border border-border bg-background px-3.5 py-2.5 shadow-xs">
                <p className="text-[11px] text-muted-foreground">平均得点</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-foreground">
                  {activeSeries.stats.averageScore.toFixed(1)}
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    点
                  </span>
                </p>
              </div>
            </section>
          )}

          <section
            aria-label={`${activeSeries.category.label}の得点推移グラフ`}
            className="border border-border bg-background p-4 shadow-xs md:p-5"
          >
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold tracking-wider text-foreground">
                {activeSeries.category.label} 得点推移
              </h3>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                合格点 {activeSeries.passingScore}点 ／ 満点{' '}
                {activeSeries.maxScore}点
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 640, height: 288 }}
              >
                <LineChart
                  data={activeSeries.points}
                  margin={{ top: 12, right: 16, left: -8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis
                    dataKey="order"
                    type="category"
                    tickFormatter={(value) =>
                      pointByOrder.get(Number(value))?.xLabel ?? ''
                    }
                    tick={{ fontSize: 11, fill: '#525252' }}
                    stroke="#a3a3a3"
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    domain={[0, activeSeries.maxScore]}
                    ticks={yTicks}
                    tick={{ fontSize: 11, fill: '#525252' }}
                    stroke="#a3a3a3"
                    unit="点"
                  />
                  <Tooltip content={<ScoreTrendTooltip />} />
                  <ReferenceLine
                    y={activeSeries.passingScore}
                    stroke="#dc2626"
                    strokeDasharray="4 4"
                    label={{
                      value: `合格点 ${activeSeries.passingScore}`,
                      position: 'insideTopRight',
                      fill: '#dc2626',
                      fontSize: 11,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="earned"
                    name="得点"
                    stroke="#171717"
                    strokeWidth={2}
                    dot={{ r: 4, fill: '#171717', strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: '#dc2626' }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section
            aria-label="推移データ一覧"
            className="border border-border bg-background p-4 shadow-xs"
          >
            <h3 className="border-b border-border pb-2 text-xs font-bold tracking-wider text-muted-foreground">
              集計対象の記録（古い順）
            </h3>
            <ul className="divide-y divide-border text-xs tabular-nums">
              {activeSeries.points.map((point) => (
                <li
                  key={point.id}
                  data-trend-point={point.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground">
                      {point.examName}
                    </span>
                    {point.attemptNumber !== undefined && (
                      <span className="border border-border bg-neutral-50 px-1.5 py-0.5 text-[10px] text-foreground">
                        {point.attemptNumber}回目
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                      {point.completedAtLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">
                      {point.earned} / {point.max}点
                    </span>
                    {point.passStatus !== undefined && (
                      <span
                        className={cn(
                          'border px-1.5 py-0.5 text-[10px] font-bold',
                          point.passStatus === 'passed'
                            ? 'border-red-600 bg-red-50 text-red-700'
                            : 'border-blue-700 bg-blue-50 text-blue-800',
                        )}
                      >
                        {point.passStatus === 'passed' ? '合格' : '不合格'}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

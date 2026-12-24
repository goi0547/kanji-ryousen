import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_LEVEL_1_TEMPLATE_ID,
  KANKEN_PRE_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE_ID,
} from '@/repositories/builtInTemplates';
import type { ExamResultRecord } from '@/types/examResult';
import {
  calculateScorePercentage,
  evaluatePassStatus,
  formatCompletedAt,
  resolveAttemptNumbers,
  type PassStatus,
} from '@/utils/examResult';

export type OfficialTrendCategory = 'kanken-1' | 'kanken-pre-1';

export interface OfficialTrendCategoryMeta {
  id: OfficialTrendCategory;
  templateId: string;
  label: string;
  defaultMaxScore: number;
  defaultPassingScore: number;
}

export const OFFICIAL_TREND_CATEGORIES: readonly OfficialTrendCategoryMeta[] = [
  {
    id: 'kanken-1',
    templateId: KANKEN_LEVEL_1_TEMPLATE_ID,
    label: '一級本試験',
    defaultMaxScore: 200,
    defaultPassingScore: KANKEN_LEVEL_1_TEMPLATE.passingScore ?? 160,
  },
  {
    id: 'kanken-pre-1',
    templateId: KANKEN_PRE_1_TEMPLATE_ID,
    label: '準一級本試験',
    defaultMaxScore: 200,
    defaultPassingScore: KANKEN_PRE_1_TEMPLATE.passingScore ?? 160,
  },
];

export interface ScoreTrendPoint {
  id: string;
  order: number;
  xLabel: string;
  examName: string;
  attemptNumber?: number;
  completedAt: string;
  completedAtLabel: string;
  earned: number;
  max: number;
  percentage: number;
  passingScore?: number;
  passStatus?: PassStatus;
}

export interface ScoreTrendStats {
  count: number;
  latestScore: number;
  highestScore: number;
  averageScore: number;
  passedCount: number;
}

export interface OfficialTrendSeries {
  category: OfficialTrendCategoryMeta;
  points: ScoreTrendPoint[];
  stats: ScoreTrendStats | null;
  maxScore: number;
  passingScore: number;
}

function formatShortDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatAxisLabel(
  examName: string | undefined,
  attemptNumber: number | undefined,
  completedAt: string,
): string {
  if (examName && examName.trim().length > 0) {
    const compact = examName.replace(/本試験$/, '').trim() || examName.trim();
    return attemptNumber !== undefined && attemptNumber >= 2
      ? `${compact}(${attemptNumber})`
      : compact;
  }
  return formatShortDate(completedAt);
}

export function buildOfficialScoreTrendSeries(
  records: readonly ExamResultRecord[],
  categoryId: OfficialTrendCategory,
): OfficialTrendSeries {
  const category =
    OFFICIAL_TREND_CATEGORIES.find((item) => item.id === categoryId) ??
    OFFICIAL_TREND_CATEGORIES[0]!;

  const attemptNumbersById = resolveAttemptNumbers(records);

  const filtered = records
    .filter(
      (record) =>
        record.templateId === category.templateId &&
        record.examFormat === 'official',
    )
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt));

  const points: ScoreTrendPoint[] = filtered.map((record, index) => {
    const attemptNumber = attemptNumbersById[record.id];
    return {
      id: record.id,
      order: index + 1,
      xLabel: formatAxisLabel(
        record.examName,
        attemptNumber,
        record.completedAt,
      ),
      examName: record.examName ?? category.label,
      ...(attemptNumber !== undefined ? { attemptNumber } : {}),
      completedAt: record.completedAt,
      completedAtLabel: formatCompletedAt(record.completedAt),
      earned: record.totalEarned,
      max: record.totalMax,
      percentage: calculateScorePercentage(record.totalEarned, record.totalMax),
      ...(record.passingScore !== undefined
        ? { passingScore: record.passingScore }
        : {}),
      passStatus: evaluatePassStatus(record.totalEarned, record.passingScore),
    };
  });

  if (points.length === 0) {
    return {
      category,
      points: [],
      stats: null,
      maxScore: category.defaultMaxScore,
      passingScore: category.defaultPassingScore,
    };
  }

  let highestScore = points[0]!.earned;
  let totalScore = 0;
  let passedCount = 0;
  let maxScore = category.defaultMaxScore;

  for (const point of points) {
    if (point.earned > highestScore) {
      highestScore = point.earned;
    }
    if (point.max > maxScore) {
      maxScore = point.max;
    }
    if (point.passStatus === 'passed') {
      passedCount += 1;
    }
    totalScore += point.earned;
  }

  const latestPoint = points[points.length - 1]!;
  const stats: ScoreTrendStats = {
    count: points.length,
    latestScore: latestPoint.earned,
    highestScore,
    averageScore: Math.round((totalScore / points.length) * 10) / 10,
    passedCount,
  };

  return {
    category,
    points,
    stats,
    maxScore,
    passingScore: latestPoint.passingScore ?? category.defaultPassingScore,
  };
}

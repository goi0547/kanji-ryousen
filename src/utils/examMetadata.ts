import type {
  ExamFormat,
  ExamRound,
  OfficialFiscalYearOption,
} from '@/types/examMetadata';
import type { ExamTemplate } from '@/types/examTemplate';

export const MAX_EXAM_NAME_INPUT_LENGTH = 40;
export const MAX_EXAM_NAME_LENGTH = 48;
export const MAX_FREE_ROUND_DIGITS = 4;
export const HEISEI_MAX_FISCAL_YEAR = 30;
export const EXAM_ROUNDS: readonly ExamRound[] = [1, 2, 3];

export function supportsExamFormatSelection(template: ExamTemplate): boolean {
  return template.isBuiltIn;
}

export function getMaxReiwaFiscalYear(referenceDate = new Date()): number {
  const calendarYear = referenceDate.getFullYear();
  return Math.max(8, calendarYear - 2018);
}

export function getDefaultOfficialFiscalYearCode(
  referenceDate = new Date(),
): string {
  const calendarYear = referenceDate.getFullYear();
  const fiscalYear =
    referenceDate.getMonth() >= 3 ? calendarYear : calendarYear - 1;
  const reiwaYear = Math.max(1, fiscalYear - 2018);
  const clamped = Math.min(reiwaYear, getMaxReiwaFiscalYear(referenceDate));
  return `R${clamped}`;
}

export function getOfficialFiscalYearOptions(referenceDate = new Date()): {
  reiwa: OfficialFiscalYearOption[];
  heisei: OfficialFiscalYearOption[];
} {
  const maxReiwa = getMaxReiwaFiscalYear(referenceDate);
  const reiwa: OfficialFiscalYearOption[] = [];
  for (let year = maxReiwa; year >= 1; year -= 1) {
    const code = `R${year}`;
    const jpYear = year === 1 ? '令和元年度' : `令和${year}年度`;
    reiwa.push({
      code,
      era: 'R',
      year,
      label: `${code}（${jpYear}）`,
    });
  }

  const heisei: OfficialFiscalYearOption[] = [];
  for (let year = HEISEI_MAX_FISCAL_YEAR; year >= 1; year -= 1) {
    const code = `H${year}`;
    const jpYear = year === 1 ? '平成元年度' : `平成${year}年度`;
    heisei.push({
      code,
      era: 'H',
      year,
      label: `${code}（${jpYear}）`,
    });
  }

  return { reiwa, heisei };
}

export function formatOfficialExamName(
  fiscalYearCode: string,
  round: ExamRound,
): string {
  return `${fiscalYearCode}-${round}本試験`;
}

export function sanitizeExamName(raw: unknown): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim().slice(0, MAX_EXAM_NAME_LENGTH);
  return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeFreeRoundInput(raw: string): string {
  const halfWidth = raw.replace(/[０-９]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xfee0),
  );
  const digitsOnly = halfWidth.replace(/[^0-9]/g, '');
  const withoutLeadingZeros = digitsOnly.replace(/^0+/, '');
  return withoutLeadingZeros.slice(0, MAX_FREE_ROUND_DIGITS);
}

export function parsePositiveRound(raw: unknown): number | undefined {
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw) || raw < 1 || raw > 9999) {
      return undefined;
    }
    return raw;
  }
  if (typeof raw === 'string') {
    const normalized = normalizeFreeRoundInput(raw);
    if (!normalized) {
      return undefined;
    }
    const parsed = Number(normalized);
    return Number.isInteger(parsed) && parsed >= 1 ? parsed : undefined;
  }
  return undefined;
}

export function formatFreeExamName(
  baseName: string | undefined,
  round: number | undefined,
): string | undefined {
  const sanitizedBase = sanitizeExamName(baseName);
  if (round !== undefined) {
    return sanitizeExamName(
      sanitizedBase ? `第${round}回${sanitizedBase}` : `第${round}回`,
    );
  }
  return sanitizedBase;
}

export function resolveSetupExamMetadata(params: {
  template: ExamTemplate;
  examFormat: ExamFormat;
  officialFiscalYear: string;
  officialRound: ExamRound;
  freeExamName: string;
  freeRound?: string | number;
}): { examFormat?: ExamFormat; examName?: string } {
  if (!supportsExamFormatSelection(params.template)) {
    const round = parsePositiveRound(params.freeRound);
    const examName = formatFreeExamName(params.freeExamName, round);
    return examName ? { examName } : {};
  }

  if (params.examFormat === 'official') {
    return {
      examFormat: 'official',
      examName: formatOfficialExamName(
        params.officialFiscalYear,
        params.officialRound,
      ),
    };
  }

  const round = parsePositiveRound(params.freeRound);
  const baseName = sanitizeExamName(params.freeExamName) ?? '模試';
  const examName = formatFreeExamName(baseName, round) ?? '模試';
  return {
    examFormat: 'mock',
    examName,
  };
}

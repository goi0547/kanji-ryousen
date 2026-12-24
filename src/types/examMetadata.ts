export type ExamFormat = 'official' | 'mock';

export type JapaneseEraCode = 'R' | 'H';

export type ExamRound = 1 | 2 | 3;

export interface OfficialFiscalYearOption {
  code: string;
  era: JapaneseEraCode;
  year: number;
  label: string;
}

export interface ExamMetadata {
  examFormat?: ExamFormat;
  examName?: string;
  attemptNumber?: number;
}

export interface ExamStartOptions extends ExamMetadata {
  timerEnabled?: boolean;
}

export interface ExamSetupSelection extends ExamMetadata {
  templateId: string;
  timerEnabled: boolean;
}

export function isExamFormat(value: unknown): value is ExamFormat {
  return value === 'official' || value === 'mock';
}

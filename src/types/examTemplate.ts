export const EXAM_TEMPLATE_SCHEMA_VERSION = 1;

export type QuestionNumberingStyle = 'number' | 'katakana';

export interface SubSection {
  id: string;
  label?: string;
  questionCount: number;
  pointsPerQuestion: number;
  numberingStyle: QuestionNumberingStyle;
}

export interface MajorSection {
  id: string;
  label: string;
  subSections: SubSection[];
}

export interface ExamTemplate {
  version: number;
  id: string;
  name: string;
  isBuiltIn: boolean;
  passingScore?: number;
  timeLimitSeconds?: number;
  majorSections: MajorSection[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ExamQuestion {
  id: string;
  globalIndex: number;
  majorSectionId: string;
  majorSectionLabel: string;
  subSectionId: string;
  subSectionLabel?: string;
  questionIndex: number;
  questionNumberLabel: string;
  displayLabel: string;
  points: number;
}

export interface ExamTemplateSummary {
  majorSectionCount: number;
  totalQuestions: number;
  totalPoints: number;
  passingScore?: number;
  timeLimitSeconds?: number;
}

export interface CustomTemplatesStoragePayload {
  version: number;
  templates: ExamTemplate[];
}

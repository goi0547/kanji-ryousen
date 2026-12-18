import type { ExamFormat } from '@/types/examMetadata';
import type { GradeResult } from '@/types/grading';
import type { MajorSectionScore } from '@/utils/scoring';

export const EXAM_RESULT_SCHEMA_VERSION = 1;

export interface ExamResultRecord {
  version: number;
  id: string;
  templateId: string;
  templateName: string;
  examFormat?: ExamFormat;
  examName?: string;
  completedAt: string;
  totalEarned: number;
  totalMax: number;
  passingScore?: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  ungradedCount: number;
  majorSections: MajorSectionScore[];
  gradesByQuestion: Record<string, GradeResult>;
}

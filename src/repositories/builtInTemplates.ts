import {
  EXAM_TEMPLATE_SCHEMA_VERSION,
  type ExamTemplate,
} from '@/types/examTemplate';

export const KANKEN_LEVEL_1_TEMPLATE_ID = 'preset-kanken-1';
export const KANKEN_PRE_1_TEMPLATE_ID = 'preset-kanken-pre-1';

export const DEFAULT_KANKEN_TIME_LIMIT_SECONDS = 3600;

export const KANKEN_LEVEL_1_TEMPLATE: ExamTemplate = {
  version: EXAM_TEMPLATE_SCHEMA_VERSION,
  id: KANKEN_LEVEL_1_TEMPLATE_ID,
  name: '一級',
  isBuiltIn: true,
  passingScore: 160,
  timeLimitSeconds: DEFAULT_KANKEN_TIME_LIMIT_SECONDS,
  majorSections: [
    {
      id: 'sec-1',
      label: '（一）',
      subSections: [
        {
          id: 'sec-1-main',
          questionCount: 30,
          pointsPerQuestion: 1,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-2',
      label: '（二）',
      subSections: [
        {
          id: 'sec-2-main',
          questionCount: 20,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-3',
      label: '（三）',
      subSections: [
        {
          id: 'sec-3-main',
          questionCount: 5,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-4',
      label: '（四）',
      subSections: [
        {
          id: 'sec-4-1',
          label: '問1',
          questionCount: 10,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
        {
          id: 'sec-4-2',
          label: '問2',
          questionCount: 5,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-5',
      label: '（五）',
      subSections: [
        {
          id: 'sec-5-main',
          questionCount: 10,
          pointsPerQuestion: 1,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-6',
      label: '（六）',
      subSections: [
        {
          id: 'sec-6-main',
          questionCount: 10,
          pointsPerQuestion: 1,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-7',
      label: '（七）',
      subSections: [
        {
          id: 'sec-7-main',
          questionCount: 10,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-8',
      label: '（八）',
      subSections: [
        {
          id: 'sec-8-main',
          questionCount: 10,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-9',
      label: '（九）',
      subSections: [
        {
          id: 'sec-9-1',
          label: '問1',
          questionCount: 10,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
        {
          id: 'sec-9-2',
          label: '問2',
          questionCount: 10,
          pointsPerQuestion: 1,
          numberingStyle: 'katakana',
        },
      ],
    },
  ],
};

export const KANKEN_PRE_1_TEMPLATE: ExamTemplate = {
  version: EXAM_TEMPLATE_SCHEMA_VERSION,
  id: KANKEN_PRE_1_TEMPLATE_ID,
  name: '準一級',
  isBuiltIn: true,
  passingScore: 160,
  timeLimitSeconds: DEFAULT_KANKEN_TIME_LIMIT_SECONDS,
  majorSections: [
    {
      id: 'sec-1',
      label: '（一）',
      subSections: [
        {
          id: 'sec-1-main',
          questionCount: 30,
          pointsPerQuestion: 1,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-2',
      label: '（二）',
      subSections: [
        {
          id: 'sec-2-main',
          questionCount: 10,
          pointsPerQuestion: 1,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-3',
      label: '（三）',
      subSections: [
        {
          id: 'sec-3-main',
          questionCount: 10,
          pointsPerQuestion: 1,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-4',
      label: '（四）',
      subSections: [
        {
          id: 'sec-4-main',
          questionCount: 5,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-5',
      label: '（五）',
      subSections: [
        {
          id: 'sec-5-main',
          questionCount: 20,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-6',
      label: '（六）',
      subSections: [
        {
          id: 'sec-6-main',
          questionCount: 5,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-7',
      label: '（七）',
      subSections: [
        {
          id: 'sec-7-1',
          label: '問1',
          questionCount: 10,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
        {
          id: 'sec-7-2',
          label: '問2',
          questionCount: 5,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-8',
      label: '（八）',
      subSections: [
        {
          id: 'sec-8-main',
          questionCount: 10,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-9',
      label: '（九）',
      subSections: [
        {
          id: 'sec-9-main',
          questionCount: 10,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
      ],
    },
    {
      id: 'sec-10',
      label: '（十）',
      subSections: [
        {
          id: 'sec-10-1',
          label: '問1',
          questionCount: 5,
          pointsPerQuestion: 2,
          numberingStyle: 'number',
        },
        {
          id: 'sec-10-2',
          label: '問2',
          questionCount: 10,
          pointsPerQuestion: 1,
          numberingStyle: 'katakana',
        },
      ],
    },
  ],
};

export const BUILT_IN_TEMPLATES: readonly ExamTemplate[] = [
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
];

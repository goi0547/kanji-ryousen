import { useEffect, useId, useMemo, useState } from 'react';
import { KANKEN_LEVEL_1_TEMPLATE_ID } from '@/repositories/builtInTemplates';
import { examTemplateRepository } from '@/repositories/examTemplateRepository';
import type {
  ExamFormat,
  ExamRound,
  ExamSetupSelection,
} from '@/types/examMetadata';
import type { ExamTemplate } from '@/types/examTemplate';
import { cn } from '@/utils/cn';
import {
  EXAM_ROUNDS,
  formatOfficialExamName,
  getDefaultOfficialFiscalYearCode,
  getOfficialFiscalYearOptions,
  MAX_EXAM_NAME_INPUT_LENGTH,
  MAX_FREE_ROUND_DIGITS,
  normalizeFreeRoundInput,
  resolveSetupExamMetadata,
  supportsExamFormatSelection,
} from '@/utils/examMetadata';
import { getTemplateSummary } from '@/utils/examTemplate';
import { formatDurationLabel } from '@/utils/examTimer';

interface ExamSetupDialogProps {
  open: boolean;
  defaultTemplateId?: string;
  templates?: readonly ExamTemplate[];
  onStart: (selection: ExamSetupSelection) => void;
  onCancel: () => void;
}

interface TemplateOptionProps {
  template: ExamTemplate;
  isSelected: boolean;
  onSelect: (templateId: string) => void;
}

const FORMAT_OPTIONS: readonly { value: ExamFormat; label: string }[] = [
  { value: 'official', label: '本試験' },
  { value: 'mock', label: '模試' },
];

const TIMER_OPTIONS: readonly { value: boolean; label: string }[] = [
  { value: true, label: 'あり' },
  { value: false, label: 'なし' },
];

function TemplateOption({
  template,
  isSelected,
  onSelect,
}: TemplateOptionProps) {
  const summary = getTemplateSummary(template);

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      onClick={() => onSelect(template.id)}
      className={cn(
        'flex w-full cursor-pointer items-center justify-between gap-3 rounded-none border px-4 py-3 text-left transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        isSelected
          ? 'border-foreground bg-foreground/5 text-foreground'
          : 'border-border bg-background text-foreground hover:bg-accent',
      )}
    >
      <span className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
            isSelected ? 'border-foreground' : 'border-muted-foreground/60',
          )}
        >
          {isSelected && (
            <span className="h-2 w-2 rounded-full bg-foreground" />
          )}
        </span>
        <span className={cn('text-sm tracking-wider', isSelected && 'font-bold')}>
          {template.name}
        </span>
      </span>

      <span className="text-[11px] tabular-nums text-muted-foreground">
        全{summary.totalQuestions}問・{summary.totalPoints}点
        {summary.passingScore !== undefined
          ? `（合格点${summary.passingScore}）`
          : ''}
      </span>
    </button>
  );
}

function ExamSetupDialogContent({
  defaultTemplateId,
  templates: providedTemplates,
  onStart,
  onCancel,
}: Omit<ExamSetupDialogProps, 'open'>) {
  const titleId = useId();
  const fiscalYearId = useId();
  const roundId = useId();
  const freeExamNameId = useId();
  const freeRoundId = useId();

  const templates = useMemo(
    () => providedTemplates ?? examTemplateRepository.listTemplates(),
    [providedTemplates],
  );
  const builtInTemplates = useMemo(
    () => templates.filter((template) => template.isBuiltIn),
    [templates],
  );
  const customTemplates = useMemo(
    () => templates.filter((template) => !template.isBuiltIn),
    [templates],
  );

  const initialTemplateId = useMemo(() => {
    if (
      defaultTemplateId &&
      templates.some((template) => template.id === defaultTemplateId)
    ) {
      return defaultTemplateId;
    }
    return templates[0]?.id ?? KANKEN_LEVEL_1_TEMPLATE_ID;
  }, [defaultTemplateId, templates]);

  const fiscalYearOptions = useMemo(() => getOfficialFiscalYearOptions(), []);

  const [selectedTemplateId, setSelectedTemplateId] =
    useState<string>(initialTemplateId);
  const [examFormat, setExamFormat] = useState<ExamFormat>('official');
  const [officialFiscalYear, setOfficialFiscalYear] = useState<string>(() =>
    getDefaultOfficialFiscalYearCode(),
  );
  const [officialRound, setOfficialRound] = useState<ExamRound>(1);
  const [freeExamName, setFreeExamName] = useState<string>('');
  const [freeRound, setFreeRound] = useState<string>('');
  const [timerEnabled, setTimerEnabled] = useState<boolean>(true);

  const selectedTemplate = useMemo(
    () =>
      templates.find((template) => template.id === selectedTemplateId) ??
      templates[0],
    [templates, selectedTemplateId],
  );
  const showFormatSelection = selectedTemplate
    ? supportsExamFormatSelection(selectedTemplate)
    : false;
  const templateTimeLimitSeconds = selectedTemplate?.timeLimitSeconds;
  const supportsTimer =
    typeof templateTimeLimitSeconds === 'number' &&
    templateTimeLimitSeconds > 0;
  const isOfficialMode = showFormatSelection && examFormat === 'official';
  const officialPreviewName = formatOfficialExamName(
    officialFiscalYear,
    officialRound,
  );
  const freePreviewName = useMemo(() => {
    if (!selectedTemplate || isOfficialMode) {
      return undefined;
    }
    return resolveSetupExamMetadata({
      template: selectedTemplate,
      examFormat,
      officialFiscalYear,
      officialRound,
      freeExamName,
      freeRound,
    }).examName;
  }, [
    selectedTemplate,
    isOfficialMode,
    examFormat,
    officialFiscalYear,
    officialRound,
    freeExamName,
    freeRound,
  ]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onCancel]);

  const handleStart = () => {
    if (!selectedTemplate) {
      onStart({ templateId: selectedTemplateId, timerEnabled: false });
      return;
    }

    const metadata = resolveSetupExamMetadata({
      template: selectedTemplate,
      examFormat,
      officialFiscalYear,
      officialRound,
      freeExamName,
      freeRound,
    });

    onStart({
      templateId: selectedTemplate.id,
      ...metadata,
      timerEnabled: supportsTimer ? timerEnabled : false,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-md flex-col rounded-none border border-foreground/20 bg-background p-6 shadow-lg"
      >
        <h2
          id={titleId}
          className="border-b border-border pb-3 text-base font-bold tracking-wider text-foreground"
        >
          試験の設定
        </h2>

        <div className="mt-4 max-h-[65dvh] space-y-5 overflow-y-auto pr-0.5">
          <section aria-label="試験テンプレート選択" className="space-y-3">
            <h3 className="text-xs font-medium tracking-wider text-muted-foreground">
              試験テンプレート
            </h3>

            <div
              role="radiogroup"
              aria-label="試験テンプレート"
              className="space-y-4"
            >
              {builtInTemplates.length > 0 && (
                <div className="space-y-2">
                  {builtInTemplates.map((template) => (
                    <TemplateOption
                      key={template.id}
                      template={template}
                      isSelected={selectedTemplateId === template.id}
                      onSelect={setSelectedTemplateId}
                    />
                  ))}
                </div>
              )}

              {customTemplates.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-[11px] font-medium tracking-wider text-muted-foreground">
                    カスタムテンプレート
                  </p>
                  {customTemplates.map((template) => (
                    <TemplateOption
                      key={template.id}
                      template={template}
                      isSelected={selectedTemplateId === template.id}
                      onSelect={setSelectedTemplateId}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {showFormatSelection && (
            <section
              aria-label="形式選択"
              className="space-y-2.5 border-t border-border pt-4"
            >
              <h3 className="text-xs font-medium tracking-wider text-muted-foreground">
                形式
              </h3>

              <div
                role="radiogroup"
                aria-label="形式"
                className="grid grid-cols-2 gap-2"
              >
                {FORMAT_OPTIONS.map((option) => {
                  const isSelected = examFormat === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setExamFormat(option.value)}
                      className={cn(
                        'flex cursor-pointer items-center justify-center gap-2 rounded-none border px-4 py-2.5 text-sm tracking-wider transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        isSelected
                          ? 'border-foreground bg-foreground/5 font-bold text-foreground'
                          : 'border-border bg-background text-foreground hover:bg-accent',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border',
                          isSelected
                            ? 'border-foreground'
                            : 'border-muted-foreground/60',
                        )}
                      >
                        {isSelected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
                        )}
                      </span>
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section
            aria-label="試験名設定"
            className="space-y-2.5 border-t border-border pt-4"
          >
            {isOfficialMode ? (
              <>
                <h3 className="text-xs font-medium tracking-wider text-muted-foreground">
                  試験名（実施回）
                </h3>

                <div className="grid grid-cols-[1fr_auto] gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor={fiscalYearId}
                      className="block text-[11px] text-muted-foreground"
                    >
                      年度
                    </label>
                    <select
                      id={fiscalYearId}
                      value={officialFiscalYear}
                      onChange={(event) =>
                        setOfficialFiscalYear(event.target.value)
                      }
                      className="w-full rounded-none border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <optgroup label="令和">
                        {fiscalYearOptions.reiwa.map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="平成">
                        {fiscalYearOptions.heisei.map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.label}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={roundId}
                      className="block text-[11px] text-muted-foreground"
                    >
                      回
                    </label>
                    <select
                      id={roundId}
                      value={officialRound}
                      onChange={(event) => {
                        const parsed = Number(event.target.value);
                        if (parsed === 1 || parsed === 2 || parsed === 3) {
                          setOfficialRound(parsed);
                        }
                      }}
                      className="min-w-24 rounded-none border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {EXAM_ROUNDS.map((round) => (
                        <option key={round} value={round}>
                          第{round}回
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  表示名：
                  <span
                    data-official-exam-preview
                    className="font-bold tracking-wider text-foreground"
                  >
                    {officialPreviewName}
                  </span>
                </p>
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-[1fr_auto] gap-2.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={freeExamNameId}
                      className="block text-xs font-medium tracking-wider text-muted-foreground"
                    >
                      試験名
                    </label>
                    <input
                      id={freeExamNameId}
                      type="text"
                      value={freeExamName}
                      maxLength={MAX_EXAM_NAME_INPUT_LENGTH}
                      onChange={(event) => setFreeExamName(event.target.value)}
                      placeholder={
                        showFormatSelection
                          ? '例：〇〇模試（任意）'
                          : '例：四字熟語 集中対策（任意）'
                      }
                      className="w-full rounded-none border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={freeRoundId}
                      className="block text-xs font-medium tracking-wider text-muted-foreground"
                    >
                      回（任意）
                    </label>
                    <div className="flex items-center gap-1">
                      <span
                        className="text-xs text-muted-foreground"
                        aria-hidden="true"
                      >
                        第
                      </span>
                      <input
                        id={freeRoundId}
                        type="text"
                        inputMode="numeric"
                        value={freeRound}
                        maxLength={MAX_FREE_ROUND_DIGITS}
                        onChange={(event) =>
                          setFreeRound(
                            normalizeFreeRoundInput(event.target.value),
                          )
                        }
                        placeholder="1"
                        className="w-14 rounded-none border border-border bg-background px-2 py-2 text-center text-sm tabular-nums text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                      <span
                        className="text-xs text-muted-foreground"
                        aria-hidden="true"
                      >
                        回
                      </span>
                    </div>
                  </div>
                </div>

                {freePreviewName && (
                  <p className="text-xs text-muted-foreground">
                    表示名：
                    <span
                      data-free-exam-preview
                      className="font-bold tracking-wider text-foreground"
                    >
                      {freePreviewName}
                    </span>
                  </p>
                )}
              </div>
            )}
          </section>

          {supportsTimer && templateTimeLimitSeconds !== undefined && (
            <section
              aria-label="時間計測設定"
              className="space-y-2.5 border-t border-border pt-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-medium tracking-wider text-muted-foreground">
                  時間計測
                </h3>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  試験時間：{formatDurationLabel(templateTimeLimitSeconds)}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="時間計測"
                className="grid grid-cols-2 gap-2"
              >
                {TIMER_OPTIONS.map((option) => {
                  const isSelected = timerEnabled === option.value;
                  return (
                    <button
                      key={option.label}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setTimerEnabled(option.value)}
                      className={cn(
                        'flex cursor-pointer items-center justify-center gap-2 rounded-none border px-4 py-2.5 text-sm tracking-wider transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        isSelected
                          ? 'border-foreground bg-foreground/5 font-bold text-foreground'
                          : 'border-border bg-background text-foreground hover:bg-accent',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border',
                          isSelected
                            ? 'border-foreground'
                            : 'border-muted-foreground/60',
                        )}
                      >
                        {isSelected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
                        )}
                      </span>
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-border pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="min-w-24 cursor-pointer rounded-none border border-border bg-background px-5 py-2 text-sm tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            キャンセル
          </button>

          <button
            type="button"
            onClick={handleStart}
            className="min-w-28 cursor-pointer rounded-none border border-foreground bg-foreground px-6 py-2 text-sm font-medium tracking-wider text-background transition-colors touch-manipulation hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            試験を開始
          </button>
        </div>
      </div>
    </div>
  );
}

export function ExamSetupDialog({
  open,
  ...rest
}: ExamSetupDialogProps) {
  if (!open) {
    return null;
  }

  return <ExamSetupDialogContent {...rest} />;
}

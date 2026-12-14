import { useEffect, useId, useMemo, useState } from 'react';
import { KANKEN_LEVEL_1_TEMPLATE_ID } from '@/repositories/builtInTemplates';
import { examTemplateRepository } from '@/repositories/examTemplateRepository';
import type { ExamTemplate } from '@/types/examTemplate';
import { cn } from '@/utils/cn';
import { getTemplateSummary } from '@/utils/examTemplate';

interface ExamSetupDialogProps {
  open: boolean;
  defaultTemplateId?: string;
  templates?: readonly ExamTemplate[];
  onStart: (templateId: string) => void;
  onCancel: () => void;
}

interface TemplateOptionProps {
  template: ExamTemplate;
  isSelected: boolean;
  onSelect: (templateId: string) => void;
}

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

  const [selectedTemplateId, setSelectedTemplateId] =
    useState<string>(initialTemplateId);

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
            onClick={() => onStart(selectedTemplateId)}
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

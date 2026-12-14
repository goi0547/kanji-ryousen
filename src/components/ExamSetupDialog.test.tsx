import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  BUILT_IN_TEMPLATES,
  KANKEN_LEVEL_1_TEMPLATE_ID,
  KANKEN_PRE_1_TEMPLATE_ID,
} from '@/repositories/builtInTemplates';
import type { ExamTemplate } from '@/types/examTemplate';
import { ExamSetupDialog } from './ExamSetupDialog';

describe('ExamSetupDialog', () => {
  it('一級・準一級から選択し「試験を開始」で選択テンプレートIDを通知する', () => {
    const onStart = vi.fn();
    const onCancel = vi.fn();

    render(
      <ExamSetupDialog
        open
        defaultTemplateId={KANKEN_LEVEL_1_TEMPLATE_ID}
        onStart={onStart}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const level1Radio = screen.getByRole('radio', { name: /^一級/ });
    const pre1Radio = screen.getByRole('radio', { name: /^準一級/ });

    expect(level1Radio).toHaveAttribute('aria-checked', 'true');
    expect(pre1Radio).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(pre1Radio);
    expect(pre1Radio).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));
    expect(onStart).toHaveBeenCalledWith(KANKEN_PRE_1_TEMPLATE_ID);
  });

  it('カスタムテンプレートが存在する場合は一覧に表示され選択できる', () => {
    const onStart = vi.fn();
    const customTemplate: ExamTemplate = {
      version: 1,
      id: 'custom-drill-1',
      name: '自作弱点模試',
      isBuiltIn: false,
      majorSections: [
        {
          id: 'sec-1',
          label: '（一）',
          subSections: [
            {
              id: 'sec-1-main',
              questionCount: 10,
              pointsPerQuestion: 2,
              numberingStyle: 'number',
            },
          ],
        },
      ],
    };

    render(
      <ExamSetupDialog
        open
        templates={[...BUILT_IN_TEMPLATES, customTemplate]}
        onStart={onStart}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText('カスタムテンプレート')).toBeInTheDocument();
    const customRadio = screen.getByRole('radio', { name: /自作弱点模試/ });
    fireEvent.click(customRadio);
    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));

    expect(onStart).toHaveBeenCalledWith('custom-drill-1');
  });

  it('キャンセルボタンおよびEscapeキーでonCancelを呼ぶ', () => {
    const onCancel = vi.fn();

    render(
      <ExamSetupDialog open onStart={vi.fn()} onCancel={onCancel} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

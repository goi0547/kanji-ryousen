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
  it('一級・準一級で形式「本試験」と年度・回を選択し整形済みの試験名を通知する', () => {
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
    const officialRadio = screen.getByRole('radio', { name: '本試験' });
    const mockRadio = screen.getByRole('radio', { name: '模試' });

    expect(level1Radio).toHaveAttribute('aria-checked', 'true');
    expect(pre1Radio).toHaveAttribute('aria-checked', 'false');
    expect(officialRadio).toHaveAttribute('aria-checked', 'true');
    expect(mockRadio).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(pre1Radio);
    expect(pre1Radio).toHaveAttribute('aria-checked', 'true');

    // 令和5年度 第3回 → R5-3本試験
    const yearSelect = screen.getByLabelText('年度');
    const roundSelect = screen.getByLabelText('回');
    fireEvent.change(yearSelect, { target: { value: 'R5' } });
    fireEvent.change(roundSelect, { target: { value: '3' } });
    expect(screen.getByText('R5-3本試験')).toBeInTheDocument();

    // 平成30年度 第1回 → H30-1本試験
    fireEvent.change(yearSelect, { target: { value: 'H30' } });
    fireEvent.change(roundSelect, { target: { value: '1' } });
    expect(screen.getByText('H30-1本試験')).toBeInTheDocument();

    expect(screen.getByText('試験時間：60分')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'あり' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('radio', { name: 'なし' })).toHaveAttribute(
      'aria-checked',
      'false',
    );

    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));
    expect(onStart).toHaveBeenCalledWith({
      templateId: KANKEN_PRE_1_TEMPLATE_ID,
      examFormat: 'official',
      examName: 'H30-1本試験',
      timerEnabled: true,
    });
  });

  it('形式で「模試」を選ぶと自由入力の試験名と任意の回を設定でき、「第n回○○模試」として通知する', () => {
    const onStart = vi.fn();

    render(
      <ExamSetupDialog
        open
        defaultTemplateId={KANKEN_LEVEL_1_TEMPLATE_ID}
        onStart={onStart}
        onCancel={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('radio', { name: '模試' }));
    expect(screen.queryByLabelText('年度')).not.toBeInTheDocument();

    const examNameInput = screen.getByLabelText('試験名');
    const roundInput = screen.getByLabelText('回（任意）');

    // 回を未入力のままでも開始できる
    fireEvent.change(examNameInput, { target: { value: '○○模試' } });
    expect(screen.getByText('○○模試')).toBeInTheDocument();

    // 回に数字を入力すると「第n回○○模試」としてプレビュー・通知される
    fireEvent.change(roundInput, { target: { value: '3' } });
    expect(screen.getByText('第3回○○模試')).toBeInTheDocument();

    // 時間計測を「なし」に切り替え
    fireEvent.click(screen.getByRole('radio', { name: 'なし' }));
    expect(screen.getByRole('radio', { name: 'なし' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));
    expect(onStart).toHaveBeenCalledWith({
      templateId: KANKEN_LEVEL_1_TEMPLATE_ID,
      examFormat: 'mock',
      examName: '第3回○○模試',
      timerEnabled: false,
    });
  });

  it('カスタムテンプレート選択時は「形式」を表示せず、試験名と任意の回を設定できる', () => {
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
    expect(screen.getByRole('radiogroup', { name: '形式' })).toBeInTheDocument();

    const customRadio = screen.getByRole('radio', { name: /自作弱点模試/ });
    fireEvent.click(customRadio);

    expect(
      screen.queryByRole('radiogroup', { name: '形式' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('radiogroup', { name: '時間計測' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('年度')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('試験名'), {
      target: { value: '四字熟語対策' },
    });
    fireEvent.change(screen.getByLabelText('回（任意）'), {
      target: { value: '２' },
    });
    expect(screen.getByText('第2回四字熟語対策')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));

    expect(onStart).toHaveBeenCalledWith({
      templateId: 'custom-drill-1',
      examName: '第2回四字熟語対策',
      timerEnabled: false,
    });
  });

  it('試験時間が設定されたカスタムテンプレートでは時間計測のあり／なしを選択できる', () => {
    const onStart = vi.fn();
    const timedCustomTemplate: ExamTemplate = {
      version: 1,
      id: 'custom-timed-1',
      name: '20分ミニ模試',
      isBuiltIn: false,
      timeLimitSeconds: 1200,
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
        templates={[...BUILT_IN_TEMPLATES, timedCustomTemplate]}
        onStart={onStart}
        onCancel={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('radio', { name: /20分ミニ模試/ }));
    expect(
      screen.queryByRole('radiogroup', { name: '形式' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('試験時間：20分')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'あり' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));
    expect(onStart).toHaveBeenCalledWith({
      templateId: 'custom-timed-1',
      timerEnabled: true,
    });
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

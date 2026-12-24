import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
} from '@/repositories/builtInTemplates';
import { buildExamResultRecord } from '@/utils/examResult';
import { ScoreTrendView } from './ScoreTrendView';

describe('ScoreTrendView', () => {
  it('一級本試験・準一級本試験で分けて折れ線グラフとサマリーを表示し、模試は除外する', () => {
    const level1Official1 = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-10T10:00:00.000Z',
        'l1-o1',
        { examFormat: 'official', examName: 'R5-2本試験', attemptNumber: 1 },
      ),
      totalEarned: 150,
    };
    const level1Official2 = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-20T10:00:00.000Z',
        'l1-o2',
        { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 1 },
      ),
      totalEarned: 170,
    };
    const level1Mock = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-15T10:00:00.000Z',
        'l1-mock',
        { examFormat: 'mock', examName: '予想模試1', attemptNumber: 1 },
      ),
      totalEarned: 199,
    };
    const pre1Official = {
      ...buildExamResultRecord(
        KANKEN_PRE_1_TEMPLATE,
        {},
        '2026-12-18T10:00:00.000Z',
        'p1-o1',
        { examFormat: 'official', examName: 'H30-1本試験', attemptNumber: 1 },
      ),
      totalEarned: 164,
    };

    render(
      <ScoreTrendView
        records={[level1Official2, pre1Official, level1Mock, level1Official1]}
      />,
    );

    const level1Radio = screen.getByRole('radio', { name: /^一級本試験/ });
    const pre1Radio = screen.getByRole('radio', { name: /^準一級本試験/ });

    expect(level1Radio).toHaveAttribute('aria-checked', 'true');
    expect(level1Radio).toHaveTextContent('（2件）');
    expect(pre1Radio).toHaveTextContent('（1件）');

    // 一級本試験: 模試(199点)は含まれず、150点と170点の2件のみ集計される
    const stats = screen.getByRole('region', { name: '得点サマリー' });
    expect(stats).toHaveTextContent('2回');
    expect(stats).toHaveTextContent('170点');
    expect(stats).toHaveTextContent('160.0点');
    expect(
      screen.getByRole('region', { name: '一級本試験の得点推移グラフ' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('予想模試1')).not.toBeInTheDocument();
    expect(screen.getByText('R5-2本試験')).toBeInTheDocument();
    expect(screen.getByText('R5-3本試験')).toBeInTheDocument();

    // 準一級本試験へ切り替え
    fireEvent.click(pre1Radio);
    expect(pre1Radio).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getByRole('region', { name: '準一級本試験の得点推移グラフ' }),
    ).toBeInTheDocument();
    expect(screen.getByText('H30-1本試験')).toBeInTheDocument();
    expect(screen.queryByText('R5-3本試験')).not.toBeInTheDocument();
  });

  it('該当する本試験記録がない場合は案内メッセージを表示する', () => {
    render(<ScoreTrendView records={[]} />);

    expect(
      screen.getByText(/「一級本試験」の記録がまだありません/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /準一級本試験/ }));
    expect(
      screen.getByText(/「準一級本試験」の記録がまだありません/),
    ).toBeInTheDocument();
  });
});

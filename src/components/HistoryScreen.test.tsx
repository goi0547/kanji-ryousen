import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
} from '@/repositories/builtInTemplates';
import { buildExamResultRecord } from '@/utils/examResult';
import { HistoryScreen } from './HistoryScreen';

describe('HistoryScreen', () => {
  it('記録が0件の場合は空状態メッセージを表示し、トップへ戻れる', () => {
    const onReturnTop = vi.fn();
    render(
      <HistoryScreen
        records={[]}
        onDeleteRecord={vi.fn()}
        onReturnTop={onReturnTop}
      />,
    );

    expect(screen.getByText(/まだ記録がありません/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'トップへ戻る' }));
    expect(onReturnTop).toHaveBeenCalledTimes(1);
  });

  it('日時・テンプレート・試験名・回数・点数・合否・大問ごとの正誤内訳を表示できる', () => {
    const firstAttempt = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {
        'sec-1-main-q1': 'correct',
        'sec-1-main-q2': 'incorrect',
        'sec-9-2-q1': 'correct',
      },
      '2026-12-20T01:30:00.000Z',
      'rec-1',
      { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 1 },
    );

    const secondAttempt = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {
          'sec-1-main-q1': 'correct',
          'sec-9-2-q1': 'correct',
        },
        '2026-12-21T08:00:00.000Z',
        'rec-2',
        { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 2 },
      ),
      totalEarned: 168,
    };

    const pre1Record = buildExamResultRecord(
      KANKEN_PRE_1_TEMPLATE,
      {},
      '2026-12-21T09:00:00.000Z',
      'rec-3',
      { examFormat: 'mock', examName: '第1回予想模試', attemptNumber: 1 },
    );

    const onDeleteRecord = vi.fn();

    render(
      <HistoryScreen
        records={[pre1Record, secondAttempt, firstAttempt]}
        onDeleteRecord={onDeleteRecord}
        onReturnTop={vi.fn()}
      />,
    );

    expect(screen.getByText('全 3件')).toBeInTheDocument();

    const card2 = document.querySelector('[data-history-record="rec-2"]');
    expect(card2).not.toBeNull();
    const withinCard2 = within(card2 as HTMLElement);
    expect(withinCard2.getByText('一級')).toBeInTheDocument();
    expect(withinCard2.getByText('R5-3本試験')).toBeInTheDocument();
    expect(withinCard2.getByText('2回目')).toBeInTheDocument();
    expect(withinCard2.getByText('合格')).toBeInTheDocument();
    expect(card2).toHaveTextContent('168/200点');

    const card1 = document.querySelector('[data-history-record="rec-1"]');
    expect(card1).not.toBeNull();
    const withinCard1 = within(card1 as HTMLElement);
    expect(withinCard1.getByText('1回目')).toBeInTheDocument();
    expect(withinCard1.getByText('不合格')).toBeInTheDocument();

    // 初期状態では設問別チップは折りたたまれている
    expect(
      card1?.querySelector('[data-question-id="sec-1-main-q1"]'),
    ).toBeNull();

    // 「大問ごとの正誤内訳を表示」を押下すると各設問の○/×が表示される
    fireEvent.click(
      withinCard1.getByRole('button', { name: '大問ごとの正誤内訳を表示' }),
    );
    expect(
      card1?.querySelector('[data-question-id="sec-1-main-q1"]'),
    ).toHaveTextContent('1○');
    expect(
      card1?.querySelector('[data-question-id="sec-1-main-q2"]'),
    ).toHaveTextContent('2×');
    expect(
      card1?.querySelector('[data-question-id="sec-9-2-q1"]'),
    ).toHaveTextContent('ア○');

    // 再度押下で閉じられる
    fireEvent.click(
      withinCard1.getByRole('button', { name: '大問ごとの正誤内訳を閉じる' }),
    );
    expect(
      card1?.querySelector('[data-question-id="sec-1-main-q1"]'),
    ).toBeNull();

    // 削除ボタン → 「いいえ」でキャンセル、「はい」で対象IDのみ削除通知される
    fireEvent.click(withinCard2.getByRole('button', { name: '削除' }));
    const confirmDialog = screen.getByRole('dialog');
    expect(confirmDialog).toHaveTextContent('この試験の記録を削除しますか？');
    expect(confirmDialog).toHaveTextContent('一級 R5-3本試験 2回目');

    fireEvent.click(screen.getByRole('button', { name: 'いいえ' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onDeleteRecord).not.toHaveBeenCalled();

    fireEvent.click(withinCard2.getByRole('button', { name: '削除' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onDeleteRecord).toHaveBeenCalledTimes(1);
    expect(onDeleteRecord).toHaveBeenCalledWith('rec-2');

    // タブを「得点推移」へ切り替えて本試験グラフ画面を表示できる
    const listTab = screen.getByRole('tab', { name: '記録一覧' });
    const chartTab = screen.getByRole('tab', { name: '得点推移' });
    expect(listTab).toHaveAttribute('aria-selected', 'true');
    expect(chartTab).toHaveAttribute('aria-selected', 'false');

    fireEvent.click(chartTab);
    expect(chartTab).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('region', { name: '一級本試験の得点推移グラフ' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /準一級本試験/ }));
    expect(
      screen.getByText(/「準一級本試験」の記録がまだありません/),
    ).toBeInTheDocument();

    fireEvent.click(listTab);
    expect(listTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: '記録一覧' })).toBeInTheDocument();
  });
});

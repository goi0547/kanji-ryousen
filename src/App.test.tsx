import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useExamHistoryStore } from '@/stores/examHistoryStore';
import {
  ACTIVE_EXAM_STORAGE_KEY,
  useExamSessionStore,
} from '@/stores/examSessionStore';
import App from './App';

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useExamSessionStore.getState().resetSession();
    useExamHistoryStore.setState({ records: [], storageError: null });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      fillStyle: '',
      globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    } as unknown as CanvasRenderingContext2D);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('トップ画面にツール名・免責表記・「試験を解く」「記録を見る」ボタンを表示する', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: '漢字撩戦' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '試験を解く' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '記録を見る' })).toBeInTheDocument();
    expect(screen.getByText(/非公式の学習補助ツールです/)).toBeInTheDocument();
  });

  it('「試験を解く」押下で設定ウィンドウを表示し、テンプレートを選んで試験画面へ遷移する', () => {
    const { container } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('試験の設定');

    // キャンセルするとトップ画面に戻る
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '試験を解く' })).toBeInTheDocument();

    // 準一級・R5-3本試験を選択して試験を開始
    fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
    fireEvent.click(screen.getByRole('radio', { name: /準一級/ }));
    fireEvent.change(screen.getByLabelText('年度'), { target: { value: 'R5' } });
    fireEvent.change(screen.getByLabelText('回'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '試験を解く' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('手書き解答キャンバス')).toBeInTheDocument();
    expect(screen.getByText('準一級')).toBeInTheDocument();
    expect(screen.getByText('R5-3本試験')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: '設問一覧' });
    expect(within(nav).getByRole('button', { name: '（十） 問2 ア' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ペン' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '消しゴム' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '一画戻す' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'やり直す' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '全部消す' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点する' })).toBeInTheDocument();
    expect(screen.getByText(/非公式の学習補助ツールです/)).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('select-none', 'no-touch-select');
  });

  it('「採点する」押下で確認ウィンドウを表示し、「いいえ」で戻り「はい」で閲覧専用の採点画面へ遷移する', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));

    // 途中の問題（（九）問2 ア）へ移動してから「採点する」を押下
    const navDuringExam = screen.getByRole('navigation', { name: '設問一覧' });
    fireEvent.click(
      within(navDuringExam).getByRole('button', { name: '（九） 問2 ア' }),
    );
    expect(screen.getByLabelText('現在の設問')).toHaveTextContent(
      '（九） 問2 ア',
    );

    fireEvent.click(screen.getByRole('button', { name: '採点する' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('試験を終了して、自己採点へ移りますか？');

    // 「いいえ」→ ダイアログが閉じて試験画面のまま（設問位置もそのまま）
    fireEvent.click(screen.getByRole('button', { name: 'いいえ' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点する' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ペン' })).toBeInTheDocument();
    expect(screen.getByLabelText('現在の設問')).toHaveTextContent(
      '（九） 問2 ア',
    );

    // 再度「採点する」→「はい」で採点画面へ遷移し、最初の問題（（一） 1）へ自動移動する
    fireEvent.click(screen.getByRole('button', { name: '採点する' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '採点する' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ペン' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点を確定' })).toBeInTheDocument();
    expect(screen.getByLabelText('現在の設問')).toHaveTextContent('（一） 1');
    expect(screen.getByLabelText('手書き解答キャンバス')).toHaveAttribute(
      'aria-readonly',
      'true',
    );
    expect(screen.getByRole('navigation', { name: '設問一覧' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '次の問題' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '正解（○）' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '不正解（×）' })).toBeInTheDocument();
  });

  it('再読み込み時に直前が試験画面だった場合はトップ画面を経由せず試験画面を直接表示する', async () => {
    window.localStorage.setItem(
      ACTIVE_EXAM_STORAGE_KEY,
      JSON.stringify({
        state: {
          phase: 'exam',
          templateId: 'preset-kanken-1',
          currentQuestionId: 'sec-2-main-q3',
          strokesByQuestion: {},
        },
        version: 2,
      }),
    );

    await useExamSessionStore.persist.rehydrate();
    render(<App />);

    expect(screen.queryByRole('button', { name: '試験を解く' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点する' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ペン' })).toBeInTheDocument();
    expect(screen.getByText('（二） 3')).toBeInTheDocument();
  });

  it('再読み込み時に直前が採点画面だった場合はトップ画面を経由せず採点画面を直接表示する', async () => {
    window.localStorage.setItem(
      ACTIVE_EXAM_STORAGE_KEY,
      JSON.stringify({
        state: {
          phase: 'grading',
          templateId: 'preset-kanken-1',
          currentQuestionId: 'sec-9-2-q1',
          strokesByQuestion: {},
        },
        version: 2,
      }),
    );

    await useExamSessionStore.persist.rehydrate();
    render(<App />);

    expect(screen.queryByRole('button', { name: '試験を解く' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '採点する' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ペン' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点を確定' })).toBeInTheDocument();
    expect(screen.getByLabelText('現在の設問')).toHaveTextContent('（九） 問2 ア');
    expect(screen.getByLabelText('手書き解答キャンバス')).toHaveAttribute(
      'aria-readonly',
      'true',
    );
  });

  it('採点画面で「採点を確定」から確認ダイアログを経て結果画面へ遷移し、結果画面では手書き座標を保持したままトップ復帰時に破棄する', () => {
    render(<App />);

    // 試験開始（模試＋自由入力名＋回）→1画書いて採点画面へ
    fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
    fireEvent.click(screen.getByRole('radio', { name: '模試' }));
    fireEvent.change(screen.getByLabelText('試験名'), {
      target: { value: '予想模試' },
    });
    fireEvent.change(screen.getByLabelText('回（任意）'), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));
    expect(screen.getByText('第2回予想模試')).toBeInTheDocument();
    act(() => {
      useExamSessionStore.getState().addStroke({
        id: 'stroke-disposable',
        tool: 'pen',
        widthPreset: 'medium',
        points: [{ x: 0.5, y: 0.5, pressure: 0.5 }],
      });
    });
    fireEvent.click(screen.getByRole('button', { name: '採点する' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    expect(screen.getByText('第2回予想模試')).toBeInTheDocument();

    // （一）1（1点）と（四）問1 1（2点）を正解にする
    fireEvent.click(screen.getByRole('button', { name: '正解（○）' }));
    const nav = screen.getByRole('navigation', { name: '設問一覧' });
    fireEvent.click(within(nav).getByRole('button', { name: '（四） 問1 1' }));
    fireEvent.click(screen.getByRole('button', { name: '正解（○）' }));

    // 「採点を確定」押下 → 注意文付き確認ダイアログ
    fireEvent.click(screen.getByRole('button', { name: '採点を確定' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('採点を確定して結果を表示しますか？');
    expect(dialog).toHaveTextContent('未採点の問題が128問あります');
    expect(dialog).toHaveTextContent('あとから変更できません');

    // 「いいえ」→ 採点画面のまま
    fireEvent.click(screen.getByRole('button', { name: 'いいえ' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点を確定' })).toBeInTheDocument();

    // 再度「採点を確定」→「はい」で結果画面へ遷移
    fireEvent.click(screen.getByRole('button', { name: '採点を確定' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '合計得点' })).toHaveTextContent(
      '第2回予想模試',
    );
    expect(screen.getByRole('region', { name: '合計得点' })).toHaveTextContent(
      '3/200点',
    );
    expect(
      screen.getByRole('region', { name: '大問ごとの得点' }),
    ).toHaveTextContent('（一）1/30点');

    // 結果画面表示時点では結果シート出力用に手書き座標を保持し、履歴ストアには軽量レコードのみ保存されている
    expect(
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1']
        ?.strokes,
    ).toHaveLength(1);
    expect(useExamHistoryStore.getState().records).toHaveLength(1);
    expect(useExamHistoryStore.getState().records[0]?.totalEarned).toBe(3);

    // 「トップへ戻る」押下 → 手書きデータ破棄の注意文付き確認ダイアログを表示
    fireEvent.click(screen.getByRole('button', { name: 'トップへ戻る' }));
    const returnDialog = screen.getByRole('dialog');
    expect(returnDialog).toHaveTextContent('トップ画面へ戻りますか？');
    expect(returnDialog).toHaveTextContent('手書きデータは破棄されます');

    // 「いいえ」→ 結果画面に留まり手書きデータも保持されたまま
    fireEvent.click(screen.getByRole('button', { name: 'いいえ' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '合計得点' })).toBeInTheDocument();
    expect(
      useExamSessionStore.getState().historiesByQuestion['sec-1-main-q1']
        ?.strokes,
    ).toHaveLength(1);

    // 再度「トップへ戻る」→「はい」で手書き座標を破棄してトップ画面へ戻る
    fireEvent.click(screen.getByRole('button', { name: 'トップへ戻る' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '試験を解く' })).toBeInTheDocument();
    expect(useExamSessionStore.getState().historiesByQuestion).toEqual({});
    expect(window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY)).not.toContain(
      'stroke-disposable',
    );
  });

  it('時間計測「あり」で試験画面にタイマーを表示し、時間切れ時に「試験終了時間です。」から採点画面へ移動できる', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-21T09:00:00.000Z'));
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
      expect(screen.getByRole('radio', { name: 'あり' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));

      // 初期残り時間は 60:00
      const timer = screen.getByRole('timer', { name: '残り時間' });
      expect(timer).toHaveTextContent('60:00');
      expect(timer).toHaveAttribute('data-timer-warning', 'false');

      // 途中の問題へ移動し、53分59秒経過 → 残り 06:01（10%超のため通常表示）
      const nav = screen.getByRole('navigation', { name: '設問一覧' });
      fireEvent.click(within(nav).getByRole('button', { name: '（二） 1' }));

      act(() => {
        vi.setSystemTime(new Date('2026-12-21T09:53:59.000Z'));
        vi.advanceTimersByTime(250);
      });
      expect(screen.getByRole('timer', { name: '残り時間' })).toHaveTextContent(
        '06:01',
      );
      expect(screen.getByRole('timer', { name: '残り時間' })).toHaveAttribute(
        'data-timer-warning',
        'false',
      );

      // さらに1秒経過（計54分）→ 残り 06:00（残り10%以下のため警告表示）
      act(() => {
        vi.setSystemTime(new Date('2026-12-21T09:54:00.000Z'));
        vi.advanceTimersByTime(250);
      });
      expect(screen.getByRole('timer', { name: '残り時間' })).toHaveTextContent(
        '06:00',
      );
      expect(screen.getByRole('timer', { name: '残り時間' })).toHaveAttribute(
        'data-timer-warning',
        'true',
      );

      // さらに6分経過（計60分）→ 時間切れダイアログが表示される
      act(() => {
        vi.setSystemTime(new Date('2026-12-21T10:00:00.000Z'));
        vi.advanceTimersByTime(250);
      });
      const timeUpDialog = screen.getByRole('dialog');
      expect(timeUpDialog).toHaveTextContent('試験終了時間です。');
      const proceedButton = within(timeUpDialog).getByRole('button', {
        name: '採点画面へ移動',
      });

      // 採点画面へ移動するとタイマーが消え、最初の問題（（一） 1）へ自動移動する
      fireEvent.click(proceedButton);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('timer', { name: '残り時間' }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: '採点を確定' })).toBeInTheDocument();
      expect(screen.getByLabelText('現在の設問')).toHaveTextContent('（一） 1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('時間計測「なし」で開始した場合はタイマーを表示せず時間切れにならない', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-21T09:00:00.000Z'));
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
      fireEvent.click(screen.getByRole('radio', { name: 'なし' }));
      fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));

      expect(
        screen.queryByRole('timer', { name: '残り時間' }),
      ).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(120_000);
      });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: '採点する' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('同じ試験名で2回記録したあと「記録を見る」から回数（1回目・2回目）と内訳を閲覧できる', () => {
    render(<App />);

    // 1回目: 一級 R5-3本試験（（一）1 正解 → 1/200点）
    fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
    fireEvent.change(screen.getByLabelText('年度'), { target: { value: 'R5' } });
    fireEvent.change(screen.getByLabelText('回'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));
    fireEvent.click(screen.getByRole('button', { name: '採点する' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    fireEvent.click(screen.getByRole('button', { name: '正解（○）' }));
    fireEvent.click(screen.getByRole('button', { name: '採点を確定' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    expect(screen.getByRole('region', { name: '合計得点' })).toHaveTextContent(
      '1回目',
    );
    fireEvent.click(screen.getByRole('button', { name: 'トップへ戻る' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));

    // 2回目: 同じ 一級 R5-3本試験
    fireEvent.click(screen.getByRole('button', { name: '試験を解く' }));
    fireEvent.change(screen.getByLabelText('年度'), { target: { value: 'R5' } });
    fireEvent.change(screen.getByLabelText('回'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: '試験を開始' }));
    fireEvent.click(screen.getByRole('button', { name: '採点する' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    fireEvent.click(screen.getByRole('button', { name: '不正解（×）' }));
    fireEvent.click(screen.getByRole('button', { name: '採点を確定' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    expect(screen.getByRole('region', { name: '合計得点' })).toHaveTextContent(
      '2回目',
    );
    fireEvent.click(screen.getByRole('button', { name: 'トップへ戻る' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));

    // 「記録を見る」から2件の記録を閲覧
    fireEvent.click(screen.getByRole('button', { name: '記録を見る' }));
    expect(screen.getByRole('heading', { name: '過去の記録' })).toBeInTheDocument();
    expect(screen.getByText('全 2件')).toBeInTheDocument();
    expect(screen.getByText('2回目')).toBeInTheDocument();
    expect(screen.getByText('1回目')).toBeInTheDocument();

    // 内訳を展開して正誤チップを確認
    const toggleButtons = screen.getAllByRole('button', {
      name: '大問ごとの正誤内訳を表示',
    });
    expect(toggleButtons).toHaveLength(2);
    fireEvent.click(toggleButtons[0]!);
    expect(
      document.querySelector('[data-question-id="sec-1-main-q1"]'),
    ).toHaveTextContent('1×');

    // 1件目の記録（2回目）を削除確認ダイアログ経由で削除できる
    const deleteButtons = screen.getAllByRole('button', { name: '削除' });
    expect(deleteButtons).toHaveLength(2);
    fireEvent.click(deleteButtons[0]!);
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'この試験の記録を削除しますか？',
    );
    fireEvent.click(screen.getByRole('button', { name: 'いいえ' }));
    expect(screen.getByText('全 2件')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: '削除' })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));
    expect(screen.getByText('全 1件')).toBeInTheDocument();
    expect(screen.queryByText('2回目')).not.toBeInTheDocument();
    expect(screen.getByText('1回目')).toBeInTheDocument();

    // トップへ戻れる
    fireEvent.click(screen.getByRole('button', { name: 'トップへ戻る' }));
    expect(screen.getByRole('button', { name: '試験を解く' })).toBeInTheDocument();
  });

  it('再読み込み時に直前が「記録を見る」画面だった場合はトップ画面を経由せず記録画面と展開状態を直接復元する', async () => {
    const savedRecord = {
      version: 1,
      id: 'rec-reload-1',
      templateId: 'preset-kanken-1',
      templateName: '一級',
      examFormat: 'official' as const,
      examName: 'R5-3本試験',
      attemptNumber: 1,
      completedAt: '2026-12-24T08:00:00.000Z',
      totalEarned: 1,
      totalMax: 200,
      passingScore: 160,
      totalQuestions: 130,
      correctCount: 1,
      incorrectCount: 0,
      ungradedCount: 129,
      majorSections: [
        {
          majorSectionId: 'sec-1',
          label: '（一）',
          earned: 1,
          max: 30,
          subSections: [
            { subSectionId: 'sec-1-main', earned: 1, max: 30 },
          ],
        },
      ],
      gradesByQuestion: { 'sec-1-main-q1': 'correct' as const },
    };
    useExamHistoryStore.setState({ records: [savedRecord], storageError: null });

    window.localStorage.setItem(
      ACTIVE_EXAM_STORAGE_KEY,
      JSON.stringify({
        state: {
          phase: 'history',
          templateId: 'preset-kanken-1',
          currentQuestionId: 'sec-1-main-q1',
          expandedHistoryRecordIds: ['rec-reload-1'],
          strokesByQuestion: {},
        },
        version: 2,
      }),
    );

    await useExamSessionStore.persist.rehydrate();
    render(<App />);

    expect(
      screen.queryByRole('button', { name: '試験を解く' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '過去の記録' })).toBeInTheDocument();
    expect(screen.getByText('R5-3本試験')).toBeInTheDocument();
    expect(
      document.querySelector('[data-question-id="sec-1-main-q1"]'),
    ).toHaveTextContent('1○');

    // 「得点推移」タブへ切り替え・再読み込みで同じタブと種別を復元できる
    fireEvent.click(screen.getByRole('tab', { name: '得点推移' }));
    expect(
      screen.getByRole('region', { name: '一級本試験の得点推移グラフ' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /準一級本試験/ }));
    expect(
      screen.getByText(/「準一級本試験」の記録がまだありません/),
    ).toBeInTheDocument();
  });
});

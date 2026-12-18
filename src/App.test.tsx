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

  it('トップ画面にツール名・免責表記・「試験を解く」ボタンを表示する', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: '漢字撩戦' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '試験を解く' })).toBeInTheDocument();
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
    fireEvent.click(screen.getByRole('button', { name: '採点する' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('試験を終了して、自己採点へ移りますか？');

    // 「いいえ」→ ダイアログが閉じて試験画面のまま
    fireEvent.click(screen.getByRole('button', { name: 'いいえ' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点する' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ペン' })).toBeInTheDocument();

    // 再度「採点する」→「はい」で採点画面へ遷移
    fireEvent.click(screen.getByRole('button', { name: '採点する' }));
    fireEvent.click(screen.getByRole('button', { name: 'はい' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '採点する' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ペン' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '採点を確定' })).toBeInTheDocument();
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
});

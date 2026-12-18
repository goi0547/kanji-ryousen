import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KANKEN_LEVEL_1_TEMPLATE } from '@/repositories/builtInTemplates';
import { buildExamResultRecord } from '@/utils/examResult';
import * as imageExport from '@/utils/imageExport';
import * as resultSheetCanvas from '@/utils/resultSheetCanvas';
import { ResultScreen } from './ResultScreen';

describe('ResultScreen', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('合計点・得点率・各大問および小問の点数を表示し、トップへ戻れる', () => {
    const onReturnTop = vi.fn();
    const record = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {
        'sec-1-main-q1': 'correct', // 1点
        'sec-1-main-q2': 'incorrect',
        'sec-4-1-q1': 'correct', // 2点
        'sec-4-2-q1': 'correct', // 2点
        'sec-9-2-q1': 'correct', // 1点
      },
      '2026-12-11T15:35:00.000Z',
      'res-display-1',
      { examFormat: 'official', examName: 'R5-3本試験' },
    );

    render(<ResultScreen record={record} onReturnTop={onReturnTop} />);

    const totalSection = screen.getByRole('region', { name: '合計得点' });
    expect(totalSection).toHaveTextContent('一級');
    expect(totalSection).toHaveTextContent('R5-3本試験');
    expect(totalSection).toHaveTextContent('6/200点');
    expect(totalSection).toHaveTextContent('得点率 3.0%');
    expect(totalSection).toHaveTextContent('不合格');
    expect(totalSection).toHaveTextContent('合格点 160点（あと154点）');
    expect(totalSection).toHaveTextContent('正解 4問');
    expect(totalSection).toHaveTextContent('不正解 1問');
    expect(totalSection).toHaveTextContent('未採点 125問');

    const majorSection = screen.getByRole('region', { name: '大問ごとの得点' });
    expect(
      majorSection.querySelector('[data-result-section="sec-1"]'),
    ).toHaveTextContent('（一）1/30点');
    expect(
      majorSection.querySelector('[data-result-section="sec-4"]'),
    ).toHaveTextContent('（四）4/30点');
    expect(
      majorSection.querySelector('[data-result-subsection="sec-4-1"]'),
    ).toHaveTextContent('問12/20');
    expect(
      majorSection.querySelector('[data-result-subsection="sec-4-2"]'),
    ).toHaveTextContent('問22/10');
    expect(
      majorSection.querySelector('[data-result-subsection="sec-9-2"]'),
    ).toHaveTextContent('問21/10');

    // 各設問の正誤（○ / × / 未採点 -）が横並びチップで表示されること
    const q1Chip = majorSection.querySelector('[data-question-id="sec-1-main-q1"]');
    expect(q1Chip).toHaveAttribute('data-question-grade', 'correct');
    expect(q1Chip).toHaveTextContent('1○');

    const q2Chip = majorSection.querySelector('[data-question-id="sec-1-main-q2"]');
    expect(q2Chip).toHaveAttribute('data-question-grade', 'incorrect');
    expect(q2Chip).toHaveTextContent('2×');

    const q3Chip = majorSection.querySelector('[data-question-id="sec-1-main-q3"]');
    expect(q3Chip).toHaveAttribute('data-question-grade', 'ungraded');
    expect(q3Chip).toHaveTextContent('3-');

    const q9KatakanaChip = majorSection.querySelector(
      '[data-question-id="sec-9-2-q1"]',
    );
    expect(q9KatakanaChip).toHaveAttribute('data-question-grade', 'correct');
    expect(q9KatakanaChip).toHaveTextContent('ア○');

    fireEvent.click(screen.getByRole('button', { name: 'トップへ戻る' }));
    expect(onReturnTop).toHaveBeenCalledTimes(1);
  });

  it('合格点に達している場合は「合格」を表示し、合格点未設定の場合は合否を表示しない', () => {
    const passedRecord = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-11T16:10:00.000Z',
        'res-pass',
      ),
      totalEarned: 160,
    };

    const { rerender } = render(
      <ResultScreen record={passedRecord} onReturnTop={vi.fn()} />,
    );
    const totalSection = screen.getByRole('region', { name: '合計得点' });
    expect(totalSection).toHaveTextContent('合格');
    expect(totalSection).toHaveTextContent('合格点 160点');
    expect(totalSection).not.toHaveTextContent('不合格');
    expect(totalSection).not.toHaveTextContent('あと');

    const noPassScoreRecord = {
      ...passedRecord,
      passingScore: undefined,
    };
    rerender(<ResultScreen record={noPassScoreRecord} onReturnTop={vi.fn()} />);
    expect(totalSection).not.toHaveTextContent('合格');
    expect(totalSection).not.toHaveTextContent('不合格');
  });

  it('結果シートのPNG保存・プレビュー表示・対応環境での共有ボタンが動作する', async () => {
    const fakeBlob = new Blob(['fake-png'], { type: 'image/png' });
    const generateSpy = vi
      .spyOn(resultSheetCanvas, 'generateExamSheetPng')
      .mockResolvedValue({
        blob: fakeBlob,
        fileName: '漢字撩戦_一級_20261214_1645.png',
      });
    const downloadSpy = vi
      .spyOn(imageExport, 'downloadPngBlob')
      .mockImplementation(() => {});
    vi.spyOn(imageExport, 'canSharePngFile').mockReturnValue(true);
    const shareSpy = vi
      .spyOn(imageExport, 'sharePngBlob')
      .mockResolvedValue('shared');
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const record = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      { 'sec-1-main-q1': 'correct' },
      '2026-12-14T07:45:00.000Z',
      'res-export-1',
    );

    render(
      <ResultScreen
        record={record}
        strokesByQuestion={{
          'sec-1-main-q1': [
            {
              id: 'stroke-1',
              tool: 'pen',
              widthPreset: 'medium',
              points: [{ x: 0.5, y: 0.5, pressure: 0.5 }],
            },
          ],
        }}
        onReturnTop={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '結果シートをPNG保存' }));

    await waitFor(() => {
      expect(screen.getByAltText('結果シートプレビュー')).toHaveAttribute(
        'src',
        'blob:preview-url',
      );
    });

    expect(generateSpy).toHaveBeenCalledTimes(1);
    expect(downloadSpy).toHaveBeenCalledWith(
      fakeBlob,
      '漢字撩戦_一級_20261214_1645.png',
    );

    const shareButton = screen.getByRole('button', { name: '画像を共有' });
    fireEvent.click(shareButton);
    await waitFor(() => {
      expect(shareSpy).toHaveBeenCalledTimes(1);
    });

    const printSpy = vi
      .spyOn(imageExport, 'printPngBlob')
      .mockResolvedValue(undefined);
    fireEvent.click(screen.getByRole('button', { name: '印刷する' }));
    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledWith(
        fakeBlob,
        '漢字撩戦 一級 採点結果シート',
      );
    });
    // すでに生成済みのPNGを流用するため再生成は走らない
    expect(generateSpy).toHaveBeenCalledTimes(1);
  });
});

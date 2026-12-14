import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canSharePngFile,
  downloadPngBlob,
  printPngBlob,
  sharePngBlob,
} from './imageExport';

describe('imageExport utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downloadPngBlobは一時的なaタグ経由でPNGダウンロードを開始する', () => {
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:test-sheet');
    const revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    vi.useFakeTimers();
    try {
      const blob = new Blob(['png-bytes'], { type: 'image/png' });
      downloadPngBlob(blob, '漢字撩戦_一級.png');

      expect(createObjectURL).toHaveBeenCalledWith(blob);
      expect(clickSpy).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1000);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-sheet');
    } finally {
      vi.useRealTimers();
    }
  });

  it('Web Share API非対応環境ではcanSharePngFileがfalse、sharePngBlobがunsupportedを返す', async () => {
    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    expect(canSharePngFile(blob, 'test.png')).toBe(false);
    await expect(sharePngBlob(blob, 'test.png', '漢字撩戦')).resolves.toBe(
      'unsupported',
    );
  });

  it('Web Share API対応環境でファイル共有とキャンセルを正しく扱う', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);

    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
    });
    Object.defineProperty(navigator, 'canShare', {
      value: canShareMock,
      configurable: true,
    });

    try {
      const blob = new Blob(['png-bytes'], { type: 'image/png' });
      expect(canSharePngFile(blob, 'sheet.png')).toBe(true);
      await expect(sharePngBlob(blob, 'sheet.png', '漢字撩戦')).resolves.toBe(
        'shared',
      );
      expect(shareMock).toHaveBeenCalledTimes(1);

      shareMock.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));
      await expect(sharePngBlob(blob, 'sheet.png', '漢字撩戦')).resolves.toBe(
        'cancelled',
      );
    } finally {
      Object.defineProperty(navigator, 'share', {
        value: undefined,
        configurable: true,
      });
      Object.defineProperty(navigator, 'canShare', {
        value: undefined,
        configurable: true,
      });
    }
  });

  it('printPngBlobは印刷専用コンテナを配置してwindow.printを呼び、afterprintで片付ける', async () => {
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:print-sheet');
    const revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const printSpy = vi
      .spyOn(window, 'print')
      .mockImplementation(() => {});

    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    const printPromise = printPngBlob(blob, 'テスト印刷シート');

    const printContainer = document.querySelector('.print-sheet-root');
    const img = printContainer?.querySelector('img');
    expect(img).toHaveAttribute('src', 'blob:print-sheet');
    img?.dispatchEvent(new Event('load'));

    await printPromise;

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.body).toHaveClass('printing-sheet');

    // afterprint イベントでDOM・クラス・ObjectURLをクリーンアップ
    window.dispatchEvent(new Event('afterprint'));
    expect(document.body).not.toHaveClass('printing-sheet');
    expect(document.querySelector('.print-sheet-root')).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:print-sheet');
  });
});

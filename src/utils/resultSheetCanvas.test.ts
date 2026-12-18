import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KANKEN_LEVEL_1_TEMPLATE } from '@/repositories/builtInTemplates';
import { buildExamResultRecord } from '@/utils/examResult';
import {
  A4_LANDSCAPE_HEIGHT,
  A4_LANDSCAPE_WIDTH,
} from './resultSheetLayout';
import {
  createResultSheetFileName,
  renderExamSheetToCanvas,
} from './resultSheetCanvas';

function createMockContext() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
    setTransform: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 14 })),
  };
}

describe('resultSheetCanvas', () => {
  let mainCtx: ReturnType<typeof createMockContext>;
  let scratchCtx: ReturnType<typeof createMockContext>;

  beforeEach(() => {
    mainCtx = createMockContext();
    scratchCtx = createMockContext();
    let callCount = 0;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      callCount += 1;
      return (callCount === 1
        ? mainCtx
        : scratchCtx) as unknown as CanvasRenderingContext2D;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('A4横サイズで結果シートを描画し、手書きストロークを別レイヤー経由で合成する', () => {
    const canvas = document.createElement('canvas');
    const record = buildExamResultRecord(
      KANKEN_LEVEL_1_TEMPLATE,
      {
        'sec-1-main-q1': 'correct',
        'sec-1-main-q2': 'incorrect',
      },
      '2026-12-14T07:45:00.000Z',
      'res-sheet-1',
      { examFormat: 'official', examName: 'R5-3本試験' },
    );

    renderExamSheetToCanvas(canvas, {
      template: KANKEN_LEVEL_1_TEMPLATE,
      mode: 'result',
      record,
      strokesByQuestion: {
        'sec-1-main-q1': [
          {
            id: 's1',
            tool: 'pen',
            widthPreset: 'medium',
            points: [
              { x: 0.2, y: 0.2, pressure: 0.5 },
              { x: 0.8, y: 0.8, pressure: 0.6 },
            ],
          },
          {
            id: 's2',
            tool: 'eraser',
            widthPreset: 'thin',
            points: [
              { x: 0.4, y: 0.4, pressure: 0.5 },
              { x: 0.5, y: 0.5, pressure: 0.5 },
            ],
          },
        ],
      },
    });

    expect(canvas.width).toBe(A4_LANDSCAPE_WIDTH);
    expect(canvas.height).toBe(A4_LANDSCAPE_HEIGHT);

    // 記入済み1問分が透明オフスクリーン層から合成されていること
    expect(scratchCtx.clearRect).toHaveBeenCalledTimes(1);
    expect(mainCtx.drawImage).toHaveBeenCalledTimes(1);

    // タイトル・試験名・免責表記・正誤記号が描画されていること
    const drawnTexts = mainCtx.fillText.mock.calls.map((call) => String(call[0]));
    expect(drawnTexts).toContain('漢字撩戦');
    expect(drawnTexts).toContain('R5-3本試験');
    expect(drawnTexts).toContain('○');
    expect(drawnTexts).toContain('×');
    expect(
      drawnTexts.some((text) => text.includes('非公式学習補助ツール')),
    ).toBe(true);
  });

  it('blankモードでは手書きストロークや正誤を描画せず空の解答用紙を描画できる', () => {
    const canvas = document.createElement('canvas');

    renderExamSheetToCanvas(canvas, {
      template: KANKEN_LEVEL_1_TEMPLATE,
      mode: 'blank',
    });

    expect(mainCtx.drawImage).not.toHaveBeenCalled();
    const drawnTexts = mainCtx.fillText.mock.calls.map((call) => String(call[0]));
    expect(drawnTexts).toContain('解答用紙');
    expect(drawnTexts).not.toContain('○');
    expect(drawnTexts).not.toContain('×');
  });

  it('テンプレート名・試験名・日時からPNGファイル名を生成する', () => {
    const fileName = createResultSheetFileName(
      '一級',
      '2026-12-14T07:45:00.000Z',
    );
    expect(fileName).toMatch(/^漢字撩戦_一級_\d{8}_\d{4}\.png$/);

    const namedFileName = createResultSheetFileName(
      '一級',
      '2026-12-14T07:45:00.000Z',
      'R5-3本試験',
    );
    expect(namedFileName).toMatch(/^漢字撩戦_一級_R5-3本試験_\d{8}_\d{4}\.png$/);
  });
});

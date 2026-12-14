import { describe, expect, it } from 'vitest';
import {
  KANKEN_LEVEL_1_TEMPLATE,
  KANKEN_PRE_1_TEMPLATE,
} from '@/repositories/builtInTemplates';
import {
  A4_LANDSCAPE_HEIGHT,
  A4_LANDSCAPE_WIDTH,
  computeResultSheetLayout,
} from './resultSheetLayout';

describe('resultSheetLayout', () => {
  it('一級テンプレートの全130問をA4横1枚に収め、右から左へ配置する', () => {
    const layout = computeResultSheetLayout(KANKEN_LEVEL_1_TEMPLATE);

    expect(layout.sheetWidth).toBe(A4_LANDSCAPE_WIDTH);
    expect(layout.sheetHeight).toBe(A4_LANDSCAPE_HEIGHT);
    expect(layout.cellHeight).toBe(layout.cellWidth * 2);
    expect(layout.cellWidth).toBeGreaterThanOrEqual(70);

    const allCells = layout.chunks.flatMap((chunk) => chunk.cells);
    expect(allCells).toHaveLength(130);

    // すべてのセルがシート本体領域内に収まっていること
    for (const cell of allCells) {
      expect(cell.outerRect.x).toBeGreaterThanOrEqual(layout.bodyRect.x - 1);
      expect(cell.outerRect.x + cell.outerRect.width).toBeLessThanOrEqual(
        layout.bodyRect.x + layout.bodyRect.width + 1,
      );
      expect(cell.outerRect.y).toBeGreaterThanOrEqual(layout.bodyRect.y - 1);
      expect(cell.outerRect.y + cell.outerRect.height).toBeLessThanOrEqual(
        layout.bodyRect.y + layout.bodyRect.height + 1,
      );
    }

    // 右→左配置の検証: （一）1 は （一）2 より右側にある
    const q1 = allCells.find((c) => c.question.id === 'sec-1-main-q1');
    const q2 = allCells.find((c) => c.question.id === 'sec-1-main-q2');
    expect(q1).toBeDefined();
    expect(q2).toBeDefined();
    expect(q1!.outerRect.x).toBeGreaterThan(q2!.outerRect.x);

    // 同じ行に並ぶ大問も右→左: （二）は（三）より右側にある
    const sec2Chunk = layout.chunks.find((c) => c.majorSectionId === 'sec-2');
    const sec3Chunk = layout.chunks.find((c) => c.majorSectionId === 'sec-3');
    expect(sec2Chunk).toBeDefined();
    expect(sec3Chunk).toBeDefined();
    expect(sec2Chunk!.boundsRect.x).toBeGreaterThan(sec3Chunk!.boundsRect.x);

    // 小問も右→左: （九）問1 は （九）問2 より右側にある
    const sec9Chunk = layout.chunks.find((c) => c.majorSectionId === 'sec-9');
    const sub1 = sec9Chunk?.subHeaders.find((s) => s.subSectionId === 'sec-9-1');
    const sub2 = sec9Chunk?.subHeaders.find((s) => s.subSectionId === 'sec-9-2');
    expect(sub1).toBeDefined();
    expect(sub2).toBeDefined();
    expect(sub1!.rect.x).toBeGreaterThan(sub2!.rect.x);
  });

  it('準一級テンプレートの全130問も大問を分断せずA4横1枚に収まる', () => {
    const layout = computeResultSheetLayout(KANKEN_PRE_1_TEMPLATE);
    const allCells = layout.chunks.flatMap((chunk) => chunk.cells);

    expect(allCells).toHaveLength(130);
    expect(layout.chunks.every((chunk) => !chunk.isContinuation)).toBe(true);
    expect(layout.cellWidth).toBeGreaterThanOrEqual(70);
  });
});

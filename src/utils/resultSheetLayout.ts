import type { ExamQuestion, ExamTemplate } from '@/types/examTemplate';
import { expandTemplateQuestions } from '@/utils/examTemplate';

export const A4_LANDSCAPE_WIDTH = 2480;
export const A4_LANDSCAPE_HEIGHT = 1754;

export const SHEET_PADDING_X = 64;
export const SHEET_PADDING_Y = 54;
export const SHEET_HEADER_HEIGHT = 148;
export const SHEET_FOOTER_HEIGHT = 34;
export const SHEET_BODY_TOP = SHEET_PADDING_Y + SHEET_HEADER_HEIGHT + 18;
export const SHEET_BODY_BOTTOM =
  A4_LANDSCAPE_HEIGHT - SHEET_PADDING_Y - SHEET_FOOTER_HEIGHT - 12;
export const SHEET_BODY_WIDTH = A4_LANDSCAPE_WIDTH - SHEET_PADDING_X * 2;
export const SHEET_BODY_HEIGHT = SHEET_BODY_BOTTOM - SHEET_BODY_TOP;

const SECTION_HEADER_HEIGHT = 30;
const SUB_HEADER_HEIGHT = 24;
const CELL_LABEL_HEIGHT = 26;
const SECTION_GAP_X = 24;
const SUB_SECTION_GAP_X = 8;
const ROW_GAP_Y = 22;
const MAX_CELL_WIDTH = 128;

export interface SheetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SheetSubSectionHeaderBox {
  subSectionId: string;
  label: string;
  rect: SheetRect;
}

export interface SheetQuestionCell {
  question: ExamQuestion;
  outerRect: SheetRect;
  labelRect: SheetRect;
  canvasRect: SheetRect;
}

export interface SheetSectionChunk {
  majorSectionId: string;
  majorSectionLabel: string;
  isContinuation: boolean;
  headerRect: SheetRect;
  boundsRect: SheetRect;
  subHeaders: SheetSubSectionHeaderBox[];
  cells: SheetQuestionCell[];
}

export interface ResultSheetLayout {
  sheetWidth: number;
  sheetHeight: number;
  bodyRect: SheetRect;
  cellWidth: number;
  cellHeight: number;
  rowCount: number;
  chunks: SheetSectionChunk[];
}

interface RawMajorChunk {
  majorSectionId: string;
  majorSectionLabel: string;
  isContinuation: boolean;
  hasSubLabels: boolean;
  questions: ExamQuestion[];
  subGapCount: number;
}

interface PackedRow {
  chunks: RawMajorChunk[];
  hasSubLabels: boolean;
  totalQuestions: number;
  totalSubGaps: number;
}

function splitMajorSectionToChunks(
  majorSectionId: string,
  majorSectionLabel: string,
  questions: ExamQuestion[],
  maxCols: number,
): RawMajorChunk[] {
  const hasSubLabels = questions.some((q) => q.subSectionLabel !== undefined);
  const chunks: RawMajorChunk[] = [];

  for (let offset = 0; offset < questions.length; offset += maxCols) {
    const slice = questions.slice(offset, offset + maxCols);
    let subGapCount = 0;
    for (let i = 1; i < slice.length; i += 1) {
      if (slice[i]?.subSectionId !== slice[i - 1]?.subSectionId) {
        subGapCount += 1;
      }
    }

    chunks.push({
      majorSectionId,
      majorSectionLabel,
      isContinuation: offset > 0,
      hasSubLabels: slice.some((q) => q.subSectionLabel !== undefined) && hasSubLabels,
      questions: slice,
      subGapCount,
    });
  }

  return chunks;
}

function packRowsForCapacity(
  majorGroups: ReadonlyArray<{
    majorSectionId: string;
    majorSectionLabel: string;
    questions: ExamQuestion[];
  }>,
  maxCols: number,
): { rows: PackedRow[]; splitCount: number } {
  const rows: PackedRow[] = [];
  let splitCount = 0;

  let currentRow: PackedRow = {
    chunks: [],
    hasSubLabels: false,
    totalQuestions: 0,
    totalSubGaps: 0,
  };

  const pushCurrentRow = () => {
    if (currentRow.chunks.length > 0) {
      rows.push(currentRow);
      currentRow = {
        chunks: [],
        hasSubLabels: false,
        totalQuestions: 0,
        totalSubGaps: 0,
      };
    }
  };

  for (const group of majorGroups) {
    const chunks = splitMajorSectionToChunks(
      group.majorSectionId,
      group.majorSectionLabel,
      group.questions,
      maxCols,
    );
    if (chunks.length > 1) {
      splitCount += chunks.length - 1;
    }

    for (const chunk of chunks) {
      const fitsInCurrentRow =
        currentRow.chunks.length === 0 ||
        currentRow.totalQuestions + chunk.questions.length <= maxCols;

      if (!fitsInCurrentRow) {
        pushCurrentRow();
      }

      currentRow.chunks.push(chunk);
      currentRow.totalQuestions += chunk.questions.length;
      currentRow.totalSubGaps += chunk.subGapCount;
      if (chunk.hasSubLabels) {
        currentRow.hasSubLabels = true;
      }
    }
  }

  pushCurrentRow();
  return { rows, splitCount };
}

function evaluateCandidateCellWidth(rows: readonly PackedRow[]): number {
  if (rows.length === 0) {
    return MAX_CELL_WIDTH;
  }

  let maxHorizCellWidth = MAX_CELL_WIDTH;
  let totalFixedHeight = (rows.length - 1) * ROW_GAP_Y;

  for (const row of rows) {
    const sectionGaps = Math.max(0, row.chunks.length - 1) * SECTION_GAP_X;
    const subGaps = row.totalSubGaps * SUB_SECTION_GAP_X;
    const availableWidth = SHEET_BODY_WIDTH - sectionGaps - subGaps;
    const rowMaxCellWidth =
      row.totalQuestions > 0 ? availableWidth / row.totalQuestions : MAX_CELL_WIDTH;
    maxHorizCellWidth = Math.min(maxHorizCellWidth, rowMaxCellWidth);

    totalFixedHeight +=
      SECTION_HEADER_HEIGHT +
      (row.hasSubLabels ? SUB_HEADER_HEIGHT : 0) +
      CELL_LABEL_HEIGHT;
  }

  const availableCanvasHeight = Math.max(0, SHEET_BODY_HEIGHT - totalFixedHeight);
  const maxVertCellWidth = availableCanvasHeight / (rows.length * 2);

  return Math.max(12, Math.min(MAX_CELL_WIDTH, maxHorizCellWidth, maxVertCellWidth));
}

export function computeResultSheetLayout(
  template: ExamTemplate,
): ResultSheetLayout {
  const expanded = expandTemplateQuestions(template);
  const majorGroupMap = new Map<
    string,
    {
      majorSectionId: string;
      majorSectionLabel: string;
      questions: ExamQuestion[];
    }
  >();

  for (const question of expanded) {
    const existing = majorGroupMap.get(question.majorSectionId);
    if (existing) {
      existing.questions.push(question);
    } else {
      majorGroupMap.set(question.majorSectionId, {
        majorSectionId: question.majorSectionId,
        majorSectionLabel: question.majorSectionLabel,
        questions: [question],
      });
    }
  }

  const majorGroups = Array.from(majorGroupMap.values());
  const maxSingleMajor = majorGroups.reduce(
    (max, group) => Math.max(max, group.questions.length),
    1,
  );
  const upperCandidateCols = Math.min(45, Math.max(30, maxSingleMajor));

  let bestRows: PackedRow[] = [];
  let bestCellWidth = 0;
  let bestScore = -Infinity;

  for (let maxCols = 8; maxCols <= upperCandidateCols; maxCols += 1) {
    const { rows, splitCount } = packRowsForCapacity(majorGroups, maxCols);
    const cellWidth = evaluateCandidateCellWidth(rows);
    // 大問を途中で分断しない配置を優先しつつ、1マスのサイズを最大化する
    const splitPenalty = splitCount * 8;
    const score = cellWidth - splitPenalty;

    if (score > bestScore) {
      bestScore = score;
      bestCellWidth = cellWidth;
      bestRows = rows;
    }
  }

  const cellWidth = Math.floor(bestCellWidth);
  const cellHeight = cellWidth * 2;
  const positionedChunks: SheetSectionChunk[] = [];

  const totalContentHeight =
    bestRows.reduce(
      (sum, row) =>
        sum +
        SECTION_HEADER_HEIGHT +
        (row.hasSubLabels ? SUB_HEADER_HEIGHT : 0) +
        CELL_LABEL_HEIGHT +
        cellHeight,
      0,
    ) +
    Math.max(0, bestRows.length - 1) * ROW_GAP_Y;

  let currentY =
    SHEET_BODY_TOP + Math.max(0, Math.floor((SHEET_BODY_HEIGHT - totalContentHeight) / 2));

  const rightEdgeX = A4_LANDSCAPE_WIDTH - SHEET_PADDING_X;

  for (const row of bestRows) {
    const rowHeaderHeight =
      SECTION_HEADER_HEIGHT + (row.hasSubLabels ? SUB_HEADER_HEIGHT : 0);
    const rowTotalHeight = rowHeaderHeight + CELL_LABEL_HEIGHT + cellHeight;

    // 右→左（B案）: 大問（一）を右端から左方向へ順に配置
    let cursorRightX = rightEdgeX;

    for (const chunk of row.chunks) {
      const chunkWidth =
        chunk.questions.length * cellWidth + chunk.subGapCount * SUB_SECTION_GAP_X;
      const chunkLeftX = cursorRightX - chunkWidth;

      const headerRect: SheetRect = {
        x: chunkLeftX,
        y: currentY,
        width: chunkWidth,
        height: SECTION_HEADER_HEIGHT,
      };

      const cellTopY = currentY + rowHeaderHeight;
      const cells: SheetQuestionCell[] = [];
      const subBounds = new Map<
        string,
        { label: string; minX: number; maxX: number }
      >();

      let qCursorRightX = cursorRightX;

      chunk.questions.forEach((question, index) => {
        if (index > 0) {
          const prev = chunk.questions[index - 1];
          if (prev && prev.subSectionId !== question.subSectionId) {
            qCursorRightX -= SUB_SECTION_GAP_X;
          }
        }

        const cellX = qCursorRightX - cellWidth;
        const outerRect: SheetRect = {
          x: cellX,
          y: cellTopY,
          width: cellWidth,
          height: CELL_LABEL_HEIGHT + cellHeight,
        };
        const labelRect: SheetRect = {
          x: cellX,
          y: cellTopY,
          width: cellWidth,
          height: CELL_LABEL_HEIGHT,
        };
        const canvasRect: SheetRect = {
          x: cellX,
          y: cellTopY + CELL_LABEL_HEIGHT,
          width: cellWidth,
          height: cellHeight,
        };

        cells.push({
          question,
          outerRect,
          labelRect,
          canvasRect,
        });

        if (question.subSectionLabel) {
          const existing = subBounds.get(question.subSectionId);
          if (existing) {
            existing.minX = Math.min(existing.minX, cellX);
            existing.maxX = Math.max(existing.maxX, cellX + cellWidth);
          } else {
            subBounds.set(question.subSectionId, {
              label: question.subSectionLabel,
              minX: cellX,
              maxX: cellX + cellWidth,
            });
          }
        }

        qCursorRightX = cellX;
      });

      const subHeaders: SheetSubSectionHeaderBox[] = Array.from(
        subBounds.entries(),
      ).map(([subSectionId, bounds]) => ({
        subSectionId,
        label: bounds.label,
        rect: {
          x: bounds.minX,
          y: currentY + SECTION_HEADER_HEIGHT,
          width: bounds.maxX - bounds.minX,
          height: SUB_HEADER_HEIGHT,
        },
      }));

      positionedChunks.push({
        majorSectionId: chunk.majorSectionId,
        majorSectionLabel: chunk.majorSectionLabel,
        isContinuation: chunk.isContinuation,
        headerRect,
        boundsRect: {
          x: chunkLeftX,
          y: currentY,
          width: chunkWidth,
          height: rowTotalHeight,
        },
        subHeaders,
        cells,
      });

      cursorRightX = chunkLeftX - SECTION_GAP_X;
    }

    currentY += rowTotalHeight + ROW_GAP_Y;
  }

  return {
    sheetWidth: A4_LANDSCAPE_WIDTH,
    sheetHeight: A4_LANDSCAPE_HEIGHT,
    bodyRect: {
      x: SHEET_PADDING_X,
      y: SHEET_BODY_TOP,
      width: SHEET_BODY_WIDTH,
      height: SHEET_BODY_HEIGHT,
    },
    cellWidth,
    cellHeight,
    rowCount: bestRows.length,
    chunks: positionedChunks,
  };
}

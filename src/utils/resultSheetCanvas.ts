import type { ExamResultRecord } from '@/types/examResult';
import type { ExamTemplate } from '@/types/examTemplate';
import type { Stroke } from '@/types/handwriting';
import {
  calculateScorePercentage,
  evaluatePassStatus,
  formatCompletedAt,
} from '@/utils/examResult';
import { sanitizeExamName } from '@/utils/examMetadata';
import { drawStrokeOnContext } from '@/utils/handwriting';
import {
  A4_LANDSCAPE_HEIGHT,
  A4_LANDSCAPE_WIDTH,
  computeResultSheetLayout,
  SHEET_FOOTER_HEIGHT,
  SHEET_HEADER_HEIGHT,
  SHEET_PADDING_X,
  SHEET_PADDING_Y,
} from '@/utils/resultSheetLayout';
import {
  calculateExamScores,
  formatScoreFraction,
} from '@/utils/scoring';

export type ExamSheetMode = 'result' | 'blank';

export interface RenderExamSheetOptions {
  template: ExamTemplate;
  mode?: ExamSheetMode;
  record?: ExamResultRecord;
  examName?: string;
  strokesByQuestion?: Readonly<Record<string, readonly Stroke[]>>;
}

const MINCHO_FONT_FAMILY =
  '"Hiragino Mincho ProN", "Hiragino Mincho Pro", "Yu Mincho", "YuMincho", "BIZ UDPMincho", "MS PMincho", Georgia, serif';

const DISCLAIMER_TEXT =
  '本シートは個人開発の非公式学習補助ツール「漢字撩戦」で作成したものです。日本漢字能力検定協会とは一切関係ありません。';

const COLOR = {
  paper: '#ffffff',
  ink: '#171717',
  muted: '#525252',
  subtleBorder: '#a3a3a3',
  lightBorder: '#d4d4d4',
  sectionBg: '#f5f5f5',
  subSectionBg: '#fafafa',
  correctText: '#dc2626',
  correctBg: '#fef2f2',
  correctBorder: '#f87171',
  incorrectText: '#1d4ed8',
  incorrectBg: '#eff6ff',
  incorrectBorder: '#60a5fa',
} as const;

function setFont(
  ctx: CanvasRenderingContext2D,
  sizePx: number,
  weight: 'normal' | 'bold' = 'normal',
): void {
  ctx.font = `${weight} ${sizePx}px ${MINCHO_FONT_FAMILY}`;
}

export function createResultSheetFileName(
  templateName: string,
  completedAt: string,
  examName?: string,
): string {
  const safeTemplateName =
    templateName.replace(/[\\/:*?"<>|\s]+/g, '_').trim() || 'exam';
  const safeExamName = examName
    ? examName.replace(/[\\/:*?"<>|\s]+/g, '_').trim()
    : '';
  const namePart = safeExamName
    ? `${safeTemplateName}_${safeExamName}`
    : safeTemplateName;
  const date = new Date(completedAt);
  if (Number.isNaN(date.getTime())) {
    return `漢字撩戦_${namePart}.png`;
  }
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  return `漢字撩戦_${namePart}_${yyyy}${mm}${dd}_${hh}${mi}.png`;
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  options: RenderExamSheetOptions,
  totalMax: number,
): void {
  const mode = options.mode ?? 'result';
  const record = options.record;
  const leftX = SHEET_PADDING_X;
  const rightX = A4_LANDSCAPE_WIDTH - SHEET_PADDING_X;
  const topY = SHEET_PADDING_Y;
  const bottomY = SHEET_PADDING_Y + SHEET_HEADER_HEIGHT;

  ctx.save();
  ctx.fillStyle = COLOR.ink;
  ctx.textBaseline = 'top';

  // 左側: タイトル・級バッジ・日時
  ctx.textAlign = 'left';
  setFont(ctx, 44, 'bold');
  ctx.fillText('漢字撩戦', leftX, topY + 6);

  const badgeX = leftX + 204;
  const badgeY = topY + 12;
  const badgeLabel = options.template.name;
  setFont(ctx, 24, 'bold');
  const badgeTextWidth = ctx.measureText(badgeLabel).width;
  const badgeWidth = Math.max(78, badgeTextWidth + 28);
  const badgeHeight = 38;

  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(badgeX, badgeY, badgeWidth, badgeHeight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeLabel, badgeX + badgeWidth / 2, badgeY + badgeHeight / 2 + 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let cursorX = badgeX + badgeWidth + 20;
  const resolvedExamName = sanitizeExamName(options.examName ?? record?.examName);
  if (resolvedExamName) {
    setFont(ctx, 26, 'bold');
    ctx.fillStyle = COLOR.ink;
    const maxExamNameWidth = 960;
    const examNameWidth = Math.min(
      ctx.measureText(resolvedExamName).width,
      maxExamNameWidth,
    );
    ctx.fillText(resolvedExamName, cursorX, topY + 18, maxExamNameWidth);
    cursorX += examNameWidth + 20;
  }

  setFont(ctx, 22, 'normal');
  ctx.fillStyle = COLOR.muted;
  const subtitle = mode === 'result' ? '自己採点 結果シート' : '解答用紙';
  ctx.fillText(subtitle, cursorX, topY + 20);

  if (mode === 'result' && record) {
    setFont(ctx, 20, 'normal');
    const details = [
      `実施日時: ${formatCompletedAt(record.completedAt)}`,
      `正解 ${record.correctCount}問`,
      `不正解 ${record.incorrectCount}問`,
      ...(record.ungradedCount > 0 ? [`未採点 ${record.ungradedCount}問`] : []),
      `全 ${record.totalQuestions}問`,
    ].join('　／　');
    ctx.fillText(details, leftX, topY + 80);
  } else {
    setFont(ctx, 20, 'normal');
    ctx.fillText('氏名：　　　　　　　　　　　　実施日：　　　年　　月　　日', leftX, topY + 80);
  }

  // 右側: 合計得点・合否
  ctx.textAlign = 'right';
  if (mode === 'result' && record) {
    const passStatus = evaluatePassStatus(
      record.totalEarned,
      record.passingScore,
    );
    const percentage = calculateScorePercentage(
      record.totalEarned,
      record.totalMax,
    );

    ctx.fillStyle = COLOR.ink;
    ctx.textBaseline = 'alphabetic';
    setFont(ctx, 22, 'normal');
    const unitText = ` / ${record.totalMax} 点`;
    const unitWidth = ctx.measureText(unitText).width;
    ctx.fillText(unitText, rightX, topY + 62);

    setFont(ctx, 56, 'bold');
    const earnedText = String(record.totalEarned);
    const earnedTextWidth = ctx.measureText(earnedText).width;
    ctx.fillText(earnedText, rightX - unitWidth, topY + 62);

    ctx.textBaseline = 'top';
    setFont(ctx, 20, 'normal');
    ctx.fillStyle = COLOR.muted;
    const scoreMeta =
      record.passingScore !== undefined
        ? `得点率 ${percentage.toFixed(1)}% （合格点 ${record.passingScore}点）`
        : `得点率 ${percentage.toFixed(1)}%`;
    ctx.fillText(scoreMeta, rightX, topY + 82);

    if (passStatus !== undefined) {
      const stampText = passStatus === 'passed' ? '合格' : '不合格';
      const stampWidth = passStatus === 'passed' ? 92 : 112;
      const stampHeight = 46;
      const stampX = rightX - unitWidth - earnedTextWidth - stampWidth - 28;
      const stampY = topY + 14;

      ctx.fillStyle =
        passStatus === 'passed' ? COLOR.correctBg : COLOR.incorrectBg;
      ctx.fillRect(stampX, stampY, stampWidth, stampHeight);
      ctx.strokeStyle =
        passStatus === 'passed' ? COLOR.correctText : COLOR.incorrectText;
      ctx.lineWidth = 3;
      ctx.strokeRect(stampX, stampY, stampWidth, stampHeight);

      ctx.fillStyle =
        passStatus === 'passed' ? COLOR.correctText : COLOR.incorrectText;
      setFont(ctx, 26, 'bold');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stampText, stampX + stampWidth / 2, stampY + stampHeight / 2 + 1);
    }
  } else {
    ctx.fillStyle = COLOR.ink;
    ctx.textBaseline = 'alphabetic';
    setFont(ctx, 26, 'normal');
    ctx.fillText(`得点：        / ${totalMax} 点`, rightX, topY + 64);
  }

  // ヘッダー区切り線（二重線風）
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(leftX, bottomY - 6);
  ctx.lineTo(rightX, bottomY - 6);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX, bottomY);
  ctx.lineTo(rightX, bottomY);
  ctx.stroke();

  ctx.restore();
}

function drawFooter(ctx: CanvasRenderingContext2D): void {
  const footerY = A4_LANDSCAPE_HEIGHT - SHEET_PADDING_Y - SHEET_FOOTER_HEIGHT / 2;
  ctx.save();
  ctx.fillStyle = COLOR.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, 16, 'normal');
  ctx.fillText(DISCLAIMER_TEXT, A4_LANDSCAPE_WIDTH / 2, footerY);
  ctx.restore();
}

export function renderExamSheetToCanvas(
  canvas: HTMLCanvasElement,
  options: RenderExamSheetOptions,
): HTMLCanvasElement {
  const mode = options.mode ?? 'result';
  const record = options.record;
  const strokesByQuestion = options.strokesByQuestion ?? {};

  canvas.width = A4_LANDSCAPE_WIDTH;
  canvas.height = A4_LANDSCAPE_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('結果シート描画用のCanvasコンテキストを取得できませんでした。');
  }

  const layout = computeResultSheetLayout(options.template);
  const gradesByQuestion = record?.gradesByQuestion ?? {};
  const scoreSummary = calculateExamScores(options.template, gradesByQuestion);

  // 白紙のA4背景を塗りつぶし
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, layout.sheetWidth, layout.sheetHeight);

  drawHeader(ctx, options, scoreSummary.total.max);

  // 消しゴム（destination-out）を白背景へ干渉させずに高精細合成するための透明オフスクリーン層
  const scratchWidth = 240;
  const scratchHeight = 480;
  const scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = scratchWidth;
  scratchCanvas.height = scratchHeight;
  const scratchCtx = scratchCanvas.getContext('2d');

  for (const chunk of layout.chunks) {
    const majorScore = scoreSummary.byMajorSectionId[chunk.majorSectionId];

    // 大問ヘッダーバー
    ctx.save();
    ctx.fillStyle = COLOR.sectionBg;
    ctx.fillRect(
      chunk.headerRect.x,
      chunk.headerRect.y,
      chunk.headerRect.width,
      chunk.headerRect.height,
    );
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      chunk.headerRect.x,
      chunk.headerRect.y,
      chunk.headerRect.width,
      chunk.headerRect.height,
    );

    const headerCenterY = chunk.headerRect.y + chunk.headerRect.height / 2 + 1;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLOR.ink;

    // 右→左の流れに合わせ、大問番号を右端・得点を左端へ配置
    ctx.textAlign = 'right';
    setFont(ctx, 18, 'bold');
    const majorLabel = chunk.isContinuation
      ? `${chunk.majorSectionLabel}（続）`
      : chunk.majorSectionLabel;
    ctx.fillText(
      majorLabel,
      chunk.headerRect.x + chunk.headerRect.width - 8,
      headerCenterY,
    );

    if (majorScore && !chunk.isContinuation) {
      ctx.textAlign = 'left';
      setFont(ctx, 16, 'bold');
      ctx.fillStyle = COLOR.muted;
      const majorScoreText =
        mode === 'result'
          ? `${formatScoreFraction(majorScore)}点`
          : `（   / ${majorScore.max}点）`;
      ctx.fillText(majorScoreText, chunk.headerRect.x + 8, headerCenterY);
    }
    ctx.restore();

    // 小問ヘッダー（問1・問2など）
    for (const subHeader of chunk.subHeaders) {
      const subScore = scoreSummary.bySubSectionId[subHeader.subSectionId];
      ctx.save();
      ctx.fillStyle = COLOR.subSectionBg;
      ctx.fillRect(
        subHeader.rect.x,
        subHeader.rect.y,
        subHeader.rect.width,
        subHeader.rect.height,
      );
      ctx.strokeStyle = COLOR.lightBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        subHeader.rect.x,
        subHeader.rect.y,
        subHeader.rect.width,
        subHeader.rect.height,
      );

      // 小問番号を四角枠で囲う（右寄せ）
      setFont(ctx, 13, 'bold');
      const labelWidth = Math.max(36, ctx.measureText(subHeader.label).width + 10);
      const boxHeight = 18;
      const boxX = subHeader.rect.x + subHeader.rect.width - labelWidth - 6;
      const boxY = subHeader.rect.y + (subHeader.rect.height - boxHeight) / 2;

      ctx.fillStyle = COLOR.paper;
      ctx.fillRect(boxX, boxY, labelWidth, boxHeight);
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(boxX, boxY, labelWidth, boxHeight);

      ctx.fillStyle = COLOR.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        subHeader.label,
        boxX + labelWidth / 2,
        boxY + boxHeight / 2 + 0.5,
      );

      if (subScore && mode === 'result') {
        ctx.fillStyle = COLOR.muted;
        ctx.textAlign = 'left';
        setFont(ctx, 13, 'normal');
        ctx.fillText(
          formatScoreFraction(subScore),
          subHeader.rect.x + 6,
          subHeader.rect.y + subHeader.rect.height / 2 + 0.5,
        );
      }
      ctx.restore();
    }

    // 各設問のマス（上枠: 設問番号＋○/×、下枠: 1:2 手書き解答）
    for (const cell of chunk.cells) {
      const grade = mode === 'result' ? gradesByQuestion[cell.question.id] : undefined;
      const strokes = mode === 'result' ? strokesByQuestion[cell.question.id] : undefined;

      const labelBg =
        grade === 'correct'
          ? COLOR.correctBg
          : grade === 'incorrect'
            ? COLOR.incorrectBg
            : COLOR.subSectionBg;
      const cellBorder =
        grade === 'correct'
          ? COLOR.correctBorder
          : grade === 'incorrect'
            ? COLOR.incorrectBorder
            : COLOR.subtleBorder;

      ctx.save();
      // 上枠（設問番号＋正誤記号）
      ctx.fillStyle = labelBg;
      ctx.fillRect(
        cell.labelRect.x,
        cell.labelRect.y,
        cell.labelRect.width,
        cell.labelRect.height,
      );

      // 解答枠背景
      ctx.fillStyle = COLOR.paper;
      ctx.fillRect(
        cell.canvasRect.x,
        cell.canvasRect.y,
        cell.canvasRect.width,
        cell.canvasRect.height,
      );

      // 手書きストロークを透明オフスクリーン層（240x480基準）へ描画して高品位縮小合成
      if (strokes && strokes.length > 0 && scratchCtx) {
        scratchCtx.setTransform(1, 0, 0, 1, 0, 0);
        scratchCtx.clearRect(0, 0, scratchWidth, scratchHeight);

        for (const stroke of strokes) {
          drawStrokeOnContext(
            scratchCtx,
            stroke.points,
            { width: scratchWidth, height: scratchHeight },
            {
              tool: stroke.tool,
              widthPreset: stroke.widthPreset,
            },
          );
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
          scratchCanvas,
          cell.canvasRect.x,
          cell.canvasRect.y,
          cell.canvasRect.width,
          cell.canvasRect.height,
        );
      }

      // 設問番号と正誤記号（手書き文字に重ねず上枠内へ表示）
      const labelCenterY = cell.labelRect.y + cell.labelRect.height / 2 + 0.5;
      ctx.textBaseline = 'middle';

      if (grade) {
        setFont(ctx, 13, 'bold');
        ctx.fillStyle = COLOR.ink;
        ctx.textAlign = 'left';
        ctx.fillText(
          cell.question.questionNumberLabel,
          cell.labelRect.x + 6,
          labelCenterY,
        );

        setFont(ctx, 15, 'bold');
        ctx.fillStyle =
          grade === 'correct' ? COLOR.correctText : COLOR.incorrectText;
        ctx.textAlign = 'right';
        ctx.fillText(
          grade === 'correct' ? '○' : '×',
          cell.labelRect.x + cell.labelRect.width - 6,
          labelCenterY,
        );
      } else {
        setFont(ctx, 13, 'normal');
        ctx.fillStyle = COLOR.ink;
        ctx.textAlign = 'center';
        ctx.fillText(
          cell.question.questionNumberLabel,
          cell.labelRect.x + cell.labelRect.width / 2,
          labelCenterY,
        );
      }

      // 枠線（上枠区切り＋外枠）
      ctx.strokeStyle = COLOR.lightBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cell.canvasRect.x, cell.canvasRect.y);
      ctx.lineTo(cell.canvasRect.x + cell.canvasRect.width, cell.canvasRect.y);
      ctx.stroke();

      ctx.strokeStyle = cellBorder;
      ctx.lineWidth = grade ? 1.5 : 1;
      ctx.strokeRect(
        cell.outerRect.x,
        cell.outerRect.y,
        cell.outerRect.width,
        cell.outerRect.height,
      );
      ctx.restore();
    }
  }

  drawFooter(ctx);
  return canvas;
}

export function exportCanvasToPngBlob(
  canvas: HTMLCanvasElement,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('PNG画像の生成に失敗しました。'));
      }
    }, 'image/png');
  });
}

export async function generateExamSheetPng(
  options: RenderExamSheetOptions,
): Promise<{ blob: Blob; fileName: string }> {
  const canvas = document.createElement('canvas');
  renderExamSheetToCanvas(canvas, options);
  const blob = await exportCanvasToPngBlob(canvas);
  const fileName = createResultSheetFileName(
    options.template.name,
    options.record?.completedAt ?? new Date().toISOString(),
    options.examName ?? options.record?.examName,
  );
  return { blob, fileName };
}

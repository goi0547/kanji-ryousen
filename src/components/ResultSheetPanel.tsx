import { Download, Image as ImageIcon, Printer, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExamResultRecord } from '@/types/examResult';
import type { ExamTemplate } from '@/types/examTemplate';
import type { Stroke } from '@/types/handwriting';
import {
  canSharePngFile,
  downloadPngBlob,
  printPngBlob,
  sharePngBlob,
} from '@/utils/imageExport';
import { generateExamSheetPng } from '@/utils/resultSheetCanvas';

interface ResultSheetPanelProps {
  template: ExamTemplate;
  record: ExamResultRecord;
  strokesByQuestion: Readonly<Record<string, readonly Stroke[]>>;
}

interface GeneratedSheet {
  blob: Blob;
  previewUrl: string;
  fileName: string;
  canShare: boolean;
}

export function ResultSheetPanel({
  template,
  record,
  strokesByQuestion,
}: ResultSheetPanelProps) {
  const [generated, setGenerated] = useState<GeneratedSheet | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (generated) {
        URL.revokeObjectURL(generated.previewUrl);
      }
    };
  }, [generated]);

  const ensureGeneratedSheet = async (): Promise<GeneratedSheet | null> => {
    if (generated) {
      return generated;
    }

    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const { blob, fileName } = await generateExamSheetPng({
        template,
        mode: 'result',
        record,
        strokesByQuestion,
      });
      const previewUrl = URL.createObjectURL(blob);
      const next: GeneratedSheet = {
        blob,
        previewUrl,
        fileName,
        canShare: canSharePngFile(blob, fileName),
      };
      setGenerated(next);
      return next;
    } catch {
      setErrorMessage('結果シートPNGの生成に失敗しました。もう一度お試しください。');
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    const sheet = await ensureGeneratedSheet();
    if (!sheet) {
      return;
    }
    downloadPngBlob(sheet.blob, sheet.fileName);
  };

  const handlePreview = async () => {
    await ensureGeneratedSheet();
  };

  const sheetTitlePrefix = record.examName
    ? `漢字撩戦 ${record.templateName} ${record.examName}`
    : `漢字撩戦 ${record.templateName}`;

  const handlePrint = async () => {
    const sheet = await ensureGeneratedSheet();
    if (!sheet) {
      return;
    }
    try {
      await printPngBlob(sheet.blob, `${sheetTitlePrefix} 採点結果シート`);
    } catch {
      setErrorMessage('印刷画面の起動に失敗しました。PNG保存から印刷をお試しください。');
    }
  };

  const handleShare = async () => {
    const sheet = await ensureGeneratedSheet();
    if (!sheet) {
      return;
    }
    try {
      await sharePngBlob(
        sheet.blob,
        sheet.fileName,
        `${sheetTitlePrefix} 採点結果（${record.totalEarned}/${record.totalMax}点）`,
      );
    } catch {
      setErrorMessage('画像の共有に失敗しました。PNG保存または画像の長押し保存をご利用ください。');
    }
  };

  return (
    <section
      aria-label="結果シート出力"
      className="border border-border bg-background p-5 shadow-xs"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
          <h2 className="text-sm font-bold tracking-wider text-foreground">
            結果シート（PNG）
          </h2>
          <span className="text-[11px] text-muted-foreground">
            A4横サイズ・全設問の手書き解答と正誤一覧
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => {
              void handleDownload();
            }}
            className="flex min-w-48 cursor-pointer items-center justify-center gap-2 rounded-none border border-foreground bg-foreground px-5 py-2.5 text-sm font-medium tracking-wider text-background transition-colors touch-manipulation hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isGenerating
                ? '生成中...'
                : generated
                  ? 'PNGをダウンロード'
                  : '結果シートをPNG保存'}
            </span>
          </button>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() => {
              void handlePrint();
            }}
            className="flex min-w-36 cursor-pointer items-center justify-center gap-2 rounded-none border border-border bg-background px-5 py-2.5 text-sm tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>印刷する</span>
          </button>

          {!generated && (
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => {
                void handlePreview();
              }}
              className="flex min-w-40 cursor-pointer items-center justify-center gap-2 rounded-none border border-border bg-background px-5 py-2.5 text-sm tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>プレビューを表示</span>
            </button>
          )}

          {generated?.canShare && (
            <button
              type="button"
              onClick={() => {
                void handleShare();
              }}
              className="flex min-w-36 cursor-pointer items-center justify-center gap-2 rounded-none border border-border bg-background px-5 py-2.5 text-sm tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>画像を共有</span>
            </button>
          )}
        </div>

        {errorMessage && (
          <p role="alert" className="text-center text-xs text-destructive">
            {errorMessage}
          </p>
        )}

        {generated && (
          <div className="mt-2 flex flex-col gap-2">
            <img
              src={generated.previewUrl}
              alt="結果シートプレビュー"
              className="w-full border border-foreground/20 bg-white shadow-xs"
            />
            <p className="text-center text-[11px] text-muted-foreground">
              スマートフォン・iPadでは画像の長押しからも保存できます（{generated.fileName}）。
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

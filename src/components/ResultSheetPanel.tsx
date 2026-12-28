import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Printer,
  Share2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExamResultRecord } from '@/types/examResult';
import type { ExamTemplate } from '@/types/examTemplate';
import type { Stroke } from '@/types/handwriting';
import {
  canCopyPngToClipboard,
  canSharePngFile,
  copyPngBlobToClipboard,
  copyTextToClipboard,
  downloadPngBlob,
  printPngBlob,
  sharePngBlob,
} from '@/utils/imageExport';
import { generateExamSheetPng } from '@/utils/resultSheetCanvas';
import {
  buildResultShareText,
  detectSharePlatform,
  getXShareActionFeedback,
  getXShareGuideText,
  isMobileSharePlatform,
  openXComposeWindow,
} from '@/utils/xShare';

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
  const [isGenerating, setIsGenerating] = useState(true);
  const [autoPreviewFailed, setAutoPreviewFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<'text' | 'image' | null>(
    null,
  );

  const generatedRef = useRef<GeneratedSheet | null>(null);
  const inFlightRef = useRef<Promise<GeneratedSheet | null> | null>(null);
  const isMountedRef = useRef(true);

  const platform = useMemo(() => detectSharePlatform(), []);
  const shareText = useMemo(() => buildResultShareText(record), [record]);
  const guideText = useMemo(() => getXShareGuideText(platform), [platform]);
  const supportsImageCopy = useMemo(() => canCopyPngToClipboard(), []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (generatedRef.current) {
        URL.revokeObjectURL(generatedRef.current.previewUrl);
        generatedRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!copiedTarget) {
      return;
    }
    const timer = window.setTimeout(() => {
      setCopiedTarget(null);
    }, 2500);
    return () => {
      window.clearTimeout(timer);
    };
  }, [copiedTarget]);

  const runSheetGeneration = useCallback(
    async (options?: {
      silentOnError?: boolean;
    }): Promise<GeneratedSheet | null> => {
      if (generatedRef.current) {
        return generatedRef.current;
      }
      if (inFlightRef.current) {
        return inFlightRef.current;
      }

      const task = (async (): Promise<GeneratedSheet | null> => {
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
          if (!isMountedRef.current) {
            URL.revokeObjectURL(previewUrl);
            return null;
          }
          generatedRef.current = next;
          setGenerated(next);
          setAutoPreviewFailed(false);
          return next;
        } catch {
          if (isMountedRef.current) {
            setAutoPreviewFailed(true);
            if (!options?.silentOnError) {
              setErrorMessage(
                '結果シートPNGの生成に失敗しました。もう一度お試しください。',
              );
            }
          }
          return null;
        } finally {
          inFlightRef.current = null;
          if (isMountedRef.current) {
            setIsGenerating(false);
          }
        }
      })();

      inFlightRef.current = task;
      return task;
    },
    [template, record, strokesByQuestion],
  );

  const ensureGeneratedSheet = useCallback(async (): Promise<GeneratedSheet | null> => {
    if (generatedRef.current) {
      return generatedRef.current;
    }
    setIsGenerating(true);
    setErrorMessage(null);
    return runSheetGeneration({ silentOnError: false });
  }, [runSheetGeneration]);

  // 結果画面表示時にプレビュー画像を自動で生成・表示する
  useEffect(() => {
    void runSheetGeneration({ silentOnError: true });
  }, [runSheetGeneration]);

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
        shareText,
      );
    } catch {
      setErrorMessage('画像の共有に失敗しました。PNG保存または画像の長押し保存をご利用ください。');
    }
  };

  const handleShareToX = async () => {
    setErrorMessage(null);
    setShareNotice(null);

    const sheet = await ensureGeneratedSheet();
    if (!sheet) {
      return;
    }

    // スマホ・iPadでファイル対応Web Share APIが使える場合はOS共有シート経由で画像＋定型文を渡す
    if (isMobileSharePlatform(platform) && sheet.canShare) {
      try {
        const result = await sharePngBlob(
          sheet.blob,
          sheet.fileName,
          `${sheetTitlePrefix} 採点結果（${record.totalEarned}/${record.totalMax}点）`,
          shareText,
        );
        if (result === 'shared') {
          setShareNotice(
            getXShareActionFeedback({
              platform,
              method: 'web-share',
              imageCopied: false,
            }),
          );
        }
        return;
      } catch {
        // OS共有に失敗した場合は下のX投稿画面（Web Intent）へフォールバック
      }
    }

    const imageCopied = await copyPngBlobToClipboard(sheet.blob);
    if (imageCopied) {
      setCopiedTarget('image');
    }
    const windowOpened = openXComposeWindow(shareText);
    setShareNotice(
      getXShareActionFeedback({
        platform,
        method: 'intent',
        imageCopied,
        windowOpened,
      }),
    );
  };

  const handleCopyShareText = async () => {
    setErrorMessage(null);
    const copied = await copyTextToClipboard(shareText);
    if (copied) {
      setCopiedTarget('text');
      setShareNotice(
        '投稿文をクリップボードへコピーしました。Xの投稿欄へ貼り付けてご利用ください。',
      );
    } else {
      setErrorMessage(
        '投稿文のコピーに失敗しました。下の投稿文プレビューから手動でコピーしてください。',
      );
    }
  };

  const handleCopySheetImage = async () => {
    setErrorMessage(null);
    const sheet = await ensureGeneratedSheet();
    if (!sheet) {
      return;
    }
    const copied = await copyPngBlobToClipboard(sheet.blob);
    if (copied) {
      setCopiedTarget('image');
      setShareNotice(
        `結果シート画像をクリップボードへコピーしました。投稿欄で ${platform === 'mac' ? '⌘+V' : 'Ctrl+V'} を押して貼り付けられます。`,
      );
    } else {
      setErrorMessage(
        'このブラウザでは画像のクリップボードコピーに対応していません。「結果シートをPNG保存」をご利用ください。',
      );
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
              {isGenerating ? '生成中...' : '結果シートをPNG保存'}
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

          {!generated && autoPreviewFailed && (
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => {
                void handlePreview();
              }}
              className="flex min-w-40 cursor-pointer items-center justify-center gap-2 rounded-none border border-border bg-background px-5 py-2.5 text-sm tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>プレビューを再読み込み</span>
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

        <div
          aria-label="Xへの共有"
          className="mt-2 border-t border-border pt-4"
        >
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => {
                void handleShareToX();
              }}
              className="flex min-w-44 cursor-pointer items-center justify-center gap-2 rounded-none border border-foreground bg-background px-5 py-2.5 text-sm font-bold tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Xで共有する</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void handleCopyShareText();
              }}
              className="flex min-w-36 cursor-pointer items-center justify-center gap-1.5 rounded-none border border-border bg-background px-4 py-2.5 text-xs tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {copiedTarget === 'text' ? (
                <Check
                  className="h-3.5 w-3.5 shrink-0 text-red-700"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {copiedTarget === 'text' ? '投稿文をコピー済' : '投稿文をコピー'}
              </span>
            </button>

            {supportsImageCopy && (
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  void handleCopySheetImage();
                }}
                className="flex min-w-36 cursor-pointer items-center justify-center gap-1.5 rounded-none border border-border bg-background px-4 py-2.5 text-xs tracking-wider text-foreground transition-colors touch-manipulation hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                {copiedTarget === 'image' ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-red-700"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {copiedTarget === 'image' ? '画像をコピー済' : '画像をコピー'}
                </span>
              </button>
            )}
          </div>

          <p
            data-x-share-guide
            className="mt-2.5 border border-border bg-neutral-50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground"
          >
            {guideText}
          </p>

          {shareNotice && (
            <p
              role="status"
              aria-live="polite"
              className="mt-2 border border-foreground/30 bg-background px-3 py-2 text-xs leading-relaxed text-foreground"
            >
              {shareNotice}
            </p>
          )}

          <details className="mt-2 text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none py-1 text-[11px] tracking-wider hover:text-foreground">
              共有用の定型文を確認する
            </summary>
            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap border border-border bg-neutral-50 p-2.5 font-sans text-xs leading-relaxed text-foreground">
              {shareText}
            </pre>
          </details>
        </div>

        {errorMessage && (
          <p role="alert" className="text-center text-xs text-destructive">
            {errorMessage}
          </p>
        )}

        {isGenerating && !generated && (
          <div
            aria-label="結果シートプレビュー読み込み中"
            className="mt-2 flex aspect-[2480/1754] w-full items-center justify-center border border-border bg-neutral-50 text-xs text-muted-foreground"
          >
            結果シートのプレビューを読み込んでいます...
          </div>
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

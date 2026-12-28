import type { ExamResultRecord } from '@/types/examResult';
import {
  calculateScorePercentage,
  evaluatePassStatus,
} from '@/utils/examResult';

export type SharePlatform = 'ios' | 'android' | 'mac' | 'pc';

export function detectSharePlatform(
  userAgent?: string,
  maxTouchPoints?: number,
): SharePlatform {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const touchPoints =
    maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0);

  if (/iPhone|iPad|iPod/i.test(ua)) {
    return 'ios';
  }
  // iPadOS 13+ は Macintosh UA + タッチポイントありで通知される
  if (/Macintosh/i.test(ua) && touchPoints > 1) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return 'mac';
  }
  return 'pc';
}

export function isMobileSharePlatform(platform: SharePlatform): boolean {
  return platform === 'ios' || platform === 'android';
}

export function buildResultShareText(record: ExamResultRecord): string {
  const examTitleParts = [record.templateName, record.examName].filter(
    (part): part is string => Boolean(part && part.trim().length > 0),
  );
  const attemptSuffix =
    record.attemptNumber !== undefined ? `（${record.attemptNumber}回目）` : '';
  const header = `漢字撩戦【${examTitleParts.join(' ')}${attemptSuffix}】`;

  const percentage = calculateScorePercentage(
    record.totalEarned,
    record.totalMax,
  );
  const passStatus = evaluatePassStatus(
    record.totalEarned,
    record.passingScore,
  );
  const passSuffix =
    passStatus === 'passed'
      ? '・合格'
      : passStatus === 'failed'
        ? '・不合格'
        : '';

  const scoreLine = `得点：${record.totalEarned} / ${record.totalMax}点（${percentage.toFixed(1)}%${passSuffix}）`;

  return `${header}\n${scoreLine}\n\n#漢字撩戦`;
}

export function buildXIntentUrl(text: string): string {
  const params = new URLSearchParams({ text });
  return `https://x.com/intent/tweet?${params.toString()}`;
}

export function openXComposeWindow(text: string): boolean {
  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return false;
  }
  const opened = window.open(
    buildXIntentUrl(text),
    '_blank',
    'noopener,noreferrer',
  );
  return opened !== null;
}

export function getXShareGuideText(platform: SharePlatform): string {
  switch (platform) {
    case 'ios':
      return 'iPhone / iPad：「Xで共有する」から共有先で「X」を選ぶと結果シート画像を添付できます。Xアプリの仕様で投稿文が入らない場合は「投稿文をコピー」から貼り付けてください。';
    case 'android':
      return 'Android：「Xで共有する」から共有先で「X」を選ぶと、結果シート画像と定型文をそのまま投稿できます。';
    case 'mac':
      return 'Mac：「Xで共有する」を押すと結果シート画像をコピーし、定型文入りのX投稿画面を開きます。投稿欄で ⌘+V を押して画像を貼り付けてください。';
    case 'pc':
      return 'PC：「Xで共有する」を押すと結果シート画像をコピーし、定型文入りのX投稿画面を開きます。投稿欄で Ctrl+V を押して画像を貼り付けてください。';
  }
}

export function getXShareActionFeedback(params: {
  platform: SharePlatform;
  method: 'web-share' | 'intent';
  imageCopied: boolean;
  windowOpened?: boolean;
}): string {
  if (params.method === 'web-share') {
    if (params.platform === 'ios') {
      return '共有シートを開きました。Xアプリに投稿文が入らない場合は「投稿文をコピー」から貼り付けてください。';
    }
    return '共有シートを開きました。共有先から「X」を選んで投稿してください。';
  }

  const pasteShortcut = params.platform === 'mac' ? '⌘+V' : 'Ctrl+V';

  if (params.windowOpened === false) {
    if (params.imageCopied) {
      return `結果シート画像をコピーしました。ポップアップがブロックされたため、Xを開いて投稿欄に ${pasteShortcut} で貼り付けてください（「投稿文をコピー」も利用できます）。`;
    }
    return 'ポップアップがブロックされました。「結果シートをPNG保存」と「投稿文をコピー」からXへ投稿してください。';
  }

  if (params.imageCopied) {
    return `結果シート画像をクリップボードへコピーし、定型文入りのX投稿画面を開きました。投稿欄で ${pasteShortcut} を押して画像を貼り付けてください。`;
  }

  if (isMobileSharePlatform(params.platform)) {
    return '定型文入りのX投稿画面を開きました。結果シート画像は「結果シートをPNG保存」またはプレビュー画像の長押しで保存して添付してください。';
  }

  return '定型文入りのX投稿画面を開きました。画像の自動コピーに未対応のブラウザのため、「結果シートをPNG保存」で保存した画像を添付してください。';
}

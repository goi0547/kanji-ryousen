import { describe, expect, it } from 'vitest';
import { KANKEN_LEVEL_1_TEMPLATE } from '@/repositories/builtInTemplates';
import { buildExamResultRecord } from '@/utils/examResult';
import {
  buildResultShareText,
  buildXIntentUrl,
  detectSharePlatform,
  getXShareActionFeedback,
  getXShareGuideText,
} from './xShare';

describe('xShare utilities', () => {
  it('User-Agentとタッチ点数からiOS/iPadOS・Android・Mac・PCを正しく判定する', () => {
    expect(
      detectSharePlatform(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
        5,
      ),
    ).toBe('ios');
    expect(
      detectSharePlatform(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        5,
      ),
    ).toBe('ios');
    expect(
      detectSharePlatform(
        'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36',
        5,
      ),
    ).toBe('android');
    expect(
      detectSharePlatform(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        0,
      ),
    ).toBe('mac');
    expect(
      detectSharePlatform(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        0,
      ),
    ).toBe('pc');
  });

  it('採点結果レコードから級・試験名・回数・得点・合否・ハッシュタグ入りの定型文を生成する', () => {
    const passedRecord = {
      ...buildExamResultRecord(
        KANKEN_LEVEL_1_TEMPLATE,
        {},
        '2026-12-29T02:00:00.000Z',
        'share-1',
        { examFormat: 'official', examName: 'R5-3本試験', attemptNumber: 2 },
      ),
      totalEarned: 168,
    };

    const text = buildResultShareText(passedRecord);
    expect(text).toBe(
      '漢字撩戦【一級 R5-3本試験（2回目）】\n得点：168 / 200点（84.0%・合格）\n\n#漢字撩戦',
    );

    const intentUrl = buildXIntentUrl(text);
    expect(intentUrl.startsWith('https://x.com/intent/tweet?text=')).toBe(true);
    expect(decodeURIComponent(intentUrl)).toContain('R5-3本試験');
    expect(decodeURIComponent(intentUrl)).toContain('#漢字撩戦');
  });

  it('各環境向けの案内文と操作後フィードバックを返す', () => {
    expect(getXShareGuideText('pc')).toContain('Ctrl+V');
    expect(getXShareGuideText('mac')).toContain('⌘+V');
    expect(getXShareGuideText('ios')).toContain('投稿文をコピー');
    expect(getXShareGuideText('android')).toContain('そのまま投稿');

    expect(
      getXShareActionFeedback({
        platform: 'pc',
        method: 'intent',
        imageCopied: true,
        windowOpened: true,
      }),
    ).toContain('Ctrl+V');

    expect(
      getXShareActionFeedback({
        platform: 'mac',
        method: 'intent',
        imageCopied: true,
        windowOpened: true,
      }),
    ).toContain('⌘+V');

    expect(
      getXShareActionFeedback({
        platform: 'ios',
        method: 'web-share',
        imageCopied: false,
      }),
    ).toContain('投稿文をコピー');

    expect(
      getXShareActionFeedback({
        platform: 'pc',
        method: 'intent',
        imageCopied: false,
        windowOpened: true,
      }),
    ).toContain('結果シートをPNG保存');
  });
});

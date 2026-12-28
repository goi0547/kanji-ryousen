export function downloadPngBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function canSharePngFile(blob: Blob, fileName: string): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }

  try {
    const file = new File([blob], fileName, { type: 'image/png' });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function sharePngBlob(
  blob: Blob,
  fileName: string,
  title: string,
  text?: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canSharePngFile(blob, fileName)) {
    return 'unsupported';
  }

  const file = new File([blob], fileName, { type: 'image/png' });

  try {
    await navigator.share({
      title,
      ...(text ? { text } : {}),
      files: [file],
    });
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return 'cancelled';
    }
    throw error;
  }
}

export function canCopyPngToClipboard(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
  );
}

export async function copyPngBlobToClipboard(blob: Blob): Promise<boolean> {
  if (!canCopyPngToClipboard()) {
    return false;
  }

  try {
    const item = new ClipboardItem({ 'image/png': blob });
    await navigator.clipboard.write([item]);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.clipboard?.writeText !== 'function'
  ) {
    return false;
  }

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function waitForImageReady(img: HTMLImageElement): Promise<void> {
  if (typeof img.decode === 'function') {
    return img.decode().catch(() => undefined);
  }
  if (img.complete && img.naturalWidth > 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, 1500);
    img.addEventListener('load', finish, { once: true });
    img.addEventListener('error', finish, { once: true });
  });
}

export async function printPngBlob(
  blob: Blob,
  altText = '印刷用シート',
): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') {
    throw new Error('このブラウザでは印刷機能を利用できません。');
  }

  // 既存の残留コンテナがあれば事前に片付ける
  document.querySelectorAll('.print-sheet-root').forEach((node) => {
    node.remove();
  });

  const url = URL.createObjectURL(blob);
  const container = document.createElement('div');
  container.className = 'print-sheet-root';

  const img = document.createElement('img');
  img.alt = altText;
  img.src = url;
  container.appendChild(img);
  document.body.appendChild(container);

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) {
      return;
    }
    cleanedUp = true;
    document.body.classList.remove('printing-sheet');
    container.remove();
    URL.revokeObjectURL(url);
  };

  try {
    await waitForImageReady(img);
    document.body.classList.add('printing-sheet');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  } catch (error) {
    window.removeEventListener('afterprint', cleanup);
    cleanup();
    throw error;
  }
}

import { cleanPhoneNumber } from '../lib/receiptCanvas';

export interface WhatsAppShareParams {
  blob: Blob;
  dataUrl: string;
  fileName: string;
  title?: string;
  text?: string;
  phone?: string;
  /**
   * When native file share is unavailable (e.g. desktop browsers) or blocked,
   * download the image AFTER opening wa.me so the download never blocks navigation.
   */
  downloadOnFallback?: boolean;
}

export interface WhatsAppShareResult {
  method:
    | 'native_share_file_and_text'
    | 'wa_me_opened'
    | 'fallback_ready'
    | 'cancelled';
  waUrl: string;
  hasCustomerPhone: boolean;
  imageCopiedToClipboard: boolean;
  imageDownloaded: boolean;
}

export function buildWhatsAppChatUrl(phone: string | undefined, text?: string): {
  waUrl: string;
  hasCustomerPhone: boolean;
  waDigits: string;
} {
  const raw = (phone || '').trim();
  const hasCustomerPhone = raw.replace(/\D/g, '').length >= 7;
  const waDigits = hasCustomerPhone ? cleanPhoneNumber(raw) : '';
  const cleanText = (text || '').trim();
  const waUrl = hasCustomerPhone
    ? cleanText
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(cleanText)}`
      : `https://wa.me/${waDigits}`
    : cleanText
      ? `https://wa.me/?text=${encodeURIComponent(cleanText)}`
      : 'https://wa.me/';
  return { waUrl, hasCustomerPhone, waDigits };
}

export function triggerFileDownload(dataUrl: string, fileName: string): void {
  const downloadLink = document.createElement('a');
  downloadLink.href = dataUrl;
  downloadLink.download = fileName;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);
}

async function convertDataUrlToPngBlob(dataUrl: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((b) => resolve(b), 'image/png', 0.98);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function copyImageToClipboard(blob: Blob, dataUrl?: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      return false;
    }
    let pngBlob: Blob | null = blob.type === 'image/png' ? blob : null;
    if (!pngBlob && dataUrl) {
      pngBlob = await convertDataUrlToPngBlob(dataUrl);
    }
    if (!pngBlob || pngBlob.size === 0) return false;
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': pngBlob })
    ]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Zero-credit WhatsApp Image + Message sharing helper.
 *
 * 1) On mobile browsers supporting Web Share Level 2 (`navigator.canShare({ files })`),
 *    invokes `navigator.share({ files, title, text })` FIRST without triggering a
 *    pre-download that would stall or swallow the transition to WhatsApp.
 *    This delivers BOTH the bill/statement image AND the exact performa text together.
 *
 * 2) On desktop browsers (or environments where file sharing is unavailable/blocked),
 *    copies the image to clipboard (for instant Ctrl+V paste), opens `wa.me` with
 *    the customer's phone + exact performa text FIRST, and optionally downloads
 *    the file afterwards — always returning `waUrl` so the UI can provide a
 *    popup-blocker-proof synchronous `<a>` fallback button.
 */
export async function shareImageWithTextOnWhatsApp(
  params: WhatsAppShareParams
): Promise<WhatsAppShareResult> {
  const {
    blob,
    dataUrl,
    fileName,
    title,
    text,
    phone,
    downloadOnFallback = true
  } = params;

  const cleanText = (text || '').trim();
  const { waUrl, hasCustomerPhone } = buildWhatsAppChatUrl(phone, cleanText);
  const mimeType = blob.type || (fileName.toLowerCase().endsWith('.jpg') || fileName.toLowerCase().endsWith('.jpeg') ? 'image/jpeg' : 'image/png');
  const imageFile = new File([blob], fileName, { type: mimeType });

  // 1. Primary path: Native Web Share with File (and optional text only when provided)
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const supportsFileShare =
      typeof navigator.canShare === 'function'
        ? navigator.canShare({ files: [imageFile] })
        : false;

    if (supportsFileShare) {
      try {
        const shareData: ShareData = { files: [imageFile] };
        if (cleanText) {
          shareData.text = cleanText;
          if (title) shareData.title = title;
        }
        await navigator.share(shareData);
        return {
          method: 'native_share_file_and_text',
          waUrl,
          hasCustomerPhone,
          imageCopiedToClipboard: false,
          imageDownloaded: false
        };
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return {
            method: 'cancelled',
            waUrl,
            hasCustomerPhone,
            imageCopiedToClipboard: false,
            imageDownloaded: false
          };
        }
        // If share fails (e.g., NotAllowedError in cross-origin iframe), continue cleanly to wa.me fallback
      }
    }
  }

  // 2. Fallback path (Desktop or iframe): Copy image to clipboard + Open WhatsApp chat FIRST
  const imageCopiedToClipboard = await copyImageToClipboard(blob, dataUrl);

  let popupOpened = false;
  try {
    const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (win) {
      popupOpened = true;
    }
  } catch {
    popupOpened = false;
  }

  // Trigger file download slightly AFTER opening WhatsApp so browser download sheet
  // does not interrupt or block navigating to WhatsApp.
  let imageDownloaded = false;
  if (downloadOnFallback && dataUrl) {
    imageDownloaded = true;
    window.setTimeout(() => {
      try {
        triggerFileDownload(dataUrl, fileName);
      } catch {}
    }, 300);
  }

  return {
    method: popupOpened ? 'wa_me_opened' : 'fallback_ready',
    waUrl,
    hasCustomerPhone,
    imageCopiedToClipboard,
    imageDownloaded
  };
}

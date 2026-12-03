import type { ChatMessage } from '../types';

const APP_PEPPER = 'Boithokkhana_E2EE_Private_Key_v2_2026';

function toBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

const keyCache = new Map<string, CryptoKey>();

async function deriveChatAesKey(chatId: string, participants: string[]): Promise<CryptoKey> {
  const sorted = [...participants].sort().join('|');
  const cacheKey = `${chatId}::${sorted}`;
  const cached = keyCache.get(cacheKey);
  if (cached) return cached;

  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(`${APP_PEPPER}::${chatId}::${sorted}`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(`salt:${chatId}`),
      iterations: 60000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  keyCache.set(cacheKey, aesKey);
  return aesKey;
}

export async function encryptChatText(
  chatId: string,
  participants: string[],
  plainText: string
): Promise<{ ciphertext: string; iv: string; v: number }> {
  if (!crypto?.subtle) {
    return {
      ciphertext: toBase64(new TextEncoder().encode(plainText)),
      iv: '',
      v: 1,
    };
  }
  const key = await deriveChatAesKey(chatId, participants);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );
  return {
    ciphertext: toBase64(encrypted),
    iv: toBase64(iv),
    v: 2,
  };
}

export async function decryptChatText(
  chatId: string,
  participants: string[],
  msg: ChatMessage
): Promise<string> {
  if (msg.text && !msg.ciphertext) {
    return msg.text;
  }
  if (!msg.ciphertext) return '';
  if (msg.v === 1 && !msg.iv) {
    try {
      return new TextDecoder().decode(fromBase64(msg.ciphertext));
    } catch {
      return '';
    }
  }
  if (!crypto?.subtle || !msg.iv) return '';
  try {
    const key = await deriveChatAesKey(chatId, participants);
    const ivBytes = fromBase64(msg.iv);
    const cipherBytes = fromBase64(msg.ciphertext);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes.buffer as ArrayBuffer },
      key,
      cipherBytes.buffer as ArrayBuffer
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return '🔒 এনক্রিপ্টেড বার্তা';
  }
}

export async function hashPinSha256(pin: string, uid: string): Promise<string> {
  if (!crypto?.subtle) return '';
  const data = new TextEncoder().encode(`pin:${uid}:${pin}:${APP_PEPPER}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toBase64(digest);
}

export function compressImageFileToDataUrl(file: File, maxDim = 260): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Invalid image file'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read error'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image load error'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

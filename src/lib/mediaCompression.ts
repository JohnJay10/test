import type { MessageType } from './chatLogic';

export interface PreparedMediaPayload {
  type: Exclude<MessageType, 'TEXT'>;
  dataUrl: string;
  mimeType: string;
  fileName: string;
  compressedBytes: number;
  originalBytes: number;
  durationSec?: number;
}

export const INLINE_ATTACHMENT_MAX_CHARS = 650_000;
export const ATTACHMENT_CHUNK_CHARS = 450_000;
export const MAX_IMAGE_BYTES = 18 * 1024 * 1024;
export const MAX_MEDIA_BYTES = 12 * 1024 * 1024;
export const MAX_VOICE_BYTES = 5 * 1024 * 1024;

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.floor((base64Len * 3) / 4);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file payload.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed reading file.'));
    reader.readAsDataURL(blob);
  });
}

export function splitDataUrlIntoChunks(
  dataUrl: string,
  chunkSize = ATTACHMENT_CHUNK_CHARS,
): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += chunkSize) {
    chunks.push(dataUrl.slice(i, i + chunkSize));
  }
  return chunks;
}

function readVideoDuration(src: string): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? Math.round(video.duration) : 0;
      resolve(dur);
    };
    video.onerror = () => resolve(0);
    video.src = src;
  });
}

/**
 * Preserves the exact original image without compression or resizing.
 */
export async function prepareOriginalImageFile(file: File): Promise<PreparedMediaPayload> {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(
      `Image is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum uncompressed photo size is 18 MB.`,
    );
  }
  const dataUrl = await blobToDataUrl(file);
  const byteSize = file.size || estimateDataUrlBytes(dataUrl);
  return {
    type: 'IMAGE',
    dataUrl,
    mimeType: file.type || 'image/jpeg',
    fileName: file.name.slice(0, 180) || 'photo.jpg',
    compressedBytes: byteSize,
    originalBytes: byteSize,
  };
}

// Kept as alias for backwards compatibility
export const compressImageFile = prepareOriginalImageFile;

export async function prepareVideoFile(file: File): Promise<PreparedMediaPayload> {
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error(
      `Video is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum video clip size is 12 MB.`,
    );
  }
  const dataUrl = await blobToDataUrl(file);
  const durationSec = await readVideoDuration(dataUrl);
  return {
    type: 'VIDEO',
    dataUrl,
    mimeType: file.type || 'video/mp4',
    fileName: file.name.slice(0, 180) || 'clip.mp4',
    compressedBytes: file.size,
    originalBytes: file.size,
    durationSec,
  };
}

export async function prepareDocumentFile(file: File): Promise<PreparedMediaPayload> {
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error(
      `Document is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum document size is 12 MB.`,
    );
  }
  const dataUrl = await blobToDataUrl(file);
  return {
    type: 'DOCUMENT',
    dataUrl,
    mimeType: file.type || 'application/octet-stream',
    fileName: file.name.slice(0, 180) || 'document',
    compressedBytes: file.size,
    originalBytes: file.size,
  };
}

export async function prepareVoiceBlob(blob: Blob, durationSec: number): Promise<PreparedMediaPayload> {
  if (blob.size > MAX_VOICE_BYTES) {
    throw new Error('Voice note exceeded 5 MB limit.');
  }
  const dataUrl = await blobToDataUrl(blob);
  const mime = blob.type || 'audio/webm';
  const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
  return {
    type: 'VOICE',
    dataUrl,
    mimeType: mime,
    fileName: `voice_${Date.now()}.${ext}`,
    compressedBytes: blob.size,
    originalBytes: blob.size,
    durationSec: Math.max(1, Math.round(durationSec)),
  };
}

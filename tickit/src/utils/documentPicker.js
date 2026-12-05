import * as DocumentPicker from 'expo-document-picker';

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_TYPES = [
  'image/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'application/rtf',
];

const ALLOWED_MIME_SET = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'application/rtf',
]);

/**
 * Pick one image, PDF, or document file (<= 15 MB) and return the metadata
 * the files endpoint accepts. Returns `{ asset }` on success,
 * `{ cancelled: true }` when dismissed, or `{ error }` when invalid.
 */
export async function pickDocument() {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ALLOWED_TYPES,
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled) return { cancelled: true };

    const asset = result.assets?.[0];
    if (!asset) return { cancelled: true };

    const mime = String(asset.mimeType || '').toLowerCase();
    if (!ALLOWED_MIME_SET.has(mime)) {
      return { error: 'Only images, PDFs, and document files are allowed.' };
    }

    if (Number(asset.size) > MAX_BYTES) {
      return { error: 'Files must be 15 MB or smaller.' };
    }

    return {
      asset: {
        file_name: asset.name || 'Attachment',
        mime_type: mime,
        size_bytes: Number.isInteger(asset.size) ? asset.size : 0,
        storage_path: asset.uri,
      },
    };
  } catch {
    return { error: 'Unable to open the file picker on this device.' };
  }
}

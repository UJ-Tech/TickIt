import { createFile, createFileUploadUrl } from '../api/client';

/**
 * Request a Supabase Storage signed upload URL, PUT the picked file bytes,
 * and record the attachment metadata in `public.files`.
 */
export async function uploadWorkspaceFile(workspaceId, asset, link = {}) {
  const uploadMeta = await createFileUploadUrl(workspaceId, {
    file_name: asset.file_name,
    mime_type: asset.mime_type,
    size_bytes: asset.size_bytes,
  });

  if (uploadMeta?.signedUrl && asset.storage_path) {
    const fileRes = await fetch(asset.storage_path);
    const blob = await fileRes.blob();
    const putRes = await fetch(uploadMeta.signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': asset.mime_type },
      body: blob,
    });
    if (!putRes.ok) {
      throw new Error(`Storage upload failed (${putRes.status}).`);
    }
  }

  return createFile(workspaceId, {
    file_name: asset.file_name,
    mime_type: asset.mime_type,
    size_bytes: asset.size_bytes,
    storage_path: uploadMeta?.storage_path || asset.storage_path,
    ...link,
  });
}

import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucketName = process.env.R2_BUCKET_NAME || 'botbot-videos';
const publicDomain = process.env.R2_PUBLIC_DOMAIN; // e.g. https://pub-xxxxxx.r2.dev or custom CDN domain

export const isR2Configured = Boolean(accountId && accessKeyId && secretAccessKey);

export const r2Client = isR2Configured
  ? new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: accessKeyId!,
        secretAccessKey: secretAccessKey!,
      },
    })
  : null;

/**
 * Uploads a video buffer or file path directly to Cloudflare R2
 */
export async function uploadVideoToR2(params: {
  filename: string;
  filePath?: string;
  buffer?: Buffer;
  contentType: string;
}): Promise<{ url: string; key: string; isR2: boolean }> {
  const { filename, filePath, buffer, contentType } = params;

  if (!isR2Configured || !r2Client) {
    throw new Error('Cloudflare R2 is not configured. Missing R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, or R2_SECRET_ACCESS_KEY.');
  }

  const key = `courses/videos/${filename}`;
  const fileBody = buffer || (filePath ? fs.readFileSync(filePath) : undefined);

  if (!fileBody) {
    throw new Error('No video data provided for R2 upload');
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: fileBody,
    ContentType: contentType,
  });

  await r2Client.send(command);

  // If public domain (e.g. pub-xxxx.r2.dev or custom CDN) is set, use it; otherwise fallback to R2 endpoint
  const baseUrl = publicDomain
    ? publicDomain.replace(/\/$/, '')
    : `https://${accountId}.r2.cloudflarestorage.com/${bucketName}`;

  const url = `${baseUrl}/${key}`;

  console.log(`[Cloudflare R2] Successfully uploaded video: ${key} -> ${url}`);
  return { url, key, isR2: true };
}

/**
 * Deletes a video object from Cloudflare R2
 */
export async function deleteVideoFromR2(keyOrUrl: string): Promise<boolean> {
  if (!isR2Configured || !r2Client) return false;

  try {
    let key = keyOrUrl;
    if (keyOrUrl.includes('courses/videos/')) {
      key = 'courses/videos/' + keyOrUrl.split('courses/videos/')[1];
    }

    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    });

    await r2Client.send(command);
    console.log(`[Cloudflare R2] Deleted object: ${key}`);
    return true;
  } catch (err) {
    console.warn('[Cloudflare R2] Delete failed:', err);
    return false;
  }
}

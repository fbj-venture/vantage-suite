// File storage in an S3-compatible bucket: a Railway Bucket in production, SeaweedFS from
// docker-compose.yaml in dev. Server only. The bucket is private.
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { ENV } from "varlock/env"

/** How long a link to a file works. */
const LINK_SECONDS = 60 * 60

let cached: S3Client | undefined

const client = () =>
  (cached ??= new S3Client({
    endpoint: ENV.S3_ENDPOINT,
    region: ENV.S3_REGION,
    credentials: {
      accessKeyId: ENV.S3_ACCESS_KEY_ID,
      secretAccessKey: ENV.S3_SECRET_ACCESS_KEY,
    },
    // Railway Buckets and SeaweedFS are addressed as endpoint/bucket/key.
    forcePathStyle: true,
  }))

export async function uploadFile(key: string, body: Uint8Array, contentType: string) {
  await client().send(
    new PutObjectCommand({ Bucket: ENV.S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
  )
}

export async function deleteFile(key: string) {
  await client().send(new DeleteObjectCommand({ Bucket: ENV.S3_BUCKET, Key: key }))
}

/** A temporary link the browser can load the file from. */
export const fileUrl = (key: string) =>
  getSignedUrl(client(), new GetObjectCommand({ Bucket: ENV.S3_BUCKET, Key: key }), {
    expiresIn: LINK_SECONDS,
  })

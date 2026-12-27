import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import sharp from "sharp";
import { env, local, sign, requireOK, Refusal } from "./db";

function key() {
  const secret =
    env.DOCUMENT_KEY || (local ? sign("local booking evidence") : "");
  requireOK(
    /^[a-f0-9]{64}$/i.test(secret),
    "Private document storage is not configured.",
    503,
  );
  return Buffer.from(secret, "hex");
}

export async function seal(file: FormDataEntryValue | null, context: string) {
  requireOK(
    file instanceof File &&
      file.size > 0 &&
      file.size <= 2 * 1024 * 1024 &&
      ["image/jpeg", "image/png", "image/webp"].includes(file.type),
    "Choose a JPG, PNG or WebP image up to 2 MB for each document.",
  );
  const img = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 25000000,
    failOn: "error",
  });
  const meta = await img.metadata().catch(() => null);
  requireOK(
    meta &&
      ["jpeg", "png", "webp"].includes(meta.format) &&
      !meta.pages &&
      Math.min(meta.width, meta.height) >= 200,
    "Provide a clear, single image of each document.",
  );
  const bytes = await img
    .rotate()
    .resize({
      width: 2000,
      height: 2000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 90 })
    .toBuffer()
    .catch(() => {
      throw new Refusal("Unreadable document image.");
    });
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString(
    "base64",
  );
}
export function reveal(value: string, context: string) {
  const bytes = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return new Uint8Array(
    Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]),
  );
}

import imageCompression from "browser-image-compression";
import { DisplayError } from "@/api/client";
import { logger } from "@/lib/logger";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

async function readMagicBytes(file: File): Promise<Uint8Array> {
  const slice = file.slice(0, 12);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

function isJpeg(b: Uint8Array) {
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}

function isPng(b: Uint8Array) {
  return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;
}

function isWebp(b: Uint8Array) {
  return b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
}

// HEIC/HEIF files contain 'ftyp' at bytes 4–7
function isHeic(b: Uint8Array) {
  return b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;
}

export async function validateImageFile(file: File): Promise<{ valid: boolean; error?: string }> {
  if (file.size === 0) {
    return { valid: false, error: "빈 파일은 업로드할 수 없습니다." };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: "파일 크기가 너무 큽니다. 10MB 이하의 이미지를 선택해주세요." };
  }

  const bytes = await readMagicBytes(file);

  if (isHeic(bytes)) {
    return { valid: false, error: "iPhone에서 촬영한 사진은 JPG 형식으로 변환 후 업로드해주세요." };
  }

  if (!isJpeg(bytes) && !isPng(bytes) && !isWebp(bytes)) {
    return { valid: false, error: "이미지 파일만 업로드 가능합니다. (JPEG, PNG, WebP)" };
  }

  return { valid: true };
}

const TARGET_SIZE_BYTES = 1 * 1024 * 1024; // 1MB

export async function compressImage(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    preserveExif: false,
  });
  return new File([compressed], file.name, { type: compressed.type });
}

/**
 * 압축 시도 후 실패 시:
 * - 원본이 1MB 이하면 원본 반환
 * - 원본이 1MB 초과면 에러 throw (업로드 차단)
 */
export async function compressImageWithFallback(file: File): Promise<File> {
  try {
    return await compressImage(file);
  } catch (err) {
    logger.warn("이미지 압축 실패로 원본 파일 사용", err, {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
    });
    if (file.size <= TARGET_SIZE_BYTES) {
      return file;
    }
    // 압축 실패는 사용자가 파일을 다시 선택해야 하는 상황이므로 표시 가능한 에러로 전달합니다.
    throw new DisplayError("이미지를 압축할 수 없습니다. 1MB 이하의 이미지를 선택해주세요.");
  }
}

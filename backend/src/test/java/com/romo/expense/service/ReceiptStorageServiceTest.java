package com.romo.expense.service;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ReceiptStorageServiceTest {

    private final ReceiptStorageService service = new ReceiptStorageService(null, null);

    @Test
    void isUserOwnedTempKeyReturnsTrueForOwnKey() {
        // temp/receipts/{userId}/{uuid}.jpg
        assertThat(service.isUserOwnedTempKey("temp/receipts/42/abc123.jpg", 42L)).isTrue();
    }

    @Test
    void isUserOwnedTempKeyReturnsFalseForOtherUsersKey() {
        assertThat(service.isUserOwnedTempKey("temp/receipts/99/abc123.jpg", 42L)).isFalse();
    }

    @Test
    void isUserOwnedTempKeyReturnsFalseForFinalPathKey() {
        assertThat(service.isUserOwnedTempKey("final/receipts/1/2/abc123.jpg", 1L)).isFalse();
    }

    @Test
    void isUserOwnedTempKeyReturnsFalseForNullKey() {
        assertThat(service.isUserOwnedTempKey(null, 42L)).isFalse();
    }

    @Test
    void isUserOwnedTempKeyReturnsFalseForBlankKey() {
        assertThat(service.isUserOwnedTempKey("   ", 42L)).isFalse();
    }

    // ─── uploadTempReceipt 파일 검증 ───────────────────────────────────────

    @Test
    void uploadTempReceiptThrowsWhenFileTooLarge() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.jpg", "image/jpeg", new byte[11 * 1024 * 1024]
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("10MB");
    }

    @Test
    void uploadTempReceiptThrowsWhenContentTypeNotAllowed() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.pdf", "application/pdf", new byte[1024]
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void uploadTempReceiptThrowsWhenContentTypeIsNull() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.jpg", null, new byte[1024]
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void uploadTempReceiptThrowsWhenExtensionNotAllowed() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.exe", "image/jpeg", new byte[1024]
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void uploadTempReceiptPassesValidationForAllowedFile() {
        // 검증은 통과하고 S3 준비 미완(bucket 미설정)으로 IllegalStateException 발생 — IllegalArgumentException이 아님을 확인
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.jpg", "image/jpeg", jpegBytes()
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void uploadTempReceiptThrowsWhenMagicBytesMismatch() {
        // image/jpeg 선언이지만 실제 내용이 이미지가 아닌 경우
        MockMultipartFile file = new MockMultipartFile(
                "file", "malware.jpg", "image/jpeg", new byte[1024]
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("이미지 형식");
    }

    @Test
    void uploadTempReceiptPassesValidationForPng() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.png", "image/png", pngBytes()
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void uploadTempReceiptPassesValidationForWebp() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.webp", "image/webp", webpBytes()
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void uploadTempReceiptPassesValidationForHeic() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.heic", "image/heic", heicBytes("heic")
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void uploadTempReceiptPassesValidationForHeif() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.heif", "image/heif", heicBytes("mif1")
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void uploadTempReceiptThrowsWhenHeicBrandNotRecognized() {
        // ftyp box가 있지만 지원하지 않는 brand (e.g. mp41 = MP4)
        MockMultipartFile file = new MockMultipartFile(
                "file", "receipt.heic", "image/heic", heicBytes("mp41")
        );

        assertThatThrownBy(() -> service.uploadTempReceipt(file, 1L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("이미지 형식");
    }

    private byte[] jpegBytes() {
        byte[] b = new byte[20];
        b[0] = (byte) 0xFF; b[1] = (byte) 0xD8; b[2] = (byte) 0xFF;
        return b;
    }

    private byte[] pngBytes() {
        byte[] b = new byte[20];
        b[0] = (byte) 0x89; b[1] = 0x50; b[2] = 0x4E; b[3] = 0x47;
        b[4] = 0x0D; b[5] = 0x0A; b[6] = 0x1A; b[7] = 0x0A;
        return b;
    }

    private byte[] heicBytes(String brand) {
        byte[] b = new byte[20];
        // box size (placeholder)
        b[0] = 0x00; b[1] = 0x00; b[2] = 0x00; b[3] = 0x18;
        // ftyp
        b[4] = 0x66; b[5] = 0x74; b[6] = 0x79; b[7] = 0x70;
        // major brand (4 ASCII chars)
        byte[] brandBytes = brand.getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        b[8] = brandBytes[0]; b[9] = brandBytes[1]; b[10] = brandBytes[2]; b[11] = brandBytes[3];
        return b;
    }

    private byte[] webpBytes() {
        byte[] b = new byte[20];
        // RIFF
        b[0] = 0x52; b[1] = 0x49; b[2] = 0x46; b[3] = 0x46;
        // file size (placeholder)
        b[4] = 0x00; b[5] = 0x00; b[6] = 0x00; b[7] = 0x00;
        // WEBP
        b[8] = 0x57; b[9] = 0x45; b[10] = 0x42; b[11] = 0x50;
        return b;
    }

    @Test
    void isUserOwnedTempKeyReturnsFalseForPrefixOnlyWithoutTrailingSlash() {
        // "temp/receipts/42" — not followed by "/", so another userId starting with "42" must not match
        assertThat(service.isUserOwnedTempKey("temp/receipts/420/file.jpg", 42L)).isFalse();
    }
}

package com.romo.expense.service;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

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

    @Test
    void isUserOwnedTempKeyReturnsFalseForPrefixOnlyWithoutTrailingSlash() {
        // "temp/receipts/42" — not followed by "/", so another userId starting with "42" must not match
        assertThat(service.isUserOwnedTempKey("temp/receipts/420/file.jpg", 42L)).isFalse();
    }
}

package com.romo.common.util;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

@Component
public class AesEncryptor {

    private final SecretKeySpec secretKey;
    private static final String ALGORITHM = "AES";

    public AesEncryptor(@Value("${romo.crypto.key:default_key_must_be_32_chars_long!!}") String key) {
        // AES 쓸 거니까 키 바이트 배열로 바꾸고 16바이트로 딱 맞춰줌
        byte[] keyBytes = key.getBytes(StandardCharsets.UTF_8);
        byte[] finalKey = new byte[16];
        System.arraycopy(keyBytes, 0, finalKey, 0, Math.min(keyBytes.length, 16));
        this.secretKey = new SecretKeySpec(finalKey, ALGORITHM);
    }

    public String encrypt(String plainText) {
        if (plainText == null) return null;
        try {
            // 암호화 시작. 평문 받아서 AES로 돌리고 Base64로 인코딩해서 내뱉음
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, secretKey);
            byte[] encryptedBytes = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(encryptedBytes);
        } catch (Exception e) {
            // 암호화 망하면 그냥 런타임 에러 던짐
            throw new RuntimeException("암호화 실패했음", e);
        }
    }

    public String decrypt(String encryptedText) {
        if (encryptedText == null) return null;
        try {
            // 복호화 시작. Base64 디코딩하고 AES로 다시 평문으로 돌림
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.DECRYPT_MODE, secretKey);
            byte[] decodedBytes = Base64.getDecoder().decode(encryptedText);
            byte[] decryptedBytes = cipher.doFinal(decodedBytes);
            return new String(decryptedBytes, StandardCharsets.UTF_8);
        } catch (Exception e) {
            // 복호화 안 되면? 아마 이미 평문이거나 키가 바뀐 거니까 그냥 원본 리턴해서 일단 살려둠
            return encryptedText;
        }
    }
}

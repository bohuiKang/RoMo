package com.romo.expense.policy;

import java.util.Set;

/**
 * STT 오디오 업로드 정책 상수 클래스
 */
public final class SttAudioUploadPolicy {

        private SttAudioUploadPolicy() {
        }

        // 허용 MIME type
        public static final Set<String> ALLOWED_MIME_TYPES = Set.of(
                        "audio/webm",
                        "audio/mp4",
                        "audio/mpeg",
                        "audio/wav",
                        "audio/x-wav");

        // 허용 확장자
        public static final Set<String> ALLOWED_EXTENSIONS = Set.of(
                        ".webm",
                        ".m4a",
                        ".mp4",
                        ".mp3",
                        ".wav");

        // 최대 파일 크기: 20MB
        // 추후 운영 정책 확정 시 application.yml 설정값으로 분리 가능하다.
        public static final long MAX_FILE_SIZE = 20L * 1024L * 1024L;

        // 최대 녹음 시간: 60초
        // 실제 60초 자동 중지는 FE MediaRecorder 구현 단계에서 처리하며, BE는 fileSize로 1차 방어한다.
        public static final int MAX_RECORDING_DURATION_SECONDS = 60;

        // S3 key prefix
        public static final String S3_KEY_PREFIX = "stt/audio";

}

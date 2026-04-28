package com.romo.plan.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class PlanThumbnailServiceTest {

    @Mock
    private S3Client s3Client;

    @Mock
    private S3Presigner s3Presigner;

    private PlanThumbnailService planThumbnailService;

    @BeforeEach
    void setUp() {
        planThumbnailService = new PlanThumbnailService(s3Client, s3Presigner);
        ReflectionTestUtils.setField(planThumbnailService, "bucket", "romo-bucket");
        ReflectionTestUtils.setField(planThumbnailService, "region", "ap-northeast-2");
    }

    @Test
    void uploadThumbnailRejectsUnsupportedContentType() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "thumbnail.gif",
                "image/gif",
                "gif".getBytes()
        );

        assertThatThrownBy(() -> planThumbnailService.uploadThumbnail(1L, 10L, file))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("JPG, PNG, WEBP");
    }

    @Test
    void uploadThumbnailRejectsOversizedFile() {
        byte[] content = new byte[5 * 1024 * 1024 + 1];
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "thumbnail.png",
                "image/png",
                content
        );

        assertThatThrownBy(() -> planThumbnailService.uploadThumbnail(1L, 10L, file))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("5MB");
    }

    @Test
    void deleteThumbnailFromS3IgnoresForeignUrl() {
        planThumbnailService.deleteThumbnailFromS3("https://example.com/plans/thumbnails/1/10/file.png");

        verify(s3Client, never()).deleteObject(any(DeleteObjectRequest.class));
    }

    @Test
    void deleteThumbnailFromS3DeletesManagedUrl() {
        planThumbnailService.deleteThumbnailFromS3("https://romo-bucket.s3.ap-northeast-2.amazonaws.com/plans/thumbnails/1/10/file.png");

        verify(s3Client).deleteObject(any(DeleteObjectRequest.class));
    }
}

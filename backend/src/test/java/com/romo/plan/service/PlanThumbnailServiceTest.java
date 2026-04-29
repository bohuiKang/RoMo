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

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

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

    @Test
    void getPresignedUrlReturnsUrlFromPresigner() throws java.net.MalformedURLException {
        // given
        String key = "plans/thumbnails/1/10/file.png";
        java.net.URL mockUrl = new java.net.URL("https://romo-bucket.s3.ap-northeast-2.amazonaws.com/" + key + "?token=abc");
        software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest mockResponse = mock(software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest.class);
        
        when(mockResponse.url()).thenReturn(mockUrl);
        when(s3Presigner.presignGetObject(any(software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest.class)))
                .thenReturn(mockResponse);

        // when
        String result = planThumbnailService.getPresignedUrl(key);

        // then
        assertThat(result).isEqualTo(mockUrl.toString());
        verify(s3Presigner).presignGetObject(any(software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest.class));
    }

    @Test
    void getPresignedUrlReturnsPublicAssetPathAsIs() {
        String result = planThumbnailService.getPresignedUrl("/images/default-plan.svg");

        assertThat(result).isEqualTo("/images/default-plan.svg");
        verify(s3Presigner, never()).presignGetObject(any(software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest.class));
    }

    @Test
    void getPresignedUrlReturnsNullForBlankKey() {
        String result = planThumbnailService.getPresignedUrl(" ");

        assertThat(result).isNull();
        verify(s3Presigner, never()).presignGetObject(any(software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest.class));
    }

    @Test
    void getPresignedUrlDoesNotTreatProtocolRelativeUrlAsPublicAssetPath() {
        String result = planThumbnailService.getPresignedUrl("//cdn.example.com/default-plan.svg");

        assertThat(result).isNull();
        verify(s3Presigner).presignGetObject(any(software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest.class));
    }

    @Test
    void getPresignedUrlDoesNotTreatRelativeDotPathAsPublicAssetPath() {
        String result = planThumbnailService.getPresignedUrl("./images/default-plan.svg");

        assertThat(result).isNull();
        verify(s3Presigner).presignGetObject(any(software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest.class));
    }
}

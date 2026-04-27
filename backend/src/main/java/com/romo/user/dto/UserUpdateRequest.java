package com.romo.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * 프로필 수정 DTO (닉네임)
 */
@Getter
@Setter
@NoArgsConstructor
@Schema(description = "프로필 수정 요청 DTO")
public class UserUpdateRequest {

    @Size(max = 20, message = "사용자명은 20자 이내여야 합니다.")
    @Schema(description = "변경할 사용자 닉네임", example = "새로운로모")
    private String username;

    @Schema(description = "은행명", example = "우리은행")
    private String bankName;

    @Schema(description = "계좌번호", example = "1002-123-456789")
    private String accountNumber;

    @Schema(description = "프로필 이미지 URL", example = "https://example.com/image.png")
    private String profileImageUrl;
}

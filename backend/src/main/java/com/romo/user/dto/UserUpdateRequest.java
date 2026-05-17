package com.romo.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

/**
 * 프로필 수정 DTO (닉네임)
 */
@Getter
@Setter
@ToString
@NoArgsConstructor
@Schema(description = "프로필 수정 요청 DTO")
public class UserUpdateRequest {

    @Size(max = 20, message = "사용자명은 20자 이내여야 합니다.")
    @Schema(description = "변경할 사용자 닉네임", example = "새로운로모")
    private String username;

    @Schema(description = "은행명", example = "우리은행")
    private String bankName;

    @ToString.Exclude
    @Pattern(regexp = "^[0-9]{8,20}$", message = "계좌번호는 하이픈(-) 없이 8~20자리의 숫자만 입력 가능합니다.")
    @Schema(description = "계좌번호 (하이픈 없이 숫자만)", example = "1002123456789")
    private String accountNumber;

    @Schema(description = "프로필 이미지 URL", example = "https://example.com/image.png")
    private String profileImageUrl;
}

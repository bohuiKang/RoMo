package com.romo.auth.dto;
 
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
 
/**
 * OAuth loginCode 교환 요청 DTO
 */
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class OAuthExchangeRequest {
    @NotBlank(message = "로그인 코드는 필수입니다.")
    private String code;
}

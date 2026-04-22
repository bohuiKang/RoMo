package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class TransferOwnerRequest {

    @Schema(description = "새 owner가 될 사용자 ID", example = "10")
    @NotNull(message = "새 owner 사용자 ID는 필수입니다.")
    private Long newOwnerUserId;
}

package com.romo.plan.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class PlanPublicEditAllowedUpdateRequest {

    @NotNull
    private Boolean isPublicEditAllowed;
}

package com.romo.common.dto;

import java.util.List;

public record PageResponse<T>(
        List<T> content,
        long totalElements,
        int totalPages,
        boolean hasNext
) {
    public static <T> PageResponse<T> of(List<T> content, long totalElements, int totalPages, boolean hasNext) {
        return new PageResponse<>(content, totalElements, totalPages, hasNext);
    }
}

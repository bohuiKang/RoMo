package com.romo.statistics.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.statistics.dto.OverallStatisticsResponse;
import com.romo.statistics.service.StatisticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/statistics")
@RequiredArgsConstructor
public class StatisticsController {

    private final StatisticsService statisticsService;
    private final SecurityUtil securityUtil;

    @GetMapping("/overall")
    public ResponseEntity<ApiResponse<OverallStatisticsResponse>> getOverallStatistics(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.USER_NOT_FOUND);
        }

        OverallStatisticsResponse response = statisticsService.getOverallStatistics(userId);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "전체 통계 조회 완료", response));
    }
}

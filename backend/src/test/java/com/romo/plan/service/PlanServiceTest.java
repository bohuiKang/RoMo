package com.romo.plan.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.dto.PlanUpdateRequest;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlanServiceTest {

    @Mock
    private PlanRepository planRepository;

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private PlanThumbnailService planThumbnailService;

    @InjectMocks
    private PlanService planService;

    @Test
    void deletePlanDeletesMembersBeforePlan() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.deletePlan(ownerId, planId);

        InOrder inOrder = inOrder(memberRepository, planRepository);
        inOrder.verify(memberRepository).deleteByPlanId(planId);
        inOrder.verify(planRepository).delete(plan);
    }

    @Test
    void deletePlanRejectsNonOwner() {
        Long nonOwnerId = 2L;
        Long planId = 10L;

        when(planRepository.findByIdAndOwnerId(planId, nonOwnerId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> planService.deletePlan(nonOwnerId, planId))
                .isInstanceOfSatisfying(CustomException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PLAN_NOT_FOUND));

        verify(memberRepository, never()).deleteByPlanId(planId);
        verify(planRepository, never()).delete(org.mockito.ArgumentMatchers.any(Plan.class));
    }

    @Test
    void deletePlanAllowsOwnerDeletionWithoutActiveMemberCountCheck() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.deletePlan(ownerId, planId);

        InOrder inOrder = inOrder(memberRepository, planRepository);
        inOrder.verify(memberRepository).deleteByPlanId(planId);
        inOrder.verify(planRepository).delete(plan);
    }

    @Test
    void updatePlanDeletesOldThumbnailWhenThumbnailChanges() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);
        PlanUpdateRequest request = new PlanUpdateRequest();

        ReflectionTestUtils.setField(plan, "thumbnail", "https://bucket.s3.ap-northeast-2.amazonaws.com/plans/thumbnails/1/10/old.png");
        ReflectionTestUtils.setField(request, "title", "updated");
        ReflectionTestUtils.setField(request, "thumbnail", "https://bucket.s3.ap-northeast-2.amazonaws.com/plans/thumbnails/1/10/new.png");
        ReflectionTestUtils.setField(request, "planStart", LocalDate.now());
        ReflectionTestUtils.setField(request, "planEnd", LocalDate.now());

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.updatePlan(ownerId, planId, request);

        verify(planThumbnailService).deleteThumbnailFromS3("https://bucket.s3.ap-northeast-2.amazonaws.com/plans/thumbnails/1/10/old.png");
    }

    @Test
    void updatePublicEditAllowedChangesOnlyPublicEditAllowed() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.updatePublicEditAllowed(ownerId, planId, false);

        assertThat(plan.isPublicEditAllowed()).isFalse();
    }

    private Plan plan(Long planId, Long ownerId) {
        Plan plan = Plan.builder()
                .title("plan")
                .ownerId(ownerId)
                .type(PlanType.MEETING)
                .planStart(LocalDate.now())
                .build();
        ReflectionTestUtils.setField(plan, "id", planId);
        return plan;
    }
}

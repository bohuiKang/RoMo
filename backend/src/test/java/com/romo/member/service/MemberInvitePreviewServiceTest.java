package com.romo.member.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.member.dto.InvitePreviewResponse;
import com.romo.member.dto.TempMemberCreateRequest;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.notification.service.NotificationService;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.service.PlanService;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import com.romo.user.service.ProfileImageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MemberInvitePreviewServiceTest {

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private PlanService planService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private ProfileImageService profileImageService;

    @InjectMocks
    private MemberService memberService;

    @Test
    void getInvitePreviewReturnsUnauthenticatedCurrentUserState() {
        Plan plan = plan(1L, 100L, PlanStatus.ACTIVE);
        Member ownerMember = member(10L, plan.getId(), 100L);
        Member tempMember = Member.createTemp(plan.getId(), "temp-member");
        ReflectionTestUtils.setField(tempMember, "id", 11L);
        User owner = user(100L, "owner");

        when(planService.getPlanByInviteToken("invite-token")).thenReturn(plan);
        when(memberRepository.findActiveMembersWithUsersByPlanId(plan.getId()))
                .thenReturn(List.<Object[]>of(
                        new Object[]{ownerMember, owner},
                        new Object[]{tempMember, null}
                ));

        InvitePreviewResponse response = memberService.getInvitePreview("invite-token", null);

        assertThat(response.getCurrentUser().isAuthenticated()).isFalse();
        assertThat(response.getCurrentUser().getMemberId()).isNull();
        assertThat(response.getCurrentUser().getMemberStatus()).isNull();
        assertThat(response.getCurrentUser().isAlreadyJoined()).isFalse();
        assertThat(response.getCurrentUser().isCanJoin()).isTrue();
        assertThat(response.getSelectableTempMembers()).hasSize(1);
        assertThat(response.getSelectableTempMembers().get(0).getUsername()).isEqualTo("temp-member");
    }

    @Test
    void getInvitePreviewReturnsAlreadyJoinedStateForActiveMember() {
        Long currentUserId = 200L;
        Plan plan = plan(1L, 100L, PlanStatus.ACTIVE);
        Member currentMember = member(20L, plan.getId(), currentUserId);
        User currentUser = user(currentUserId, "member");

        when(planService.getPlanByInviteToken("invite-token")).thenReturn(plan);
        when(memberRepository.findActiveMembersWithUsersByPlanId(plan.getId()))
                .thenReturn(List.<Object[]>of(new Object[]{currentMember, currentUser}));
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), currentUserId))
                .thenReturn(Optional.of(currentMember));

        InvitePreviewResponse response = memberService.getInvitePreview("invite-token", currentUserId);

        assertThat(response.getCurrentUser().isAuthenticated()).isTrue();
        assertThat(response.getCurrentUser().getMemberId()).isEqualTo(currentMember.getId());
        assertThat(response.getCurrentUser().getMemberStatus()).isEqualTo(MemberStatus.ACTIVE.name());
        assertThat(response.getCurrentUser().isAlreadyJoined()).isTrue();
        assertThat(response.getCurrentUser().isCanJoin()).isFalse();
    }

    @Test
    void joinPlanRejectsNewMemberWhenPlanAlreadyHas10ActiveMembers() {
        Long userId = 200L;
        Plan plan = plan(1L, 100L, PlanStatus.ACTIVE);
        User user = user(userId, "member");

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), userId)).thenReturn(Optional.empty());
        when(memberRepository.countByPlanIdAndStatus(plan.getId(), MemberStatus.ACTIVE)).thenReturn(10L);

        assertThatThrownBy(() -> memberService.joinPlan(userId, "invite-token", null))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_LIMIT_EXCEEDED);

        verify(memberRepository, never()).save(any(Member.class));
    }

    @Test
    void createTempMemberRejectsWhenPlanAlreadyHas10ActiveMembers() {
        Long ownerId = 100L;
        Plan plan = plan(1L, ownerId, PlanStatus.ACTIVE);
        TempMemberCreateRequest request = new TempMemberCreateRequest();
        ReflectionTestUtils.setField(request, "displayName", "temp");

        when(planService.getPlanForUpdate(plan.getId())).thenReturn(plan);
        when(memberRepository.countByPlanIdAndStatus(plan.getId(), MemberStatus.ACTIVE)).thenReturn(10L);

        assertThatThrownBy(() -> memberService.createTempMember(ownerId, plan.getId(), request))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_LIMIT_EXCEEDED);

        verify(memberRepository, never()).save(any(Member.class));
    }

    private Plan plan(Long planId, Long ownerId, PlanStatus status) {
        Plan plan = Plan.builder()
                .title("plan")
                .ownerId(ownerId)
                .type(PlanType.MEETING)
                .planStart(LocalDate.now())
                .build();
        ReflectionTestUtils.setField(plan, "id", planId);
        ReflectionTestUtils.setField(plan, "status", status);
        return plan;
    }

    private Member member(Long memberId, Long planId, Long userId) {
        Member member = Member.builder()
                .planId(planId)
                .userId(userId)
                .build();
        ReflectionTestUtils.setField(member, "id", memberId);
        return member;
    }

    private User user(Long userId, String username) {
        User user = User.builder()
                .email(username + "@romo.com")
                .username(username)
                .role(User.Role.ROLE_USER)
                .build();
        ReflectionTestUtils.setField(user, "id", userId);
        return user;
    }
}

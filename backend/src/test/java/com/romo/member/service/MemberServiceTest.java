package com.romo.member.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.member.dto.InviteLinkResponse;
import com.romo.member.dto.MemberResponse;
import com.romo.member.dto.TempMemberCreateRequest;
import com.romo.member.dto.TempMemberUpdateRequest;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.entity.MemberType;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MemberServiceTest {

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
    void getMembersReturnsActiveMembers() {
        Long ownerId = 1L;
        Long memberUserId = 2L;
        Plan plan = plan(1L, ownerId);
        Member ownerMember = member(10L, plan.getId(), ownerId);
        Member activeMember = member(11L, plan.getId(), memberUserId);
        Member tempMember = Member.createTemp(plan.getId(), "Temp User");
        ReflectionTestUtils.setField(tempMember, "id", 12L);
        User owner = user(ownerId, "owner");
        User member = user(memberUserId, "member");

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.findActiveMembersWithUsersByPlanId(plan.getId()))
                .thenReturn(List.of(
                        new Object[]{ownerMember, owner},
                        new Object[]{activeMember, member},
                        new Object[]{tempMember, null}
                ));

        List<MemberResponse> responses = memberService.getMembers(ownerId, plan.getId());

        assertThat(responses).hasSize(3);
        assertThat(responses)
                .extracting(MemberResponse::getUserId)
                .containsExactly(ownerId, memberUserId, null);
        assertThat(responses.get(0).isOwner()).isTrue();
        assertThat(responses.get(1).isOwner()).isFalse();
        assertThat(responses.get(2).isOwner()).isFalse();
        assertThat(responses.get(2).getUsername()).isEqualTo("Temp User");
        assertThat(responses.get(2).getMemberType()).isEqualTo("TEMP");
    }

    @Test
    void getMembersRejectsNonMember() {
        Long ownerId = 1L;
        Long nonMemberId = 3L;
        Plan plan = plan(1L, ownerId);

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.existsByPlanIdAndUserIdAndStatus(plan.getId(), nonMemberId, MemberStatus.ACTIVE))
                .thenReturn(false);

        assertThatThrownBy(() -> memberService.getMembers(nonMemberId, plan.getId()))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.MEMBER_ACCESS_DENIED);
    }

    @Test
    void createInviteLinkReusesExistingInviteToken() {
        Long userId = 2L;
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "inviteToken", "existing-invite-token");

        when(memberRepository.existsByPlanIdAndUserIdAndStatus(plan.getId(), userId, MemberStatus.ACTIVE))
                .thenReturn(true);
        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(planService.createInviteLink(userId, plan.getId(), "existing-invite-token"))
                .thenReturn("existing-invite-token");

        InviteLinkResponse response = memberService.createInviteLink(userId, plan.getId());

        assertThat(response.getInviteToken()).isEqualTo("existing-invite-token");
        assertThat(response.getInviteUrl()).isEqualTo("https://zeromemo.site/invite/existing-invite-token");
        verify(planService).createInviteLink(userId, plan.getId(), "existing-invite-token");
    }

    @Test
    void createInviteLinkCreatesInviteTokenOnlyWhenMissing() {
        Long userId = 2L;
        Plan plan = plan(1L, 1L);

        when(memberRepository.existsByPlanIdAndUserIdAndStatus(plan.getId(), userId, MemberStatus.ACTIVE))
                .thenReturn(true);
        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(planService.createInviteLink(eq(userId), eq(plan.getId()), any(String.class)))
                .thenAnswer(invocation -> invocation.getArgument(2));

        InviteLinkResponse response = memberService.createInviteLink(userId, plan.getId());

        assertThat(response.getInviteToken())
                .hasSizeGreaterThanOrEqualTo(27)
                .matches("^[A-Za-z0-9_-]+$")
                .doesNotContain("romo-plan-");
        assertThat(response.getInviteUrl())
                .startsWith("https://zeromemo.site/invite/")
                .endsWith(response.getInviteToken());
    }

    @Test
    void activeMemberCanCreateInviteLink() {
        Long activeMemberId = 2L;
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "inviteToken", "invite-token");

        when(memberRepository.existsByPlanIdAndUserIdAndStatus(plan.getId(), activeMemberId, MemberStatus.ACTIVE))
                .thenReturn(true);
        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(planService.createInviteLink(activeMemberId, plan.getId(), "invite-token")).thenReturn("invite-token");

        InviteLinkResponse response = memberService.createInviteLink(activeMemberId, plan.getId());

        assertThat(response.getInviteToken()).isEqualTo("invite-token");
        assertThat(response.getInviteUrl()).isEqualTo("https://zeromemo.site/invite/invite-token");
    }

    @Test
    void joinPlanReactivatesLeftMember() {
        Long userId = 2L;
        Plan plan = plan(1L, 1L);
        Member leftMember = member(10L, plan.getId(), userId);
        leftMember.leave();
        User user = user(userId, "member");

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), userId)).thenReturn(Optional.of(leftMember));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        MemberResponse response = memberService.joinPlan(userId, "invite-token", null);

        assertThat(leftMember.getStatus()).isEqualTo(MemberStatus.ACTIVE);
        assertThat(leftMember.getLeftAt()).isNull();
        assertThat(response.getUserId()).isEqualTo(userId);
        verify(memberRepository, never()).save(leftMember);
    }

    @Test
    void joinPlanRejectsAlreadyActiveMemberOnActivePlan() {
        Long userId = 2L;
        Plan plan = plan(1L, 1L);
        Member activeMember = member(10L, plan.getId(), userId);
        User user = user(userId, "member");

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), userId)).thenReturn(Optional.of(activeMember));

        assertThatThrownBy(() -> memberService.joinPlan(userId, "invite-token", null))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.MEMBER_ALREADY_ACTIVE);
    }

    @Test
    void joinPlanRejectsClosedPlan() {
        Long userId = 2L;
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);

        assertThatThrownBy(() -> memberService.joinPlan(userId, "invite-token", null))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PLAN_CLOSED);

        verify(memberRepository, never()).findByPlanIdAndUserId(any(), any());
    }

    @Test
    void joinPlanRejectsClosedPlanEvenForLeftMember() {
        Long userId = 2L;
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);

        assertThatThrownBy(() -> memberService.joinPlan(userId, "invite-token", null))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PLAN_CLOSED);

        verify(memberRepository, never()).findByPlanIdAndUserId(any(), any());
    }

    @Test
    void transferOwnerSucceedsWhenNewOwnerIsActiveMember() {
        Long ownerId = 1L;
        Long newOwnerId = 2L;
        Plan plan = plan(1L, ownerId);

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.existsByPlanIdAndUserIdAndStatus(plan.getId(), newOwnerId, MemberStatus.ACTIVE))
                .thenReturn(true);

        memberService.transferOwner(ownerId, plan.getId(), newOwnerId);

        verify(planService).changeOwner(plan.getId(), ownerId, newOwnerId);
    }

    @Test
    void transferOwnerRejectsNonOwner() {
        Long ownerId = 1L;
        Long nonOwnerId = 2L;
        Long newOwnerId = 3L;
        Plan plan = plan(1L, ownerId);

        when(planService.getPlan(plan.getId())).thenReturn(plan);

        assertThatThrownBy(() -> memberService.transferOwner(nonOwnerId, plan.getId(), newOwnerId))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void leavePlanMarksRegularMemberLeft() {
        Long ownerId = 1L;
        Long memberId = 2L;
        Plan plan = plan(1L, ownerId);
        Member member = member(10L, plan.getId(), memberId);

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.findByPlanIdAndUserIdAndStatus(plan.getId(), memberId, MemberStatus.ACTIVE))
                .thenReturn(Optional.of(member));

        memberService.leavePlan(memberId, plan.getId());

        assertThat(member.getStatus()).isEqualTo(MemberStatus.LEFT);
        assertThat(member.getLeftAt()).isNotNull();
        verify(planService, never()).deletePlanByMemberService(plan.getId());
    }

    @Test
    void leavePlanDeletesPlanWhenOwnerIsLastActiveMember() {
        Long ownerId = 1L;
        Plan plan = plan(1L, ownerId);
        Member ownerMember = member(10L, plan.getId(), ownerId);

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.findByPlanIdAndUserIdAndStatus(plan.getId(), ownerId, MemberStatus.ACTIVE))
                .thenReturn(Optional.of(ownerMember));
        // existsByPlanIdAndUserIdNotAndTypeAndStatus returns false by default → no other REAL members

        memberService.leavePlan(ownerId, plan.getId());

        assertThat(ownerMember.getStatus()).isEqualTo(MemberStatus.LEFT);
        assertThat(ownerMember.getLeftAt()).isNotNull();
        verify(planService).deletePlanByMemberService(plan.getId());
    }

    @Test
    void leavePlanRejectsOwnerWhenOtherActiveMemberExists() {
        Long ownerId = 1L;
        Plan plan = plan(1L, ownerId);
        Member ownerMember = member(10L, plan.getId(), ownerId);

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.findByPlanIdAndUserIdAndStatus(plan.getId(), ownerId, MemberStatus.ACTIVE))
                .thenReturn(Optional.of(ownerMember));
        when(memberRepository.existsByPlanIdAndUserIdNotAndTypeAndStatus(
                plan.getId(), ownerId, MemberType.REAL, MemberStatus.ACTIVE)).thenReturn(true);

        assertThatThrownBy(() -> memberService.leavePlan(ownerId, plan.getId()))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_LEAVE_NOT_ALLOWED);

        assertThat(ownerMember.getStatus()).isEqualTo(MemberStatus.ACTIVE);
        verify(planService, never()).deletePlanByMemberService(plan.getId());
    }

    @Test
    void reissueInviteLinkSucceedsForOwner() {
        Long ownerId = 1L;
        Plan plan = plan(1L, ownerId);

        when(planService.reissueInviteToken(eq(ownerId), eq(plan.getId()), any(String.class)))
                .thenReturn("new-token");

        InviteLinkResponse response = memberService.reissueInviteLink(ownerId, plan.getId());

        assertThat(response.getInviteToken()).isEqualTo("new-token");
        assertThat(response.getInviteUrl()).isEqualTo("https://zeromemo.site/invite/new-token");
    }

    @Test
    void reissueInviteLinkRejectsNonOwner() {
        Long ownerId = 1L;
        Long memberId = 2L;
        Plan plan = plan(1L, ownerId);

        when(planService.reissueInviteToken(eq(memberId), eq(plan.getId()), any(String.class)))
                .thenThrow(new CustomException(ErrorCode.OWNER_REQUIRED));

        assertThatThrownBy(() -> memberService.reissueInviteLink(memberId, plan.getId()))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void reissueInviteLinkRejectsNonMember() {
        Long nonMemberId = 3L;
        Long planId = 1L;

        when(planService.reissueInviteToken(eq(nonMemberId), eq(planId), any(String.class)))
                .thenThrow(new CustomException(ErrorCode.OWNER_REQUIRED));

        assertThatThrownBy(() -> memberService.reissueInviteLink(nonMemberId, planId))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void joinPlanFailsWithOldTokenAfterReissue() {
        String oldToken = "old-token";
        Long userId = 2L;

        when(planService.getPlanByInviteTokenForUpdate(oldToken))
                .thenThrow(new CustomException(ErrorCode.INVALID_INVITE_LINK));

        assertThatThrownBy(() -> memberService.joinPlan(userId, oldToken, null))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_INVITE_LINK);
    }

    @Test
    void createTempMemberSucceedsForOwner() {
        Long ownerId = 1L;
        Plan plan = plan(1L, ownerId);
        TempMemberCreateRequest request = new TempMemberCreateRequest();
        ReflectionTestUtils.setField(request, "displayName", "Temp User");

        when(planService.getPlanForUpdate(plan.getId())).thenReturn(plan);
        when(memberRepository.save(any(Member.class))).thenAnswer(invocation -> {
            Member saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 100L);
            return saved;
        });

        MemberResponse response = memberService.createTempMember(ownerId, plan.getId(), request);

        assertThat(response.getMemberId()).isEqualTo(100L);
        assertThat(response.getUsername()).isEqualTo("Temp User");
        assertThat(response.getMemberType()).isEqualTo("TEMP");
        assertThat(response.isOwner()).isFalse();
    }

    @Test
    void createTempMemberRejectsNonOwner() {
        Long nonOwnerId = 2L;
        Plan plan = plan(1L, 1L);
        TempMemberCreateRequest request = new TempMemberCreateRequest();

        when(planService.getPlanForUpdate(plan.getId())).thenReturn(plan);

        assertThatThrownBy(() -> memberService.createTempMember(nonOwnerId, plan.getId(), request))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void updateTempMemberSucceedsForOwner() {
        Long ownerId = 1L;
        Long memberId = 100L;
        Plan plan = plan(1L, ownerId);
        Member tempMember = Member.createTemp(plan.getId(), "Old Name");
        ReflectionTestUtils.setField(tempMember, "id", memberId);
        TempMemberUpdateRequest request = new TempMemberUpdateRequest();
        ReflectionTestUtils.setField(request, "displayName", "New Name");

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.findById(memberId)).thenReturn(Optional.of(tempMember));

        MemberResponse response = memberService.updateTempMember(ownerId, plan.getId(), memberId, request);

        assertThat(response.getUsername()).isEqualTo("New Name");
        assertThat(tempMember.getDisplayName()).isEqualTo("New Name");
    }

    @Test
    void deleteTempMemberMarksRemovedWhenUsageHistoryUnknown() {
        Long ownerId = 1L;
        Long memberId = 100L;
        Plan plan = plan(1L, ownerId);
        Member tempMember = Member.createTemp(plan.getId(), "Temp Name");
        ReflectionTestUtils.setField(tempMember, "id", memberId);

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.findById(memberId)).thenReturn(Optional.of(tempMember));

        memberService.deleteTempMember(ownerId, plan.getId(), memberId);

        assertThat(tempMember.getStatus()).isEqualTo(MemberStatus.REMOVED);
        verify(memberRepository, never()).delete(tempMember);
    }

    @Test
    void joinPlanWithTempMemberIdSucceeds() {
        Long userId = 2L;
        Long tempMemberId = 100L;
        Plan plan = plan(1L, 1L);
        Member tempMember = Member.createTemp(plan.getId(), "Temp Name");
        ReflectionTestUtils.setField(tempMember, "id", tempMemberId);
        User user = user(userId, "realUser");

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), userId)).thenReturn(Optional.empty());
        when(memberRepository.findById(tempMemberId)).thenReturn(Optional.of(tempMember));

        MemberResponse response = memberService.joinPlan(userId, "invite-token", tempMemberId);

        assertThat(tempMember.getType()).isEqualTo(com.romo.member.entity.MemberType.REAL);
        assertThat(tempMember.getUserId()).isEqualTo(userId);
        assertThat(tempMember.getDisplayName()).isEqualTo("realUser");
        assertThat(response.getUserId()).isEqualTo(userId);
    }

    @Test
    void updateTempMemberRejectsRealMember() {
        Long ownerId = 1L;
        Long realMemberId = 11L;
        Plan plan = plan(1L, ownerId);
        Member realMember = member(realMemberId, plan.getId(), 2L);
        TempMemberUpdateRequest request = new TempMemberUpdateRequest();
        ReflectionTestUtils.setField(request, "displayName", "New Name");

        when(planService.getPlan(plan.getId())).thenReturn(plan);
        when(memberRepository.findById(realMemberId)).thenReturn(Optional.of(realMember));

        assertThatThrownBy(() -> memberService.updateTempMember(ownerId, plan.getId(), realMemberId, request))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.NOT_TEMP_MEMBER);
    }

    @Test
    void joinPlanWithNonExistentTempMemberIdThrowsMemberNotFound() {
        Long userId = 2L;
        Long nonExistentId = 999L;
        Plan plan = plan(1L, 1L);
        User user = user(userId, "realUser");

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), userId)).thenReturn(Optional.empty());
        when(memberRepository.findById(nonExistentId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> memberService.joinPlan(userId, "invite-token", nonExistentId))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.MEMBER_NOT_FOUND);
    }

    @Test
    void joinPlanWithRealMemberIdAsTempThrowsNotTempMember() {
        Long userId = 2L;
        Long realMemberId = 11L;
        Plan plan = plan(1L, 1L);
        Member realMember = member(realMemberId, plan.getId(), 3L);
        User user = user(userId, "realUser");

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), userId)).thenReturn(Optional.empty());
        when(memberRepository.findById(realMemberId)).thenReturn(Optional.of(realMember));

        assertThatThrownBy(() -> memberService.joinPlan(userId, "invite-token", realMemberId))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.NOT_TEMP_MEMBER);
    }

    @Test
    void joinPlanWithRemovedTempMemberIdThrowsAlreadyRemoved() {
        Long userId = 2L;
        Long removedMemberId = 100L;
        Plan plan = plan(1L, 1L);
        Member removedTemp = Member.createTemp(plan.getId(), "Removed Temp");
        ReflectionTestUtils.setField(removedTemp, "id", removedMemberId);
        removedTemp.remove();
        User user = user(userId, "realUser");

        when(planService.getPlanByInviteTokenForUpdate("invite-token")).thenReturn(plan);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(memberRepository.findByPlanIdAndUserId(plan.getId(), userId)).thenReturn(Optional.empty());
        when(memberRepository.findById(removedMemberId)).thenReturn(Optional.of(removedTemp));

        assertThatThrownBy(() -> memberService.joinPlan(userId, "invite-token", removedMemberId))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.ALREADY_REMOVED);
    }

    // ─── A-4: CLOSED 플랜 쓰기 차단 ────────────────────────────────────────

    @Test
    void createTempMemberThrowsWhenPlanIsClosed() {
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);
        when(planService.getPlanForUpdate(1L)).thenReturn(plan);

        assertThatThrownBy(() -> memberService.createTempMember(1L, 1L, new TempMemberCreateRequest()))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PLAN_CLOSED);

        verify(memberRepository, never()).save(any());
    }

    @Test
    void updateTempMemberThrowsWhenPlanIsClosed() {
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);
        when(planService.getPlan(1L)).thenReturn(plan);

        assertThatThrownBy(() -> memberService.updateTempMember(1L, 1L, 100L, new TempMemberUpdateRequest()))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PLAN_CLOSED);

        verify(memberRepository, never()).findById(any());
    }

    @Test
    void deleteTempMemberThrowsWhenPlanIsClosed() {
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);
        when(planService.getPlan(1L)).thenReturn(plan);

        assertThatThrownBy(() -> memberService.deleteTempMember(1L, 1L, 100L))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PLAN_CLOSED);

        verify(memberRepository, never()).findById(any());
    }

    @Test
    void createTempMemberRejectsNonOwnerBeforeCheckingPlanStatus() {
        // validateOwner가 validatePlanNotClosed보다 먼저 실행되므로
        // 비소유자는 플랜이 CLOSED여도 OWNER_REQUIRED를 받아야 한다
        Long nonOwnerId = 2L;
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);
        when(planService.getPlanForUpdate(1L)).thenReturn(plan);

        assertThatThrownBy(() -> memberService.createTempMember(nonOwnerId, 1L, new TempMemberCreateRequest()))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void updateTempMemberRejectsNonOwnerBeforeCheckingPlanStatus() {
        Long nonOwnerId = 2L;
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);
        when(planService.getPlan(1L)).thenReturn(plan);

        assertThatThrownBy(() -> memberService.updateTempMember(nonOwnerId, 1L, 100L, new TempMemberUpdateRequest()))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void deleteTempMemberRejectsNonOwnerBeforeCheckingPlanStatus() {
        Long nonOwnerId = 2L;
        Plan plan = plan(1L, 1L);
        ReflectionTestUtils.setField(plan, "status", PlanStatus.CLOSED);
        when(planService.getPlan(1L)).thenReturn(plan);

        assertThatThrownBy(() -> memberService.deleteTempMember(nonOwnerId, 1L, 100L))
                .isInstanceOf(CustomException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.OWNER_REQUIRED);
    }

    // ─── helpers ────────────────────────────────────────────────────────────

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

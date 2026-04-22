package com.romo.member.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.member.dto.InviteLinkResponse;
import com.romo.member.dto.MemberResponse;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.service.PlanService;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MemberService {

    private final MemberRepository memberRepository;
    private final PlanService planService;
    private final UserRepository userRepository;

    public List<MemberResponse> getMembers(Long currentUserId, Long planId) {
        Plan plan = planService.getPlan(planId);
        validateActiveMemberOrOwner(plan, currentUserId);

        List<Member> members = memberRepository.findAllByPlanIdAndStatus(planId, MemberStatus.ACTIVE);
        Map<Long, User> usersById = userRepository.findAllById(
                        members.stream().map(Member::getUserId).toList()
                ).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        return members.stream()
                .map(member -> MemberResponse.from(
                        member,
                        usersById.get(member.getUserId()),
                        plan.getOwnerId()
                ))
                .toList();
    }

    @Transactional
    public InviteLinkResponse createInviteLink(Long currentUserId, Long planId) {
        validateActiveMember(planId, currentUserId);

        Plan plan = planService.getPlan(planId);
        String shareUrl = plan.getShareUrl();
        if (shareUrl == null || shareUrl.isBlank()) {
            shareUrl = "romo-plan-" + planId + "-" + UUID.randomUUID();
        }

        String savedShareUrl = planService.createInviteLink(currentUserId, planId, shareUrl);

        return InviteLinkResponse.builder()
                .planId(planId)
                .shareUrl(savedShareUrl)
                .build();
    }

    @Transactional
    public MemberResponse joinPlan(Long currentUserId, String shareUrl) {
        Plan plan = planService.getPlanByShareUrl(shareUrl);
        Member member = memberRepository.findByPlanIdAndUserId(plan.getId(), currentUserId)
                .map(existingMember -> {
                    if (existingMember.getStatus() == MemberStatus.ACTIVE) {
                        throw new CustomException(ErrorCode.MEMBER_ALREADY_ACTIVE);
                    }
                    existingMember.activate();
                    return existingMember;
                })
                .orElseGet(() -> memberRepository.save(Member.builder()
                        .planId(plan.getId())
                        .userId(currentUserId)
                        .build()));

        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new CustomException(ErrorCode.USER_NOT_FOUND));

        return MemberResponse.from(member, user, plan.getOwnerId());
    }

    @Transactional
    public void transferOwner(Long currentUserId, Long planId, Long newOwnerUserId) {
        Plan plan = planService.getPlan(planId);
        validateOwner(plan, currentUserId);
        validateActiveMember(planId, newOwnerUserId);

        planService.changeOwner(planId, currentUserId, newOwnerUserId);
    }

    @Transactional
    public void leavePlan(Long currentUserId, Long planId) {
        Plan plan = planService.getPlan(planId);
        Member member = memberRepository.findByPlanIdAndUserIdAndStatus(planId, currentUserId, MemberStatus.ACTIVE)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        if (plan.getOwnerId().equals(currentUserId)) {
            long activeMemberCount = memberRepository.countByPlanIdAndStatus(planId, MemberStatus.ACTIVE);
            if (activeMemberCount > 1) {
                throw new CustomException(ErrorCode.OWNER_LEAVE_NOT_ALLOWED);
            }

            member.leave();
            planService.deletePlanByMemberService(planId);
            return;
        }

        member.leave();
    }

    private void validateActiveMemberOrOwner(Plan plan, Long userId) {
        if (plan.getOwnerId().equals(userId)) {
            return;
        }
        validateActiveMember(plan.getId(), userId);
    }

    private void validateActiveMember(Long planId, Long userId) {
        if (!memberRepository.existsByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }
    }

    private void validateOwner(Plan plan, Long userId) {
        if (!plan.getOwnerId().equals(userId)) {
            throw new CustomException(ErrorCode.OWNER_REQUIRED);
        }
    }
}

package com.romo.member.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.member.dto.InviteLinkResponse;
import com.romo.member.dto.InvitePreviewCurrentUserResponse;
import com.romo.member.dto.InvitePreviewMemberResponse;
import com.romo.member.dto.InvitePreviewResponse;
import com.romo.member.dto.MemberResponse;
import com.romo.member.dto.TempMemberCreateRequest;
import com.romo.member.dto.TempMemberUpdateRequest;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberType;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.notification.service.NotificationService;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.service.PlanService;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * 플랜 멤버 관리 서비스
 *
 * [주요 정책]
 * 1. memberId 식별자 정책:
 *    - memberId는 지출(Expense), 예산(Budget), 정산(Settlement) 도메인에서 멤버를 식별하는 유일한 기준입니다.
 *    - REAL 멤버와 TEMP 멤버 모두 고유한 memberId를 가지며, 타 도메인은 userId가 아닌 memberId를 참조해야 합니다.
 * 2. TEMP 멤버 매칭:
 *    - 초대 링크 참여 시 tempMemberId가 제공되면 기존 TEMP row에 userId를 연결하고 REAL로 전환합니다.
 *    - 이 과정에서 memberId는 유지되므로, 이미 작성된 지출/정산 데이터와의 정합성이 보존됩니다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MemberService {

    private final MemberRepository memberRepository;
    private final PlanService planService;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final com.romo.user.service.ProfileImageService profileImageService;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final String INVITE_URL_PREFIX = "https://zeromemo.site/invite/";
    private static final int MAX_ACTIVE_MEMBERS = 10;

    public List<MemberResponse> getMembers(Long currentUserId, Long planId) {
        Plan plan = planService.getPlan(planId);
        validateActiveMemberOrOwner(plan, currentUserId);

        return getMemberResponses(plan);
    }

    public List<MemberResponse> getMembersByInviteToken(Long planId, String inviteToken) {
        Plan plan = planService.validateInviteTokenAccess(planId, inviteToken);
        return getMemberResponses(plan);
    }

    private List<MemberResponse> getMemberResponses(Plan plan) {
        return memberRepository.findActiveMembersWithUsersByPlanId(plan.getId()).stream()
                .map(row -> {
                    Member m = (Member) row[0];
                    User u = (User) row[1];
                    String profileImageUrl = (u != null) ? profileImageService.getPresignedUrl(u.getProfileImageUrl()) : null;
                    return MemberResponse.from(m, u, plan.getOwnerId(), profileImageUrl);
                })
                .toList();
    }

    // 플랜 초대 링크 유효성 검사 및 미리보기
    public InvitePreviewResponse getInvitePreview(String inviteToken, Long currentUserId) {
        Plan plan = planService.getPlanByInviteToken(inviteToken);

        // [추가] 링크를 통한 접근/편집 권한 체크
        // 비공개 상태(isPublicEditAllowed=false)라면 멤버만 조회 가능
        if (!plan.isPublicEditAllowed()) {
            boolean isMember = currentUserId != null && memberRepository.existsByPlanIdAndUserIdAndStatus(
                    plan.getId(), currentUserId, MemberStatus.ACTIVE);
            if (!isMember && !Objects.equals(plan.getOwnerId(), currentUserId)) {
                throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
            }
        }

        List<Object[]> activeMemberRows = memberRepository.findActiveMembersWithUsersByPlanId(plan.getId());

        List<InvitePreviewMemberResponse> members = activeMemberRows.stream()
                .map(row -> {
                    Member m = (Member) row[0];
                    User u = (User) row[1];
                    String profileImageUrl = (u != null) ? profileImageService.getPresignedUrl(u.getProfileImageUrl()) : null;
                    return InvitePreviewMemberResponse.from(m, u, profileImageUrl);
                })
                .toList();

        List<InvitePreviewMemberResponse> selectableTempMembers = activeMemberRows.stream()
                .map(row -> (Member) row[0])
                .filter(member -> member.getType() == MemberType.TEMP && member.getUserId() == null)
                .map(member -> InvitePreviewMemberResponse.from(member, null, null))
                .toList();

        return InvitePreviewResponse.builder()
                .planId(plan.getId())
                .title(plan.getTitle())
                .planType(plan.getType().name())
                .planStatus(plan.getStatus().name())
                .planStart(plan.getPlanStart())
                .planEnd(plan.getPlanEnd())
                .activeMemberCount(members.size())
                .members(members)
                .selectableTempMembers(selectableTempMembers)
                .currentUser(buildCurrentUserPreview(plan.getId(), plan.getStatus(), currentUserId))
                .build();
    }

    @Transactional
    public InviteLinkResponse createInviteLink(Long currentUserId, Long planId) {
        validateActiveMember(planId, currentUserId);

        Plan plan = planService.getPlan(planId);
        String inviteToken = plan.getInviteToken();
        if (inviteToken == null || inviteToken.isBlank()) {
            inviteToken = generateInviteToken();
        }

        String savedInviteToken = planService.createInviteLink(currentUserId, planId, inviteToken);

        return InviteLinkResponse.builder()
                .planId(planId)
                .inviteToken(savedInviteToken)
                .inviteUrl(INVITE_URL_PREFIX + savedInviteToken)
                .build();
    }
 
    @Transactional
    public InviteLinkResponse reissueInviteLink(Long currentUserId, Long planId) {
        String newInviteToken = generateInviteToken();
        String savedInviteToken = planService.reissueInviteToken(currentUserId, planId, newInviteToken);
 
        return InviteLinkResponse.builder()
                .planId(planId)
                .inviteToken(savedInviteToken)
                .inviteUrl(INVITE_URL_PREFIX + savedInviteToken)
                .build();
    }

    @Transactional
    public MemberResponse joinPlan(Long currentUserId, String inviteToken, Long tempMemberId) {
        Plan plan = planService.getPlanByInviteTokenForUpdate(inviteToken);
 
        if (plan.getStatus() == PlanStatus.CLOSED) {
            throw new CustomException(ErrorCode.PLAN_CLOSED);
        }

        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new CustomException(ErrorCode.USER_NOT_FOUND));
 
        Member member;

        if (tempMemberId != null) {
            // 이미 참여 중이거나 과거 참여 이력이 있는 경우 매칭 불가 (UNIQUE 제약 방어 및 정책)
            memberRepository.findByPlanIdAndUserId(plan.getId(), currentUserId)
                    .ifPresent(existing -> {
                        if (existing.getStatus() == MemberStatus.ACTIVE) {
                            throw new CustomException(ErrorCode.MEMBER_ALREADY_ACTIVE);
                        } else {
                            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE); // 과거 이력이 있으면 신규 매칭 불가
                        }
                    });

            member = memberRepository.findById(tempMemberId)
                    .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

            if (!member.getPlanId().equals(plan.getId())) {
                throw new CustomException(ErrorCode.MEMBER_NOT_FOUND);
            }
            if (member.getType() != com.romo.member.entity.MemberType.TEMP) {
                throw new CustomException(ErrorCode.NOT_TEMP_MEMBER);
            }
            if (member.getStatus() == MemberStatus.REMOVED) {
                throw new CustomException(ErrorCode.ALREADY_REMOVED);
            }
            if (member.getStatus() != MemberStatus.ACTIVE || member.getUserId() != null) {
                throw new CustomException(ErrorCode.INVALID_INPUT_VALUE); // 이미 매칭되었거나 비활성 상태
            }

            member.matchWithRealUser(currentUserId, user.getUsername());
        } else {
            Optional<Member> existingMember = memberRepository.findByPlanIdAndUserId(plan.getId(), currentUserId);
            if (existingMember.isPresent()) {
                member = existingMember.get();
                if (member.getStatus() == MemberStatus.ACTIVE) {
                    throw new CustomException(ErrorCode.MEMBER_ALREADY_ACTIVE);
                }
                validateMemberCapacityForNewActiveMember(plan.getId());
                member.activate();
            } else {
                validateMemberCapacityForNewActiveMember(plan.getId());
                member = memberRepository.save(Member.builder()
                        .planId(plan.getId())
                        .userId(currentUserId)
                        .build());
            }
        }

        if (!Objects.equals(plan.getOwnerId(), currentUserId)) {
            notificationService.createJoinNotification(
                    plan.getOwnerId(),
                    plan.getId(),
                    plan.getTitle(),
                    user.getUsername()
            );
        }
        String profileImageUrl = (user != null) ? profileImageService.getPresignedUrl(user.getProfileImageUrl()) : null;
        return MemberResponse.from(member, user, plan.getOwnerId(), profileImageUrl);
    }

    @Transactional
    public void transferOwner(Long currentUserId, Long planId, Long newOwnerUserId) {
        Plan plan = planService.getPlan(planId);
        validateOwner(plan, currentUserId);
        validateActiveMember(planId, newOwnerUserId);

        planService.changeOwner(planId, currentUserId, newOwnerUserId);
    }

    // TODO: 마지막 owner 나가기 처리에서 MemberService가 PlanService를 직접 호출하는 구조는 현재 MVP 기준으로 유지하되, 추후 LastMemberLeftEvent 등 도메인 이벤트 기반으로 분리하는 방향 검토
    // TODO: 서비스 간 결합도 완화를 위해 플랜 삭제 위임 구조를 이벤트 기반으로 전환할지 추후 리팩터링 후보로 관리
    @Transactional
    public void leavePlan(Long currentUserId, Long planId) {
        Plan plan = planService.getPlan(planId);
        Member member = memberRepository.findByPlanIdAndUserIdAndStatus(planId, currentUserId, MemberStatus.ACTIVE)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        if (Objects.equals(plan.getOwnerId(), currentUserId)) {
            // 나를 제외한 '실제 유저(REAL)'가 있는지 확인
            boolean hasOtherRealMembers = memberRepository.existsByPlanIdAndUserIdNotAndTypeAndStatus(
                    planId, currentUserId, MemberType.REAL, MemberStatus.ACTIVE);

            if (hasOtherRealMembers) {
                // 실제 유저가 남아있다면 권한 위임 필요
                throw new CustomException(ErrorCode.OWNER_LEAVE_NOT_ALLOWED);
            }

            // 나 외에 실제 유저가 없다면 (TEMP 멤버만 있거나 나 혼자라면) 탈퇴 및 플랜 삭제
            member.leave();
            planService.deletePlanByMemberService(planId);
            return;
        }

        member.leave();
    }

    @Transactional
    public MemberResponse createTempMember(Long currentUserId, Long planId, TempMemberCreateRequest request) {
        Plan plan = planService.getPlanForUpdate(planId);
        validateOwner(plan, currentUserId);
        validatePlanNotClosed(plan);
        validateMemberCapacityForNewActiveMember(planId);

        Member tempMember = memberRepository.save(Member.createTemp(planId, request.getDisplayName()));
        return MemberResponse.from(tempMember, null, plan.getOwnerId(), null);
    }

    @Transactional
    public MemberResponse updateTempMember(Long currentUserId, Long planId, Long memberId, TempMemberUpdateRequest request) {
        Plan plan = planService.getPlan(planId);
        validateOwner(plan, currentUserId);
        validatePlanNotClosed(plan);

        Member tempMember = getTempMember(planId, memberId);
        tempMember.updateTempName(request.getDisplayName());

        return MemberResponse.from(tempMember, null, plan.getOwnerId(), null);
    }

    @Transactional
    public void deleteTempMember(Long currentUserId, Long planId, Long memberId) {
        Plan plan = planService.getPlan(planId);
        validateOwner(plan, currentUserId);
        validatePlanNotClosed(plan);

        Member tempMember = getTempMember(planId, memberId);

        if (canPhysicallyDeleteTempMember(memberId)) {
            memberRepository.delete(tempMember);
        } else {
            tempMember.remove();
        }
    }

    /**
     * TEMP 멤버를 물리 삭제할 수 있는지 판단합니다.
     *
     * 정책: 확실히 미사용이라고 단정된 경우에만 true, 조금이라도 불확실하면 false
     * (false = REMOVED 처리, true = 물리 삭제)
     *
     * 현재 미연결 도메인:
     * - TODO: expenseRepository.existsByPayerMemberId(memberId)  — 지출 결제자 참조
     * - TODO: expenseRepository.existsByParticipantMemberId(memberId) — 지출 참여자 참조
     * - TODO: settlementRepository.existsByMemberId(memberId)    — 정산 대상 참조
     * - TODO: budgetRepository.existsMemberAllocation(memberId)  — 예산 에이전/비율 참조
     *
     * 위 체크가 연결되기 전까지는 보수적 fallback으로 false 반환
     */
    private boolean canPhysicallyDeleteTempMember(Long memberId) {
        // TODO: expense payer 참조 체크 필요
        // if (expenseRepository.existsByPayerMemberId(memberId)) return false;

        // TODO: expense participant 참조 체크 필요
        // if (expenseRepository.existsByParticipantMemberId(memberId)) return false;

        // TODO: settlement reference 참조 체크 필요
        // if (settlementRepository.existsByMemberId(memberId)) return false;

        // TODO: budget member ratio/allocation 참조 체크 필요
        // if (budgetRepository.existsMemberAllocation(memberId)) return false;

        // 위 커마들이 모두 확인되기 전까지는 물리 삭제 불가 (REMOVED fallback)
        return false;
    }

    private Member getTempMember(Long planId, Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        if (!member.getPlanId().equals(planId)) {
            throw new CustomException(ErrorCode.MEMBER_NOT_FOUND);
        }

        if (member.getType() != com.romo.member.entity.MemberType.TEMP) {
            throw new CustomException(ErrorCode.NOT_TEMP_MEMBER);
        }

        if (member.getStatus() == MemberStatus.REMOVED) {
            throw new CustomException(ErrorCode.ALREADY_REMOVED);
        }

        return member;
    }

    private void validateActiveMemberOrOwner(Plan plan, Long userId) {
        if (Objects.equals(plan.getOwnerId(), userId)) {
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
        if (!Objects.equals(plan.getOwnerId(), userId)) {
            throw new CustomException(ErrorCode.OWNER_REQUIRED);
        }
    }

    private void validatePlanNotClosed(Plan plan) {
        if (PlanStatus.CLOSED.equals(plan.getStatus())) {
            throw new CustomException(ErrorCode.PLAN_CLOSED);
        }
    }

    private void validateMemberCapacityForNewActiveMember(Long planId) {
        if (memberRepository.countByPlanIdAndStatus(planId, MemberStatus.ACTIVE) >= MAX_ACTIVE_MEMBERS) {
            throw new CustomException(ErrorCode.MEMBER_LIMIT_EXCEEDED);
        }
    }

    private InvitePreviewCurrentUserResponse buildCurrentUserPreview(Long planId, PlanStatus planStatus, Long currentUserId) {
        if (currentUserId == null) {
            return InvitePreviewCurrentUserResponse.builder()
                    .authenticated(false)
                    .alreadyJoined(false)
                    .canJoin(planStatus != PlanStatus.CLOSED)
                    .build();
        }

        Optional<Member> currentMember = memberRepository.findByPlanIdAndUserId(planId, currentUserId);
        boolean alreadyJoined = currentMember
                .map(member -> member.getStatus() == MemberStatus.ACTIVE)
                .orElse(false);

        return InvitePreviewCurrentUserResponse.builder()
                .authenticated(true)
                .memberId(currentMember.map(Member::getId).orElse(null))
                .memberStatus(currentMember.map(member -> member.getStatus().name()).orElse(null))
                .alreadyJoined(alreadyJoined)
                .canJoin(planStatus != PlanStatus.CLOSED && !alreadyJoined)
                .build();
    }

    private String generateInviteToken() {
        byte[] randomBytes = new byte[20];
        SECURE_RANDOM.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }
}

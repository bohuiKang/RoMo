package com.romo.member.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.entity.Expense;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.member.dto.InvitePlanOverviewExpenseResponse;
import com.romo.member.dto.InvitePlanOverviewMemberResponse;
import com.romo.member.dto.InvitePlanOverviewResponse;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.repository.PlanRepository;
import com.romo.plan.service.PlanThumbnailService;
import com.romo.user.entity.User;
import com.romo.user.service.ProfileImageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class InviteOverviewQueryService {

    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final ExpenseRepository expenseRepository;
    private final ProfileImageService profileImageService;
    private final PlanThumbnailService planThumbnailService;

    public InvitePlanOverviewResponse getInvitePlanOverview(String inviteToken) {
        // 1. 플랜 조회 및 검증
        Plan plan = planRepository.findByInviteToken(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));

        // 2. 멤버 정보 조회 (닉네임, 프로필 매핑용)
        List<Object[]> memberRows = memberRepository.findActiveMembersWithUsersByPlanId(plan.getId());
        Map<Long, InvitePlanOverviewMemberResponse> memberMap = memberRows.stream()
                .collect(Collectors.toMap(
                        row -> ((Member) row[0]).getId(),
                        row -> {
                            Member m = (Member) row[0];
                            User u = (User) row[1];
                            String nickname = m.getDisplayName() != null ? m.getDisplayName() : (u != null ? u.getUsername() : "알 수 없음");
                            String profileUrl = (u != null) ? profileImageService.getPresignedUrl(u.getProfileImageUrl()) : null;
                            return new InvitePlanOverviewMemberResponse(nickname, profileUrl);
                        }
                ));

        List<InvitePlanOverviewMemberResponse> memberList = memberMap.values().stream().toList();

        // 3. 지출 목록 조회 (삭제되지 않은 지출 전체)
        // TODO: N+1 방지를 위해 JOIN FETCH 쿼리를 ExpenseRepository에 추가하는 것이 좋으나, 
        // 우선은 가독성을 위해 비즈니스 로직에서 Map을 활용한 최적화 수행
        List<Expense> expenses = expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(plan.getId())
                .stream()
                .filter(e -> e.getDeletedAt() == null)
                .toList();

        // 4. 통계 계산
        BigDecimal totalSpentAmount = expenses.stream()
                .map(Expense::getAmountInKrw)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long expenseCount = expenses.size();

        // 5. 지출 목록 DTO 변환
        List<InvitePlanOverviewExpenseResponse> expenseResponses = expenses.stream()
                .map(e -> {
                    // 결제자 정보 (가장 먼저 등록된 결제자 1인 기준)
                    String payerNickname = "알 수 없음";
                    String payerProfileUrl = null;
                    if (!e.getPayers().isEmpty()) {
                        Long payerMemberId = e.getPayers().get(0).getMemberId();
                        InvitePlanOverviewMemberResponse payer = memberMap.get(payerMemberId);
                        if (payer != null) {
                            payerNickname = payer.getNickname();
                            payerProfileUrl = payer.getProfileImageUrl();
                        }
                    }

                    // 참여자 정보 (최대 3명 닉네임, memberId 오름차순 정렬)
                    // memberId는 정렬 기준으로만 사용하며 응답에는 포함하지 않습니다.
                    List<String> participantNicknames = e.getParticipants().stream()
                            .sorted(Comparator.comparing(p -> p.getMemberId()))
                            .map(p -> {
                                InvitePlanOverviewMemberResponse m = memberMap.get(p.getMemberId());
                                return m != null ? m.getNickname() : null;
                            })
                            .filter(name -> name != null)
                            .limit(3)
                            .toList();

                    return InvitePlanOverviewExpenseResponse.builder()
                            .title(e.getTitle())
                            .category(e.getCategory() != null ? e.getCategory().name() : null)
                            .amount(e.getAmountInKrw())
                            .payerNickname(payerNickname)
                            .payerProfileImageUrl(payerProfileUrl)
                            .participantCount(e.getParticipants().size())
                            .participantNicknames(participantNicknames)
                            .build();
                })
                .toList();

        return InvitePlanOverviewResponse.builder()
                .title(plan.getTitle())
                .planType(plan.getType().name())
                .planStart(plan.getPlanStart())
                .planEnd(plan.getPlanEnd())
                .thumbnailUrl(planThumbnailService.getPresignedUrl(plan.getThumbnail()))
                .totalSpentAmount(totalSpentAmount)
                .expenseCount(expenseCount)
                .memberCount(memberList.size())
                .members(memberList)
                .expenses(expenseResponses)
                .canJoin(plan.getStatus() != PlanStatus.CLOSED)
                .build();
    }
}

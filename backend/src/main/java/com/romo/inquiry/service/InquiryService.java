package com.romo.inquiry.service;

import com.romo.auth.service.MailService;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.dto.PageResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.inquiry.dto.InquiryAnswerRequest;
import com.romo.inquiry.dto.InquiryListResponse;
import com.romo.inquiry.dto.InquiryRequest;
import com.romo.inquiry.dto.InquiryResponse;
import com.romo.inquiry.entity.Inquiry;
import com.romo.notification.service.NotificationService;
import com.romo.inquiry.repository.InquiryRepository;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class InquiryService {

    private final InquiryRepository inquiryRepository;
    private final UserRepository userRepository;
    private final MailService mailService;
    private final SecurityUtil securityUtil;
    private final NotificationService notificationService;
    
    /**
     * [문의 등록]
     * 새로운 문의 사항 등록
     * @param authentication 인증 객체
     * @param request 문의 등록 요청 데이터
     * @return 등록된 문의 정보
     */
    @Transactional
    public InquiryResponse createInquiry(Authentication authentication, InquiryRequest request) {
        Long userId = securityUtil.getCurrentUserId(authentication);

        Inquiry.Category category = Inquiry.Category.valueOf(request.getCategory().toUpperCase());

        String email = request.getEmail();
        if (email == null || email.isBlank()) {
            email = userRepository.findById(userId)
                    .map(com.romo.user.entity.User::getEmail)
                    .orElse(null);
        }

        Inquiry inquiry = Inquiry.builder()
            .userId(userId)
            .title(request.getTitle())
            .content(request.getContent())
            .email(email)
            .isPublic(request.isPublic())
            .category(category)
            .status(Inquiry.Status.WAITING)
            .build();

        Inquiry savedInquiry = inquiryRepository.save(inquiry);
        log.info("[문의 등록] 새로운 문의 등록 완료 (UserId: {}): {}", userId, savedInquiry.getTitle());
        return InquiryResponse.from(savedInquiry);
    }

    /**
     * [문의 목록 조회]
     * 페이징 처리된 문의 목록 조회 (공개글 중심)
     * @param keyword 검색 키워드
     * @param categoryStr 카테고리 필터
     * @param pageable 페이징 정보
     * @return 페이징된 문의 목록 응답
     */
    public PageResponse<InquiryListResponse> getInquiries(String keyword, String categoryStr, Pageable pageable) {
        Inquiry.Category category = (categoryStr != null && !categoryStr.isBlank()) 
                ? Inquiry.Category.valueOf(categoryStr.toUpperCase()) : null;

        Page<Inquiry> inquiries = inquiryRepository.findPublicInquiries(keyword, category, pageable);
        
        return PageResponse.of(
                inquiries.getContent().stream().map(InquiryListResponse::from).toList(),
                inquiries.getTotalElements(),
                inquiries.getTotalPages(),
                inquiries.hasNext()
        );
    }

    /**
     * [본인 문의 목록 조회]
     * 로그인된 사용자의 본인 작성 문의 목록 조회 (비공개 포함)
     * @param authentication 인증 객체
     * @param pageable 페이징 정보
     * @return 페이징된 본인 문의 목록 응답
     */
    public PageResponse<InquiryListResponse> getMyInquiries(Authentication authentication, Pageable pageable) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.UNAUTHORIZED);
        }

        Page<Inquiry> inquiries = inquiryRepository.findByUserId(userId, pageable);
        
        return PageResponse.of(
                inquiries.getContent().stream().map(InquiryListResponse::from).toList(),
                inquiries.getTotalElements(),
                inquiries.getTotalPages(),
                inquiries.hasNext()
        );
    }

    /**
     * [문의 상세 조회]
     * 문의 ID로 상세 내용 조회 (공개글은 누구나, 비공개글은 작성자/관리자만)
     * @param authentication 인증 객체
     * @param id 문의 식별자
     * @return 문의 상세 정보
     */
    public InquiryResponse getInquiryById(Authentication authentication, Long id) {
        Inquiry inquiry = inquiryRepository.findById(id)
                .orElseThrow(() -> new CustomException(ErrorCode.INQUIRY_NOT_FOUND));
        
        //비공개 글일 경우 본인이나 관리자만 조회 가능
        if (!inquiry.isPublic()) {
            Long currentUserId = securityUtil.getCurrentUserId(authentication);
            boolean isAdmin = securityUtil.isAdmin(authentication);

            if (!isAdmin && (currentUserId == null || !currentUserId.equals(inquiry.getUserId()))) {
                throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
            }
        }
        
        return InquiryResponse.from(inquiry);
    }

    /**
     * [문의 수정]
     * 답변이 등록되기 전의 문의 내용 수정
     * @param authentication 인증 객체
     * @param id 문의 식별자
     * @param request 수정할 문의 데이터
     */
    @Transactional
    public void updateInquiry(Authentication authentication, Long id, InquiryRequest request) {
        Inquiry inquiry = inquiryRepository.findById(id)
                .orElseThrow(() -> new CustomException(ErrorCode.INQUIRY_NOT_FOUND));

        if (inquiry.getStatus() == Inquiry.Status.ANSWERED) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE); // "이미 답변이 완료된 문의는 수정할 수 없습니다."
        }

        securityUtil.checkOwnership(authentication, inquiry.getUserId());

        inquiry.update(request.getTitle(), request.getContent(), request.getEmail());
        log.info("[문의 수정] 문의 정보 수정 완료: {}", id);
    }

    /**
     * [문의 삭제]
     * 답변이 등록되기 전의 문의 삭제
     */
    @Transactional
    public void deleteInquiry(Authentication authentication, Long id) {
        Inquiry inquiry = inquiryRepository.findById(id)
                .orElseThrow(() -> new CustomException(ErrorCode.INQUIRY_NOT_FOUND));

        securityUtil.checkOwnership(authentication, inquiry.getUserId());
        
        inquiryRepository.delete(inquiry);
        log.info("[문의 삭제] 문의 삭제 완료: {}", id);
    }


    /**
     * [문의 목록 비공개 포함 전체 조회] (관리자용)
     * @param keyword 검색 키워드
     * @param categoryStr 카테고리 필터
     * @param statusStr 답변 상태 필터
     * @param pageable 페이징 정보
     * @return 페이징된 전체 문의 목록 응답
     */
    public PageResponse<InquiryListResponse> getInquiriesForAdmin(String keyword, String categoryStr, String statusStr, Pageable pageable) {
        Inquiry.Category category = (categoryStr != null && !categoryStr.isBlank()) 
                ? Inquiry.Category.valueOf(categoryStr.toUpperCase()) : null;
        Inquiry.Status status = (statusStr != null && !statusStr.isBlank()) 
                ? Inquiry.Status.valueOf(statusStr.toUpperCase()) : null;

        Page<Inquiry> inquiries = inquiryRepository.findAllInquiriesForAdmin(keyword, category, status, pageable);
        
        return PageResponse.of(
                inquiries.getContent().stream().map(InquiryListResponse::from).toList(),
                inquiries.getTotalElements(),
                inquiries.getTotalPages(),
                inquiries.hasNext()
        );
    }

    /**
     * [답변 등록]
     * 관리자 문의 답변 등록 및 알림 메일 발송
     * @param authentication 인증 객체
     * @param id 문의 식별자
     * @param request 답변 등록 요청 데이터
     */
    @Transactional
    public void createAnswer(Authentication authentication, Long id, InquiryAnswerRequest request) {
        if (!securityUtil.isAdmin(authentication)) {
            throw new CustomException(ErrorCode.ADMIN_ACCESS_DENIED);
        }
        
        Inquiry inquiry = inquiryRepository.findById(id)
                .orElseThrow(() -> new CustomException(ErrorCode.INQUIRY_NOT_FOUND));

        Long adminId = securityUtil.getCurrentUserId(authentication);

        inquiry.updateAnswer(request.getAnswer(), adminId);
        
        // 비회원 등 이메일 정보가 있는 경우 메일 발송
        if (inquiry.getEmail() != null && !inquiry.getEmail().isBlank()) {
            mailService.sendInquiryAnswerNotification(inquiry.getEmail(), inquiry.getContent(), request.getAnswer());
        }
        // 회원이 작성한 문의인 경우 내역 알림 생성
        if (inquiry.getUserId() != null) {
            if (!inquiry.getUserId().equals(adminId)) {
                notificationService.createInquiryAnswerNotification(inquiry.getUserId(), inquiry.getId(), inquiry.getTitle());
            }
        }
        
        log.info("[답변 등록] 문의 답변 완료: {}", id);
    }

    /**
     * [답변 수정]
     * 기존 답변 내용 수정 및 알림 이메일 재발송
     * @param authentication 인증 객체
     * @param id 문의 식별자
     * @param request 수정할 답변 데이터
     */
    @Transactional
    public void updateAnswer(Authentication authentication, Long id, InquiryAnswerRequest request) {
        if (!securityUtil.isAdmin(authentication)) {
            throw new CustomException(ErrorCode.ADMIN_ACCESS_DENIED);
        }

        Inquiry inquiry = inquiryRepository.findById(id)
                .orElseThrow(() -> new CustomException(ErrorCode.INQUIRY_NOT_FOUND));

        if (inquiry.getStatus() != Inquiry.Status.ANSWERED) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE); // "답변이 아직 등록되지 않은 문의입니다."
        }

        Long adminId = securityUtil.getCurrentUserId(authentication);

        // 답변 실제 업데이트 추가
        inquiry.updateAnswer(request.getAnswer(), adminId);

        // 답변 수정 시에도 메일 재발송
        if (inquiry.getEmail() != null && !inquiry.getEmail().isBlank()) {
            mailService.sendInquiryAnswerNotification(inquiry.getEmail(), inquiry.getContent(), request.getAnswer());
        }
        // 답변 수정 시에도 회원이면 알림 생성
        if (inquiry.getUserId() != null) {
            if (!inquiry.getUserId().equals(adminId)) {
                notificationService.createInquiryAnswerNotification(inquiry.getUserId(), inquiry.getId(), inquiry.getTitle());
            }
        }

        log.info("[답변 수정] 문의 답변 수정 완료: {}", id);
    }

    /**
     * [답변 삭제]
     * 답변 내용을 삭제하고 상태를 대기중으로 변경
     */
    @Transactional
    public void deleteAnswer(Authentication authentication, Long id) {
        Inquiry inquiry = inquiryRepository.findById(id)
                .orElseThrow(() -> new CustomException(ErrorCode.INQUIRY_NOT_FOUND));
        
        inquiry.clearAnswer();
        log.info("[답변 삭제] 문의 답변 삭제 완료: {}", id);
    }
}

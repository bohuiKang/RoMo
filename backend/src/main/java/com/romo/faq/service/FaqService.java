package com.romo.faq.service;

import com.romo.faq.dto.FaqRequest;
import com.romo.faq.dto.FaqResponse;
import com.romo.faq.entity.Faq;
import com.romo.faq.repository.FaqRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * FAQ 정보 관리 비즈니스 로직 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FaqService {

    private final FaqRepository faqRepository;

    /**
     * [FAQ 목록 조회]
     * 카테고리별 보이는 FAQ 목록 조회
     * @param categoryStr 조회할 카테고리 문자열
     * @return FAQ 응답 리스트
     */
    public List<FaqResponse> getFaqs(String categoryStr) {
        List<Faq> faqs;

        if (categoryStr != null && !categoryStr.isBlank()) {
            try {
                Faq.Category category = Faq.Category.valueOf(categoryStr.toUpperCase());
                faqs = faqRepository.findByCategoryAndIsVisibleTrueOrderByDisplayOrderAsc(category);
            } catch (IllegalArgumentException e) {
                faqs = faqRepository.findAllByIsVisibleTrueOrderByDisplayOrderAsc();
            }
        } else {
            faqs = faqRepository.findAllByIsVisibleTrueOrderByDisplayOrderAsc();
        }

        return faqs.stream()
                .map(FaqResponse::from)
                .toList();
    }

    /**
     * [관리자용 FAQ 전체 조회]
     * 숨겨진 FAQ 포함
     */
    public List<FaqResponse> getAllFaqsForAdmin() {
        return faqRepository.findAllByOrderByDisplayOrderAsc().stream()
                .map(FaqResponse::from)
                .toList();
    }

    /**
     * [FAQ 상세 조회]
     * ID로 특정 FAQ 상세 내용 조회
     * @param id FAQ 식별자
     * @return FAQ 상세 정보
     */
    public FaqResponse getFaqById(Long id) {
        Faq faq = faqRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("FAQ 정보를 찾을 수 없습니다."));
        return FaqResponse.from(faq);
    }

    /**
     * [FAQ 작성]
     * 새로운 FAQ 정보 등록 (관리자용)
     * @param request FAQ 생성 요청 데이터
     * @return 생성된 FAQ 정보
     */
    @Transactional
    public FaqResponse createFaq(FaqRequest request) {
        Faq.Category category = convertToCategory(request.getCategory());

        Faq faq = Faq.builder()
                .category(category)
                .question(request.getQuestion())
                .answer(request.getAnswer())
                .displayOrder(request.getDisplayOrder())
                .isVisible(request.getIsVisible())
                .build();

        Faq savedFaq = faqRepository.save(faq);
        log.info("[FAQ 생성] 새로운 FAQ 등록 완료: {}", savedFaq.getQuestion());
        return FaqResponse.from(savedFaq);
    }

    /**
     * [FAQ 수정]
     * 기존 FAQ 내용 및 설정 수정 (관리자용)
     * @param id 수정할 FAQ 식별자
     * @param request FAQ 수정 요청 데이터
     */
    @Transactional
    public void updateFaq(Long id, FaqRequest request) {
        Faq faq = faqRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("FAQ 정보를 찾을 수 없습니다."));

        Faq.Category category = convertToCategory(request.getCategory());

        faq.update(
                category,
                request.getQuestion(),
                request.getAnswer(),
                request.getDisplayOrder(),
                request.getIsVisible()
        );
        log.info("[FAQ 수정] FAQ 정보 수정 완료 (ID): {}", id);
    }

    /**
     * [FAQ 삭제]
     * FAQ 데이터 삭제 (관리자용)
     * @param id 삭제할 FAQ 식별자
     */
    @Transactional
    public void deleteFaq(Long id) {
        Faq faq = faqRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("FAQ 정보를 찾을 수 없습니다."));
        
        faqRepository.delete(faq);
        log.info("[FAQ 삭제] FAQ 삭제 완료 (ID): {}", id);
    }

    /**
     * [FAQ 순서 일괄 변경]
     */
    @Transactional
    public void updateFaqOrder(List<FaqRequest> requests) {
        for (FaqRequest req : requests) {
            if (req.getId() == null) continue;
            faqRepository.findById(req.getId()).ifPresent(faq -> 
                faq.updateOrder(req.getDisplayOrder())
            );
        }
        log.info("[FAQ 수정] FAQ 노출 순서 일괄 변경 완료, 변경 개수: {}", requests.size());
    }

    private Faq.Category convertToCategory(String categoryStr) {
        if (categoryStr == null || categoryStr.isBlank()) {
            throw new IllegalArgumentException("카테고리를 입력해주세요.");
        }
        try {
            return Faq.Category.valueOf(categoryStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("유효하지 않은 카테고리입니다: " + categoryStr);
        }
    }
}

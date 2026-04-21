package com.romo.term.service;

import com.romo.term.dto.TermDto;
import com.romo.term.entity.Term;
import com.romo.term.entity.UserTermAgreement;
import com.romo.term.repository.TermRepository;
import com.romo.term.repository.UserTermAgreementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TermService {

    private final TermRepository termRepository;
    private final UserTermAgreementRepository userTermAgreementRepository;

    /**
     * [약관 동의] 
     * 1. 활성 약관 목록 조회
     */
    public List<TermDto.TermResponse> getAllTerms() {
        return termRepository.findByIsActiveTrue().stream()
                .map(term -> TermDto.TermResponse.builder()
                        .id(term.getId())
                        .title(term.getTitle())
                        .content(term.getContent())
                        .version(term.getVersion())
                        .isRequired(term.getIsRequired())
                        .isActive(term.getIsActive())
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * [관리자용] 
     * 모든 약관 목록 조회 (비활성 포함)
     */
    public List<TermDto.TermResponse> getAllTermsForAdmin() {
        return termRepository.findAll().stream()
                .map(term -> TermDto.TermResponse.builder()
                        .id(term.getId())
                        .title(term.getTitle())
                        .content(term.getContent())
                        .version(term.getVersion())
                        .isRequired(term.getIsRequired())
                        .isActive(term.getIsActive())
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * [약관 동의] 
     * 2. 사용자 약관 동의 내역 저장
     */
    @Transactional
    public void saveUserAgreements(Long userId, List<Long> termIds) {
        List<UserTermAgreement> agreements = termIds.stream()
                .map(termId -> UserTermAgreement.builder()
                        .userId(userId)
                        .termsId(termId)
                        .agreedAt(LocalDateTime.now())
                        .build())
                .collect(Collectors.toList());
        userTermAgreementRepository.saveAll(agreements);
    }

    /**
     * [관리자용] 
     * 새로운 약관 등록
     */
    @Transactional
    public TermDto.TermResponse createTerm(TermDto.TermCreateRequest request) {
        Term term = Term.builder()
                .title(request.getTitle())
                .content(request.getContent())
                .version(request.getVersion())
                .isRequired(request.getIsRequired())
                .isActive(true)
                .createdAt(LocalDateTime.now())
                .build();

        Term savedTerm = termRepository.save(term);

        return TermDto.TermResponse.builder()
                .id(savedTerm.getId())
                .title(savedTerm.getTitle())
                .content(savedTerm.getContent())
                .version(savedTerm.getVersion())
                .isRequired(savedTerm.getIsRequired())
                .build();
    }

    /**
     * [관리자용] 
     * 기존 약관 수정
     */
    @Transactional
    public TermDto.TermResponse updateTerm(Long id, TermDto.TermCreateRequest request) {
        Term term = termRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 약관입니다. ID: " + id));

        Term updatedTerm = Term.builder()
                .id(term.getId()) // ID 유지
                .title(request.getTitle())
                .content(request.getContent())
                .version(request.getVersion())
                .isRequired(request.getIsRequired())
                .isActive(request.getIsActive() != null ? request.getIsActive() : term.getIsActive())
                .createdAt(term.getCreatedAt())
                .build();

        Term savedTerm = termRepository.save(updatedTerm);

        return TermDto.TermResponse.builder()
                .id(savedTerm.getId())
                .title(savedTerm.getTitle())
                .content(savedTerm.getContent())
                .version(savedTerm.getVersion())
                .isRequired(savedTerm.getIsRequired())
                .build();
    }

    /**
     * [관리자용] 
     * 기존 약관 삭제
     */
    @Transactional
    public void deleteTerm(Long id) {
        if (!termRepository.existsById(id)) {
            throw new IllegalArgumentException("존재하지 않는 약관입니다. ID: " + id);
        }
        termRepository.deleteById(id);
    }

    /**
     * 필수 약관 동의 여부 검증
     */
    public void validateRequiredTerms(List<Long> agreedTermIds) {
        List<Long> requiredTermIds = termRepository.findByIsActiveTrue().stream()
                .filter(Term::getIsRequired)
                .map(Term::getId)
                .collect(Collectors.toList());

        if (agreedTermIds == null || !agreedTermIds.containsAll(requiredTermIds)) {
            throw new IllegalArgumentException("필수 약관에 모두 동의해야 합니다.");
        }
    }
}

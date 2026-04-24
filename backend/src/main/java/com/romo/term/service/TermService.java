package com.romo.term.service;

import com.romo.admin.dto.AdminTermCreateRequest;
import com.romo.admin.dto.AdminTermResponse;
import com.romo.admin.dto.AdminTermUpdateRequest;
import com.romo.term.dto.TermResponse;
import com.romo.term.entity.Term;
import com.romo.term.entity.UserTermAgreement;
import com.romo.term.repository.TermRepository;
import com.romo.term.repository.UserTermAgreementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TermService {

    private final TermRepository termRepository;
    private final UserTermAgreementRepository userTermAgreementRepository;

    public List<TermResponse> getAllTerms() {
        return termRepository.findByIsActiveTrue().stream()
                .map(this::toPublicResponse)
                .toList();
    }

    public List<AdminTermResponse> getAllTermsForAdmin() {
        return termRepository.findAll().stream()
                .map(this::toAdminResponse)
                .toList();
    }

    @Transactional
    public void saveUserAgreements(Long userId, List<Long> termIds) {
        List<UserTermAgreement> agreements = termIds.stream()
                .map(termId -> UserTermAgreement.builder()
                        .userId(userId)
                        .termsId(termId)
                        .agreedAt(LocalDateTime.now())
                        .build())
                .toList();
        userTermAgreementRepository.saveAll(agreements);
    }

    @Transactional
    public AdminTermResponse createTerm(AdminTermCreateRequest request) {
        Term term = Term.builder()
                .title(request.getTitle())
                .content(request.getContent())
                .version(request.getVersion())
                .isRequired(request.getIsRequired())
                .isActive(request.getIsActive())
                .createdAt(LocalDateTime.now())
                .build();

        return toAdminResponse(termRepository.save(term));
    }

    @Transactional
    public AdminTermResponse updateTerm(Long id, AdminTermUpdateRequest request) {
        Term term = termRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 약관입니다. ID: " + id));

        Term updatedTerm = Term.builder()
                .id(term.getId())
                .title(request.getTitle())
                .content(request.getContent())
                .version(request.getVersion())
                .isRequired(request.getIsRequired())
                .isActive(request.getIsActive())
                .createdAt(term.getCreatedAt())
                .build();

        return toAdminResponse(termRepository.save(updatedTerm));
    }

    @Transactional
    public void deleteTerm(Long id) {
        if (!termRepository.existsById(id)) {
            throw new IllegalArgumentException("존재하지 않는 약관입니다. ID: " + id);
        }
        termRepository.deleteById(id);
    }

    public void validateRequiredTerms(List<Long> agreedTermIds) {
        List<Long> requiredTermIds = termRepository.findByIsActiveTrue().stream()
                .filter(Term::getIsRequired)
                .map(Term::getId)
                .toList();

        if (agreedTermIds == null || !agreedTermIds.containsAll(requiredTermIds)) {
            throw new IllegalArgumentException("필수 약관에 모두 동의해야 합니다.");
        }
    }

    private TermResponse toPublicResponse(Term term) {
        return TermResponse.builder()
                .id(term.getId())
                .title(term.getTitle())
                .content(term.getContent())
                .version(term.getVersion())
                .isRequired(term.getIsRequired())
                .build();
    }

    private AdminTermResponse toAdminResponse(Term term) {
        return AdminTermResponse.builder()
                .id(term.getId())
                .title(term.getTitle())
                .content(term.getContent())
                .version(term.getVersion())
                .isRequired(term.getIsRequired())
                .isActive(term.getIsActive())
                .build();
    }
}

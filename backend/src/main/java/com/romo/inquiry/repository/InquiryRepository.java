package com.romo.inquiry.repository;

import com.romo.inquiry.entity.Inquiry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InquiryRepository extends JpaRepository<Inquiry, Long> {

    /**
     * [사용자용 문의 목록 조회]
     * 공개된 문의글 중 검색어 및 카테고리 필터링된 목록 조회
     * @param keyword 검색어
     * @param category 카테고리 필터
     * @param pageable 페이징 정보
     * @return 검색된 문의 목록 (페이지)
     */
    @Query("SELECT i FROM Inquiry i WHERE " +
           "(:keyword IS NULL OR :keyword = '' OR i.title LIKE %:keyword% OR i.content LIKE %:keyword%) AND " +
           "(:category IS NULL OR i.category = :category) AND " +
           "i.isPublic = true")
    Page<Inquiry> findPublicInquiries(
            @Param("keyword") String keyword
          , @Param("category") Inquiry.Category category
          , Pageable pageable);

    /**
     * [본인 문의 목록 조회]
     * 특정 사용자가 작성한 문의 목록 조회 (페이지)
     */
    Page<Inquiry> findByUserId(Long userId, Pageable pageable);

    /**
     * [관리자용 문의 목록 조회]
     * 비공개글을 포함한 전체 문의글 중 검색어, 카테고리, 상태 필터링된 목록 조회
     * @param keyword 검색어
     * @param category 카테고리 필터
     * @param status 답변 상태 필터
     * @param pageable 페이징 정보
     * @return 검색된 전체 문의 목록 (페이지)
     */
    @Query("SELECT i FROM Inquiry i WHERE " +
           "(:keyword IS NULL OR :keyword = '' OR i.title LIKE %:keyword% OR i.content LIKE %:keyword%) AND " +
           "(:category IS NULL OR i.category = :category) AND " +
           "(:status IS NULL OR i.status = :status)")
    Page<Inquiry> findAllInquiriesForAdmin(
            @Param("keyword") String keyword
          , @Param("category") Inquiry.Category category
          , @Param("status") Inquiry.Status status
          , Pageable pageable);
}

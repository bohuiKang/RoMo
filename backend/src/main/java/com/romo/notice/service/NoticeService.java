package com.romo.notice.service;

import com.romo.common.dto.PageResponse;
import com.romo.notice.dto.NoticeRequest;
import com.romo.notice.dto.NoticeResponse;
import com.romo.notice.entity.Notice;
import com.romo.notice.repository.NoticeRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NoticeService {

    private final NoticeRepository noticeRepository;
    private final NoticeImageService noticeImageService;
    private final UserRepository userRepository;

    /** 공지사항 목록 조회 (페이지네이션) */
    @Transactional(readOnly = true)
    public PageResponse<NoticeResponse> getNotices(Pageable pageable) {
        Page<NoticeResponse> page = noticeRepository.findAll(pageable)
                .map(NoticeResponse::from);
        return PageResponse.of(page.getContent(), page.getTotalElements(), page.getTotalPages(), page.hasNext());
    }

    /** 공지사항 상세 조회 */
    @Transactional(readOnly = true)
    public NoticeResponse getNotice(Long id) {
        Notice notice = findNoticeById(id);
        return NoticeResponse.from(notice);
    }

    /** 공지사항 등록 (관리자 전용) */
    @Transactional
    public NoticeResponse createNotice(NoticeRequest request, String authorEmail) {
        User author = userRepository.findByEmail(authorEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증된 사용자를 찾을 수 없습니다."));
        Notice notice = Notice.builder()
                .title(request.title())
                .content(request.content())
                .author(author)
                .isFloating(request.isFloating())
                .build();
        return NoticeResponse.from(noticeRepository.save(notice));
    }

    /** 공지사항 수정 (관리자 전용) */
    @Transactional
    public NoticeResponse updateNotice(Long id, NoticeRequest request) {
        Notice notice = findNoticeById(id);
        notice.update(request.title(), request.content(), request.isFloating());
        return NoticeResponse.from(notice);
    }

    /** 플로팅 공지사항 목록 조회 (상단 배너용) */
    @Transactional(readOnly = true)
    public List<NoticeResponse> getFloatingNotices() {
        return noticeRepository.findAllByIsFloatingTrueOrderByCreatedAtDesc().stream()
                .map(NoticeResponse::from)
                .toList();
    }

    /** 공지사항 플로팅 상태 토글 (관리자 전용) */
    @Transactional
    public NoticeResponse toggleFloating(Long id) {
        Notice notice = findNoticeById(id);
        notice.update(notice.getTitle(), notice.getContent(), !notice.isFloating());
        return NoticeResponse.from(notice);
    }

    /** 공지사항 삭제 (관리자 전용) */
    @Transactional
    public void deleteNotice(Long id) {
        Notice notice = noticeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "해당 공지사항이 존재하지 않습니다. id=" + id));

        // S3에 업로드된 이미지들도 삭제
        noticeImageService.deleteImagesFromHtml(notice.getContent());

        noticeRepository.delete(notice);
    }

    private Notice findNoticeById(Long id) {
        return noticeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "공지사항을 찾을 수 없습니다."));
    }
}

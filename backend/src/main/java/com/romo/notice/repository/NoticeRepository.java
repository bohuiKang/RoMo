package com.romo.notice.repository;
 
import com.romo.notice.entity.Notice;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
 
public interface NoticeRepository extends JpaRepository<Notice, Long> {
    @EntityGraph(attributePaths = {"author"})
    List<Notice> findAllByIsFloatingTrueOrderByCreatedAtDesc();

    @Override
    @EntityGraph(attributePaths = {"author"})
    Page<Notice> findAll(Pageable pageable);
}

package com.romo.common.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/**
 * JPA Auditing 설정 클래스
 * - @CreatedDate, @LastModifiedDate 자동 주입 활성화
 * - 슬라이스 테스트(@DataJpaTest) 시 @Import(JpaAuditingConfig.class) 필요
 */
@Configuration
@EnableJpaAuditing
public class JpaAuditingConfig {
}

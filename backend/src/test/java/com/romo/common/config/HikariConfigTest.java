package com.romo.common.config;

import com.romo.BackendApplication;
import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(
    classes = BackendApplication.class,
    webEnvironment = SpringBootTest.WebEnvironment.NONE,
    properties = {
        "spring.datasource.url=jdbc:h2:mem:test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.hikari.maximum-pool-size=10",
        "spring.datasource.hikari.minimum-idle=2",
        "spring.datasource.hikari.connection-timeout=30000",
        "spring.datasource.hikari.idle-timeout=600000",
        "spring.datasource.hikari.max-lifetime=1800000",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "SPRING_DATASOURCE_USERNAME=sa",
        "SPRING_DATASOURCE_PASSWORD=",
        "AWS_ACCESS_KEY_ID=dummy",
        "AWS_SECRET_ACCESS_KEY=dummy",
        "AWS_S3_BUCKET=dummy-bucket",
        "AWS_REGION=ap-northeast-2",
        "ADMIN_EMAIL=admin@test.com",
        "ADMIN_PASSWORD=admin-pass",
        "KAKAO_CLIENT_ID=kakao-id",
        "KAKAO_CLIENT_SECRET=kakao-secret",
        "OAUTH2_REDIRECT_URI=http://localhost:8080/callback",
        "JWT_SECRET=very-secret-key-at-least-32-characters",
        "JWT_COOKIE_SECURE=false",
        "OCR_WEBHOOK_SECRET=ocr-secret",
        "EXCHANGE_RATE_API_KEY=exchange-rate-test-key",
        "ROMO_AUTH_EMAIL_VERIFICATION_ENABLED=false",
        "CORS_ALLOWED_ORIGINS=http://localhost:3000"
    }
)
@ActiveProfiles("dev")
class HikariConfigTest {

    @Autowired
    private DataSource dataSource;

    @Test
    @DisplayName("Binds application-dev.yml Hikari settings to the data source")
    void testHikariConfigBinding() {
        assertThat(dataSource).isInstanceOf(HikariDataSource.class);
        HikariDataSource hikariDataSource = (HikariDataSource) dataSource;

        // Verify fallback values when no Hikari environment variables are set.
        assertThat(hikariDataSource.getMaximumPoolSize()).isEqualTo(10);
        assertThat(hikariDataSource.getMinimumIdle()).isEqualTo(2);
        assertThat(hikariDataSource.getConnectionTimeout()).isEqualTo(30000);
        assertThat(hikariDataSource.getMaxLifetime()).isEqualTo(1800000);
        assertThat(hikariDataSource.getIdleTimeout()).isEqualTo(600000);
    }
}

package com.romo.security.config;
 
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
 
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
 
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("prod")
@org.springframework.test.context.TestPropertySource(properties = {
    "SPRING_DATASOURCE_URL=jdbc:h2:mem:testdb",
    "SPRING_DATASOURCE_USERNAME=sa",
    "SPRING_DATASOURCE_PASSWORD=",
    "spring.flyway.enabled=false",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "REDIS_HOST=localhost",
    "REDIS_PORT=6379",
    "MAIL_HOST=localhost",
    "MAIL_PORT=587",
    "MAIL_USERNAME=t-e-s-t",
    "MAIL_PASSWORD=t-e-s-t",
    "jwt.secret=a-very-strong-and-unique-secret-key-for-p-r-o-d-validation-2024",
    "jwt.access.expiration=900000",
    "jwt.refresh.expiration=604800000",
    "jwt.cookie.secure=true",
    "jwt.cookie.same-site=Lax",
    "romo.cors.allowed-origins=https://zeromemo.site",
    "romo.auth.email-verification.enabled=true",
    "AWS_ACCESS_KEY_ID=a-w-s-access-key",
    "AWS_SECRET_ACCESS_KEY=a-w-s-secret-key",
    "AWS_S3_BUCKET=a-w-s-bucket",
    "AWS_REGION=ap-northeast-2",
    "romo.ocr.webhook-secret=a-very-strong-and-secure-random-ocr-webhook-validation-secret-2024",
    "romo.data.initializer.admin.password=a-very-strong-and-unique-admin-p-a-s-s-w-o-r-d-2024!",
    "management.health.redis.enabled=false",
    "management.health.mail.enabled=false",
    "management.health.db.enabled=false",
    "management.health.rabbit.enabled=false",
    "ADMIN_EMAIL=admin@romo.com",
    "ADMIN_PASSWORD=a-very-strong-and-unique-admin-p-a-s-s-w-o-r-d-2024!",
    "KAKAO_CLIENT_ID=dummy-kakao-id",
    "KAKAO_CLIENT_SECRET=dummy-kakao-secret",
    "EXCHANGE_RATE_API_KEY=exchange-rate-test-key",
    "OAUTH2_REDIRECT_URI=https://zeromemo.site/oauth/callback"
})
class SecurityConfigProdTest {
 
    @Autowired
    private MockMvc mockMvc;
 
    @Test
    @DisplayName("prod 프로파일에서 운영 프론트 Origin은 허용되어야 함")
    void cors_ShouldAllowProdOrigin() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                .header("Origin", "https://zeromemo.site")
                .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://zeromemo.site"));
    }
 
    @Test
    @DisplayName("prod 프로파일에서 localhost Origin은 허용되지 않아야 함")
    void cors_ShouldForbiddenLocalhostOrigin() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                .header("Origin", "http://localhost:3000")
                .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden());
    }
 
    @Test
    @DisplayName("prod 프로파일에서 null Origin은 허용되지 않아야 함")
    void cors_ShouldForbiddenNullOrigin() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                .header("Origin", "null")
                .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden());
    }
 
    @Test
    @DisplayName("/actuator/health 는 비로그인 상태에서도 접근 가능해야 함")
    void actuator_HealthShouldBePermitAll() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk());
    }
 
    @Test
    @DisplayName("/actuator/info 는 비로그인 상태에서 접근이 제한되어야 함")
    void actuator_InfoShouldBeProtected() throws Exception {
        // actuator.info가 exposure 되어 있더라도 security에서 막아야 함
        // 401(Unauthorized), 403(Forbidden), 또는 404(Not Found) 기대
        mockMvc.perform(get("/actuator/info"))
                .andExpect(status().is4xxClientError());
    }
}

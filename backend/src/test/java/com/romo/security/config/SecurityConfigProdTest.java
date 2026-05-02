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
    "REDIS_HOST=localhost",
    "REDIS_PORT=6379",
    "MAIL_HOST=localhost",
    "MAIL_PORT=587",
    "MAIL_USERNAME=test",
    "MAIL_PASSWORD=test",
    "jwt.secret=this-is-a-dummy-secret-key-for-testing-purposes-only",
    "jwt.access.expiration=900000",
    "jwt.refresh.expiration=604800000",
    "jwt.cookie.secure=true",
    "jwt.cookie.same-site=Lax",
    "romo.cors.allowed-origins=https://zeromemo.site",
    "romo.auth.email-verification.enabled=false",
    "AWS_ACCESS_KEY=dummy-access-key",
    "AWS_SECRET_ACCESS_KEY=dummy-secret-key",
    "AWS_S3_BUCKET=dummy-bucket",
    "AWS_REGION=ap-northeast-2",
    "OCR_WEBHOOK_SECRET=dummy-ocr-webhook-secret",
    "management.health.redis.enabled=false",
    "management.health.mail.enabled=false",
    "management.health.db.enabled=false"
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

package com.romo.security.config;

import com.romo.security.jwt.JwtAuthenticationFilter;
import com.romo.security.jwt.JwtProvider;
import com.romo.security.oauth2.CustomOAuth2UserService;
import com.romo.security.oauth2.HttpCookieOAuth2AuthorizationRequestRepository;
import com.romo.security.oauth2.OAuth2FailureHandler;
import com.romo.security.oauth2.OAuth2SuccessHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Spring Security 설정 클래스
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtProvider jwtProvider;
    private final CustomAuthenticationEntryPoint authenticationEntryPoint;
    private final CustomOAuth2UserService customOAuth2UserService;
    private final OAuth2SuccessHandler oAuth2SuccessHandler;
    private final OAuth2FailureHandler oAuth2FailureHandler;
    private final HttpCookieOAuth2AuthorizationRequestRepository authorizationRequestRepository;

    @Value("${frontend.url:http://localhost:5173}")
    private String frontendBaseUrl;

    /**
     * [비밀번호 암호화 빈 등록]
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * [Security Filter Chain 설정]
     */
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            // REST API 설정
            .csrf(AbstractHttpConfigurer::disable)
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)

            // 예외 처리 (401 반환)
            .exceptionHandling(exception -> exception
                .authenticationEntryPoint(authenticationEntryPoint))

            // 요청 권한 설정
            .authorizeHttpRequests(auth -> auth
                // 0. 정산 관련 (게스트는 조회 및 계산 미리보기만 가능)
                .requestMatchers(HttpMethod.GET, "/api/expense/plan/*/settlement/dates").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/expense/plan/*/settlement/calculate").permitAll()

                // 1. 인증 없이 접근 가능한 정적 리소스
                .requestMatchers("/", "/index.html", "/signup-test.html", "/expense-test.html", "/static/**", "/css/**", "/js/**", "/images/**", "/favicon.ico").permitAll()
                
                // 2. 인증 없이 접근 가능한 API (Auth, Swagger, Actuator)
                .requestMatchers("/api/auth/**", "/oauth2/**", "/login/**", "/api/login/oauth2/code/**", "/error").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/ocr/webhook").permitAll()
                .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-resources/**", "/webjars/**").permitAll()
                .requestMatchers("/actuator/**").permitAll()
                
                // 3. 정적 조회 API (필요시 추가 허용)
                .requestMatchers(HttpMethod.GET,
                        "/api/notices/**",
                        "/api/terms",
                        "/api/faq/**",
                        "/api/plans/invite/**",
                        "/api/plans/invites/**",
                        "/api/plans/*",
                        "/api/plans/*/members",
                        "/api/plans/*/budget",
                        "/api/plans/*/budget/personal",
                        "/api/expense/*",
                        "/api/expense/plan/*").permitAll()
                
                // 문의 등록은 비회원도 가능하도록 허용
                .requestMatchers(HttpMethod.POST, "/api/inquiry").permitAll()
                
                // 그 외 모든 요청은 인증 필요
                .anyRequest().authenticated())

            // JWT 필터 추가
            .oauth2Login(oauth2 -> oauth2
                .authorizationEndpoint(endpoint -> endpoint
                    .baseUri("/oauth2/authorization")
                    .authorizationRequestRepository(authorizationRequestRepository))
                .redirectionEndpoint(endpoint -> endpoint
                    .baseUri("/api/login/oauth2/code/*"))
                .userInfoEndpoint(endpoint -> endpoint
                    .userService(customOAuth2UserService))
                .successHandler(oAuth2SuccessHandler)
                .failureHandler(oAuth2FailureHandler))

            .addFilterBefore(new JwtAuthenticationFilter(jwtProvider),
                UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    /**
     * [CORS 설정]
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOriginPatterns(List.of(
            "http://localhost:*",
            "http://127.0.0.1:*",
            frontendBaseUrl,
            "null" // file:/// 에서 여는 로컬 테스트 허용
        ));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}

package com.romo.user.controller;

import com.romo.common.util.SecurityUtil;
import com.romo.auth.dto.AuthTokenResult;
import com.romo.auth.service.AuthSessionValidator;
import com.romo.security.jwt.JwtAuthenticationFilter;
import com.romo.security.jwt.JwtProvider;
import com.romo.user.entity.User;
import com.romo.user.service.ProfileImageService;
import com.romo.user.service.UserService;
import com.romo.auth.service.AuthService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserControllerTest {

    private MockMvc mockMvc;

    @Mock
    private UserService userService;

    @Mock
    private ProfileImageService profileImageService;

    @Mock
    private SecurityUtil securityUtil;

    @Mock
    private JwtProvider jwtProvider;

    @Mock
    private AuthService authService;

    @Mock
    private AuthSessionValidator authSessionValidator;

    @Mock
    private com.romo.common.util.AesEncryptor aesEncryptor;

    @InjectMocks
    private UserController userController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(userController)
                .setControllerAdvice(new com.romo.common.exception.GlobalExceptionHandler())
                .addFilters(new JwtAuthenticationFilter(jwtProvider))
                .build();
    }

    @Test
    @DisplayName("내 정보 조회 API - accessToken 쿠키만으로 성공")
    void getMyInfo_WithCookie_Success() throws Exception {
        // given
        String token = "valid-token";
        Cookie cookie = new Cookie("accessToken", token);

        User user = User.builder()
                .email("test@test.com")
                .username("testuser")
                .build();
        org.springframework.test.util.ReflectionTestUtils.setField(user, "id", 1L);

        when(jwtProvider.validateToken(token)).thenReturn(true);
        when(jwtProvider.getEmail(token)).thenReturn("test@test.com");
        when(jwtProvider.getRole(token)).thenReturn("ROLE_USER");

        when(securityUtil.getCurrentUserId(any())).thenReturn(1L);
        when(userService.getUserInfo(1L)).thenReturn(user);
        when(profileImageService.getPresignedUrl(any())).thenReturn("http://image.url");
        lenient().when(aesEncryptor.decrypt(any())).thenReturn("1234-56-789");

        // when & then
        mockMvc.perform(get("/api/users/me")
                .cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.email").value("test@test.com"))
                .andExpect(jsonPath("$.data.username").value("testuser"));
    }

    @Test
    @DisplayName("내 정보 조회 API - 쿠키 없으면 실패")
    void getMyInfo_NoCookie_Fail() throws Exception {
        // given
        lenient().when(jwtProvider.validateToken(any())).thenReturn(false);
        lenient().when(securityUtil.getCurrentUserId(any())).thenReturn(null);

        // when & then
        mockMvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("비밀번호 변경 API - 성공 시 새 accessToken/refreshToken 쿠키를 설정한다")
    void updatePassword_RotatesTokens() throws Exception {
        // 비밀번호 변경 성공 후 현재 기기에 새 토큰 쿠키가 내려가는지 검증한다.
        String token = "valid-token";
        Cookie cookie = new Cookie("accessToken", token);
        User user = User.builder()
                .email("test@test.com")
                .username("testuser")
                .build();
        AuthTokenResult tokenResult = AuthTokenResult.builder()
                .accessToken("new-access-token")
                .refreshToken("new-refresh-token")
                .build();

        when(jwtProvider.validateToken(token)).thenReturn(true);
        when(jwtProvider.getEmail(token)).thenReturn("test@test.com");
        when(jwtProvider.getRole(token)).thenReturn("ROLE_USER");
        when(securityUtil.getCurrentUserId(any())).thenReturn(1L);
        when(userService.updatePassword(1L, "oldPassword123!", "newPassword123!"))
                .thenReturn(user);
        when(authService.rotateTokens(user)).thenReturn(tokenResult);

        mockMvc.perform(patch("/api/users/password")
                .cookie(cookie)
                .contentType("application/json")
                .content("{\"currentPassword\":\"oldPassword123!\",\"newPassword\":\"newPassword123!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200));

        verify(jwtProvider).setRefreshTokenCookie(any(), eq("new-refresh-token"));
        verify(jwtProvider).setAccessTokenCookie(any(), eq("new-access-token"));
    }

    @Test
    @DisplayName("회원 탈퇴 API - 성공 시 로그아웃, DB삭제, 쿠키만료 확인")
    void deleteUser_Success() throws Exception {
        // given
        String token = "valid-token";
        Cookie cookie = new Cookie("accessToken", token);

        when(jwtProvider.validateToken(token)).thenReturn(true);
        when(jwtProvider.getEmail(token)).thenReturn("test@test.com");
        when(jwtProvider.getRole(token)).thenReturn("ROLE_USER");

        when(securityUtil.getCurrentUserId(any())).thenReturn(1L);

        // when & then
        mockMvc.perform(delete("/api/users/me")
                .cookie(cookie)
                .principal(new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                        "test@test.com", null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("탈퇴 완료"));

        // 호출 순서 및 횟수 검증
        verify(authService).logout("test@test.com");
        verify(userService).withdraw(1L);
        verify(jwtProvider).clearRefreshTokenCookie(any());
        verify(jwtProvider).clearAccessTokenCookie(any());
    }

    @Test
    @DisplayName("회원 탈퇴 API - 인증 안 된 사용자는 401 에러")
    void deleteUser_Unauthorized() throws Exception {
        // given
        when(securityUtil.getCurrentUserId(any())).thenReturn(null);

        // when & then
        mockMvc.perform(delete("/api/users/me"))
                .andExpect(status().isUnauthorized());
    }
}

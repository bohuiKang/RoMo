# 🚀 RoMo Backend

RoMo 서비스의 백엔드 API 서버입니다.

## 🛠 개발 및 테스트 환경 가이드

프로젝트의 빠른 개발과 테스트를 위해 다음과 같은 초기 데이터 및 환경 설정이 되어 있습니다.

### 1. 주요 파일 및 역할
| 파일/디렉토리 | 역할 | 관리 가이드 |
| :--- | :--- | :--- |
| `.env` | 로컬 환경 변수 설정 (DB, JWT, 계정 정보) | **보안 주의**: Git 커밋 금지 |
| `DataInitializer.java` | 서버 구동 시 Admin/Test 계정 자동 생성 | `local`, `dev` 프로필에서만 작동 |
| `data.sql` | 기초 약관 데이터 (Terms) 자동 삽입 | 초기 약관 데이터 유지용 |
| `BE_test.html` | 브라우저 전용 독립형 API 테스트 대시보드 | 로컬 전용 (Git 제외) |

### 2. 세부 설정 내역

#### 환경 변수 관리 (`.env`)
*   `application.properties`는 모든 민감한 정보를 `${VARIABLE}` 형식으로 참조합니다.
*   로컬 실행 시 IDE(IntelliJ 등)의 `EnvFile` 플러그인을 사용하거나, 외부 주입을 통해 `.env`의 내용을 로드해야 합니다.

#### 계정 자동 생성 (`DataInitializer`)
*   **작동 경로**: `src/main/java/com/romo/common/initializer/DataInitializer.java`
*   **작동 조건**: `spring.profiles.active=local` (또는 `dev`) 설정 시 실행
*   **생성 계정**: `.env`에 정의된 `ADMIN_EMAIL`, `TEST_USER_EMAIL` 정보를 바탕으로 계정이 없으면 자동 생성합니다.
*   **비밀번호**: 보안을 위해 BCrypt 암호화되어 DB에 저장됩니다.

#### API 테스트 대시보드 (`BE_test.html`)
*   서버 실행 후 브라우저에서 해당 파일을 열면 즉시 API 테스트가 가능합니다.
*   **⚡빠른 로그인**: 관리자/테스트 유저 정보를 클릭 한 번으로 입력하여 테스트 효율을 높입니다.

---

## 🏗 주요 기술 스택
- **Language**: Java 21
- **Framework**: Spring Boot 3.5.13
- **Security**: Spring Security (JWT & OAuth2)
- **Database**: PostgreSQL, Redis
- **ORM**: Spring Data JPA
- **API Doc**: SpringDoc OpenAPI (SwaggerUI)

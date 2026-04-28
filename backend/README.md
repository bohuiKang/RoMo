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

---

## 🏗 주요 기술 스택
- **Language**: Java 21
- **Framework**: Spring Boot 3.5.13
- **Security**: Spring Security (JWT & OAuth2)
- **Database**: PostgreSQL (Domain Data), Redis (Cache & Message Queue)
- **Storage**: Amazon S3 (Receipt Image Assets)
- **Messaging**: Redis-based Asynchronous Task Queue (FIFO)
- **ORM**: Spring Data JPA
- **Performance**: Batch Fetching & In-memory Map Caching (Solving N+1 Problem)
- **API Doc**: SpringDoc OpenAPI (SwaggerUI)

---

### 📑 RoMo 비동기 OCR 시스템 로직 정리

#### 1. 시스템 구조 (Architecture)
*   **엔티티**: `Expense` (지출) ↔ `ExpenseOcr` (분석결과) 가 **1:1 양방향 관계**로 연결
*   **통신**: 백엔드는 API 서버와 AI 분석기가 **Redis를 중간 큐(Queue)**로 사용하는 메시징 구조

---

#### 2. 단계별 처리 흐름

| 단계 | 주체 | 동작 핵심 |
| :--- | :--- | :--- |
| **1. 스캔 요청** | 프론트 ➡️ 백엔드 | S3 Key를 전달하며 분석 요청. 백엔드는 **`job_id`**를 즉시 발급하고 DB에 '분석 대기' 레코드를 생성함. |
| **2. 비동기 큐잉** | 백엔드 ➡️ Redis | 백엔드는 `OcrRequestMessage`를 Redis의 `ocr:request:queue`에 Push하고 사용자에게 즉시 응답함. |
| **3. AI 분석** | AI Worker 🔄 S3 | (별도 프로세서) 큐에서 작업을 꺼내 S3 이미지를 분석하고, 결과를 **DB의 `ExpenseOcr` 테이블에 업데이트**함. |
| **4. 결과 확인** | 프론트 ⬅️ 백엔드 | 프론트는 `job_id`를 이용해 분석이 끝났는지 확인하거나 결과를 받아옴. 사용자는 확인/수정함. |
| **5. 지출 저장** | 프론트 ➡️ 백엔드 | 최종 확정된 지출 데이터와 함께 **`ocrJobId`**를 전송함. 백엔드는 해당 ID를 가진 OCR 레코드를 찾아 지출과 연결함. |

---

#### 3. 핵심 비즈니스 로직 (Code Level)

1.  **매칭 메커니즘**: `job_id`는 분석 시점과 저장 시점을 잇는 **Correlation Key** 
    *   지출 생성 시 `ocrJobId`가 있으면 `sourceType`을 자동으로 `OCR`로 설정
2.  **성능 최적화**: 지출 목록 조회 시 멤버/유저 정보를 **Batch Fetching(O(1))**으로 가져와서 속도 극대화
3.  **데이터 무결성**: 사용자가 OCR 결과를 수정하더라도 `ExpenseOcr` 테이블에는 **원본 분석 데이터(Raw Text)**가 그대로 보존되어 있어 추후 감사나 재분석 가능

---

#### 4. 데이터 흐름도

```mermaid
graph LR
    A[사용자] -- "1. 이미지 스캔" --> B(Backend)
    B -- "2-1. Job ID 발급 & DB 생성" --> C[(Database)]
    B -- "2-2. 작업 Push" --> D{Redis Queue}
    D -- "3. 분석 수행" --> E[AI Worker]
    E -- "4. 분석 결과 Update" --> C
    A -- "5. 지출 확정 (Job ID 포함)" --> B
    B -- "6. 지출+OCR 연결" --> C
```

프론트
  -> 영수증 사진을 백엔드에 업로드

백엔드
  -> S3에 저장
  -> OCR jobId 생성
  -> DB에 작업 저장
  -> Redis ocr:request:queue에 작업 넣음

AI
  -> Redis queue에서 작업 꺼내야 함
  -> S3에서 이미지 다운로드
  -> OCR 분석
  -> Spring webhook 호출

백엔드
  -> webhook 결과 DB 저장
  -> SSE로 프론트에 실시간 알림

프론트
  -> OCR 결과 표시
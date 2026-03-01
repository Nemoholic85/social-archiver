# > social_archiver

**// save what matters from your social feeds**

SNS에서 발견한 콘텐츠를 한곳에 아카이브하고, Obsidian에 Markdown으로 동기화하는 개인 저장소.

---

## 기능

| 기능                | 설명                                                   |
| ------------------- | ------------------------------------------------------ |
| **웹 아카이브**     | URL 붙여넣기 → 자동 스크래핑 → DB 저장                 |
| **Chrome 확장**     | 우클릭 / 팝업 / `Ctrl+Shift+S` 단축키                  |
| **Obsidian 동기화** | 아카이브 → YAML frontmatter Markdown 자동 변환         |
| **모바일 공유**     | PWA Share Target — 아무 앱에서 공유 버튼 → 아카이브    |
| **스마트 분류**     | 카카오톡/텔레그램으로 공유해도 내용 URL 기준 자동 분류 |

## 지원 플랫폼

`𝕏 Twitter` `▶ YouTube` `📸 Instagram` `🧵 Threads` `📘 Facebook` `🤖 Reddit` `💼 LinkedIn` `🐙 GitHub` `✈️ Telegram` `📝 Blog/Web`

## 기술 스택

```
frontend    Next.js 16 (Turbopack) + TypeScript
database    Neon DB (Serverless PostgreSQL)
orm         Drizzle ORM
extension   Chrome Manifest V3
plugin      Obsidian Plugin API
pwa         Web Share Target API + Service Worker
```

## 시작하기

### 1. 설치

```bash
git clone https://github.com/Nemoholic/social-archiver.git
cd social-archiver
npm install
```

### 2. 환경변수

```bash
cp .env.local.example .env.local
# .env.local에 Neon DB URL 입력
```

### 3. DB 마이그레이션

```bash
npx drizzle-kit push
```

### 4. 실행

```bash
npm run dev
# → http://localhost:3000
```

## Chrome 확장 설치

1. `chrome://extensions` → 개발자 모드 ON
2. "압축 해제된 확장 프로그램 로드" → `extension/` 폴더 선택
3. 사용: 우클릭 메뉴 / 팝업 / `Ctrl+Shift+S`

## Obsidian 플러그인 설치

1. `.obsidian/plugins/social-archiver-sync/` 폴더 생성
2. `obsidian-plugin/` 안의 `manifest.json` + `main.js` 복사
3. 설정 → 커뮤니티 플러그인 → 활성화
4. `Ctrl+P` → "Sync archives now"

## 모바일 (PWA)

1. 모바일 Chrome으로 서버 URL 접속
2. 메뉴 → "홈 화면에 추가"
3. 아무 앱에서 공유 → `social_archiver` 선택

## 프로젝트 구조

```
social-archiver/
├── src/
│   ├── app/
│   │   ├── api/posts/       # REST API (CRUD)
│   │   ├── share/           # PWA Share Target 페이지
│   │   ├── page.tsx         # 메인 UI
│   │   ├── globals.css      # 디자인 시스템
│   │   └── components.css   # 컴포넌트 스타일
│   └── lib/
│       ├── db.ts            # Neon DB 클라이언트
│       ├── schema.ts        # Drizzle 스키마
│       ├── scraper.ts       # 스크래핑 엔진
│       ├── platform-detect.ts # 플랫폼 감지 + 스마트 분류
│       ├── types.ts         # 타입 정의
│       └── cors.ts          # CORS 유틸
├── extension/               # Chrome 확장
├── obsidian-plugin/          # Obsidian 플러그인
└── public/
    ├── manifest.json        # PWA 매니페스트
    └── sw.js                # Service Worker
```

## 라이선스

MIT

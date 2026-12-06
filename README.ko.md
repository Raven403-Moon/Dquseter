<p align="center">
  <img src="public/logo.svg" width="72" alt="Dquseter 로고" />
</p>
<h1 align="center">Dquseter</h1>

<p align="center">
  <a href="README.md">English</a> · <b>한국어</b>
</p>

> Discord 퀘스트와 게임 뱃지를 쉽게. [Discord Quest Completer](https://github.com/markterence/discord-quest-completer)(MIT)를 기반으로 만들었어요.

Dquseter는 게임을 설치하지 않아도 Discord가 "플레이 중"으로 인식하게 해 주는 Windows 데스크톱 앱이에요.
Discord의 감지 가능한 게임 목록에 있는 실행파일 이름과 폴더 경로를 그대로 흉내 낸 아주 작은 더미 실행파일을 만들어 실행합니다.

## 기능

- **퀘스트**: Discord 퀘스트 페이지 같은 카드 목록에서 게임을 이름·별칭·실행파일로 검색하고, 장르로 거르고, 즐겨찾기와 최근 목록을 볼 수 있어요. **퀘스트 시작** 한 번이면 실행파일 선택, 더미 생성, 실행, 타이머(기본 15분), 자동 종료까지 끝나요.
- **뱃지 미션: 게임 다양성(Game Variety)**: 아직 안 해본 게임을 자동으로 골라, 정해진 시간만큼 켰다 끄기를 반복해서 목표 개수(기본 100개)까지 진행해요. 동시 실행 수와 순서(인기순/랜덤)를 고를 수 있어요.
- **뱃지 미션: 게임 시간(Game Time)**: 계속 실행 모드예요. 고른 게임을 계속 켜 두고, 꺼지면 다시 켜고, PC 절전을 막아요.
- **게임 창 표시 방식**: 백그라운드(트레이 아이콘만), 최소화, 창 보이기 중에 골라요. 처음 실행할 때 묻고, 설정에서 바꿀 수 있어요.
- **한국어 / English** UI, **다크 / 라이트 / 시스템** 테마.

> [!WARNING]
> 앱에 보이는 진행도는 Dquseter가 로컬에 기록한 값이에요. 실제 뱃지 진행도는 Discord 프로필에서 확인하세요.
> 게임 다양성 / 게임 시간 뱃지는 Discord의 실험 기능이라 일부 계정에만 보여요.
> 이 방식은 Discord 이용약관에 어긋날 수 있고, 계정 제재 위험은 본인 책임이에요.

## 앱으로 실행해야만 작동하나요?

네. Dquseter는 데스크톱 앱(Tauri)으로 실행해야 해요. 더미 실행파일을 만들고 실행하는 건 앱의 Rust 백엔드가 하기 때문이에요.
개발 서버(`pnpm dev`, http://localhost:1420)를 일반 브라우저로 열면 **UI 미리보기**만 돼요. 이때는 노란 안내 배너가 뜨고 실행 버튼이 비활성화돼요.

필요한 것:

1. **Discord 데스크톱 앱**이 켜져 있어야 해요. 웹 브라우저 Discord는 게임을 감지하지 못해요.
2. Discord 설정 → 활동 개인정보 → **현재 활동 상태 공유**가 켜져 있어야 해요.
3. 뱃지를 쓰려면 Discord 설정 → 데이터 및 개인정보에서 분석과 활동 상태 감지가 켜져 있어야 해요.

## 작동 원리

1. **게임 목록**: Discord의 감지 가능한 게임 목록(`/api/applications/detectable`)을 GitHub 미러 → Discord API → 내장 `src/assets/gamelist.json` 순서로 받아요. 게임마다 Discord가 찾는 실행파일 이름이 들어 있어요(예: `overwatch.exe`, `_retail_/wow.exe`).
2. **더미 실행파일**: 아주 작은 Win32 러너(`src-win`, 약 6KB, CRT 없음)를 앱 옆 `games/<appId>/<경로>/<실행파일 이름>`으로 복사해요.
3. **실행**: `--title "<게임 이름>"`과 `--hidden` / `--minimized` 옵션으로 실행해요. Discord는 실행 중인 프로세스를 훑어보다가 그 게임을 플레이 중으로 표시해요.
4. **중지 / 상태 확인**: 백엔드가 프로세스 핸들을 PID별로 들고 있어서, 게임 하나만 정확히 끄고, 살아 있는지 확인하고(계속 실행 모드는 다시 켬), Dquseter가 꺼질 때 모두 정리해요.

## 설치

Releases에서 빌드를 받거나, 아래 방법으로 직접 빌드하세요.

> [!IMPORTANT]
> 쓰기 권한이 있는 폴더에 두세요. 실행파일 옆 `games/` 폴더에 더미 게임 파일을 만들어요.
> `C:\Program Files\`처럼 관리자 권한이 필요한 폴더는 피하세요.

> [!NOTE]
> WebView2가 필요해요(Windows 11에는 기본 설치). 이전 Windows라면 [Microsoft](https://developer.microsoft.com/en-us/microsoft-edge/webview2)에서 설치하세요.

삭제하려면 앱 폴더를 지우면 돼요. 더미 파일 정리는 언제든 `games/` 폴더를 지우면 돼요.

## 개발

필요한 것: [Tauri 사전 준비](https://tauri.app/start/prerequisites/)(Rust, MSVC), Node.js 20+, pnpm.

```bash
pnpm install
pnpm sync:runner      # src-win을 빌드해 src-tauri/resources로 복사
pnpm tauri dev        # 개발 모드로 앱 실행
pnpm tauri build      # 릴리스 빌드
```

폴더 구조:

| 경로 | 설명 |
| --- | --- |
| `src/` | Vue 3 + Tailwind 4 UI (`pages/`, `components/`, `composables/`, `i18n/`) |
| `src/composables/sessions.ts` | 실행 중인 게임, 타이머, 게임 다양성 자동 실행, 계속 실행 모드 |
| `src/i18n/` | 한국어 / 영어 문구 |
| `src-tauri/` | Tauri 2 Rust 백엔드 (더미 생성 / 실행 / 중지, 절전 방지) |
| `src-win/` | 작은 Win32 더미 러너 (C++) |

## 크레딧과 라이선스

Dquseter는 Mark Terence Tiglao의 [Discord Quest Completer](https://github.com/markterence/discord-quest-completer)를 포크해서 만들었어요.
원본이 도움이 됐다면 [원작자 후원](https://github.com/sponsors/markterence)도 고려해 주세요.

Discord는 Discord Inc.의 등록 상표예요. 이 프로젝트는 Discord Inc.와 관련이 없고 보증받지 않았어요.
교육 및 개인 용도로 만든 도구이고, 계정 정지 등 결과에 대해 관리자는 책임지지 않아요.

[MIT License](LICENSE) © Mark Terence Tiglao - 2025

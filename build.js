// ============================================================
// 데일카네기 두 번째 사이트 — 정적 사이트 생성기
// 실행: node build.js  →  docs/ 에 전체 페이지 · style.css · app.js · assets/ 생성
//
// 페이지 구성
//   index.html            홈
//   courses.html          과정 안내 (교육 대상별 묶음)  +  course-<key>.html 과정별 상세 9개
//   schedule.html         개강 일정 전체
//   regions.html          지역별 안내                  +  region-<slug>.html 지역별(data.js REGIONS 수만큼)
//   concerns.html         고민별 안내                  +  concern-<slug>.html 12개
//   corporate.html        기업 맞춤 교육
//   reviews.html          추천의 글 · 수강 후기 발췌
//   about.html            데일 카네기 소개
//   faq.html              자주 묻는 질문
//   404.html              없는 주소
//
// · 일정·지역·과정·후기는 첫 사이트(../site/data.js)와 같은 데이터를 쓴다.
//   일정이 바뀌면 그 파일만 고치고 두 사이트를 각각 다시 빌드하면 된다.
// · 문구는 content*.js, 디자인은 src/style.css, 동작은 src/app.js
// ============================================================
const fs = require("fs");
const path = require("path");
const { YEAR_LABEL, NEXT_TERM, FORM_ENDPOINT, PHONE, SCHEDULE: SCHEDULE_RAW, REGIONS, BRANCH, COURSES, REVIEWS: REVIEWS_RAW, ALUMNI } = require("../site/data.js");
// 본사 금액을 아직 받지 못한 기수(data.js feeEst)는 금액을 어디에도 적지 않는다 — 읽을 때 fee 를 비워 목록·문장·구조화 데이터에서 함께 빠지게 한다 (2026-12-24 사장님)
const SCHEDULE = SCHEDULE_RAW.map((r) => (r.feeEst ? { ...r, fee: null } : r));
// 후기는 원문에서 짧게 발췌해 다듬은 것만 싣고, site 1과 다른 대목(alt)을 쓴다 (2026-10-01 사장님 지시)
const REVIEWS = REVIEWS_RAW.map((r) => ({ ...r, ...(r.alt || {}) }));
const { ENDORSEMENTS } = require("../site/ceo-content.js"); // 추천의 글 — 공인의 발언이라 원문 인용
const C = require("./content.js");
const { COURSE_DETAIL, COURSE_GROUPS } = require("./content-courses.js");
const { CONCERNS } = require("./content-concerns.js");
const { ABOUT, CORPORATE, REGION, PAGES } = require("./content-pages.js");
const { TOPICS } = require("./content-topics.js");
const { NEXT_COHORT, YOUTH_CAMP, PREP_COPY } = require("./content-extra.js"); // 다음 기수 대기·청소년 캠프 (2026-10-15), 사이트 전체 사전 안내 (2026-10-22)

// ------------------------------------------------------------
// 사이트 설정
// ------------------------------------------------------------
// IndexNow 공용 키 — 첫 사이트·드림과외 등과 같은 값을 쓴다
const INDEXNOW_KEY = "5e5ad86af25533efae3948773b676a6c";
const SUFFIX_MAX = 40; // 접미사까지 더한 최종 제목의 상한 (검색 결과에서 잘리지 않는 길이)
const SITE = {
  // 도메인이 정해지면 입력 (예: "https://example.co.kr"). 비어 있으면 canonical·og:url·sitemap을 빼고 noindex로 빌드한다
  BASE_URL: "https://ceotrainingcourse.com",
  NAME: "데일카네기 리더십 트레이닝",
  TAG: "리더십 트레이닝", // 헤더 로고 옆 한글 표기
  TITLE: `데일카네기 리더십 교육 | 최고경영자 코스·DCC ${YEAR_LABEL}`,
  DESC: `데일카네기 최고경영자 코스, 데일카네기 코스(DCC), 리더십·프레젠테이션 과정, 기업 맞춤 교육, ${YEAR_LABEL} 일정, 무료 상담`,
  SUFFIX: " | 데일카네기 리더십 트레이닝",
  // 우클릭·F12·드래그·텍스트 선택 막기는 넣지 않는다(2026-09-15 과외 계열에서 해제 — 방문자가 번호·주소를
  // 복사하지 못하는 부작용. 첫 사이트도 2026-09-29 해제). 꺼 둔 채 남아 있던 코드도 09-29에 지웠다
  // 방문 분석 스크립트 (첫 사이트는 data-site="carnegie").
  // PC에서 전화 버튼을 누르면 번호 창을 띄우는 것도 이 스크립트가 전 사이트 공통으로 한다.
  // ⚠ 키는 sangsang-workers/src/analytics.js 의 SITES·SITE_ORDER·SITE_GROUPS 세 곳에
  //    모두 등록해야 한다. 빠뜨리면 /collect 가 400으로 버려 수집이 조용히 0건이 된다
  TRACKER: { src: "https://xn--vb0by3y5wigqb.com/t.js", site: "ceotraining" },
  // 서치콘솔·서치어드바이저 소유 확인 코드. 여러 개면 쉼표로 잇는다
  VERIFY_GOOGLE: "bhqpXwWMSpIoW955iC-vJyqIDKS3xZaNV_rXebOswkk",
  VERIFY_NAVER: "126647b38491a989a24ebfb64bc5e0ca081c4836,f225944c909aefda110b2ab042b9a143b4d593c2", // 앞: ceotrainingcourse.com · 뒤: www 로 먼저 등록했던 것
};

// 문의 남기기 장 (2026-12-03 사장님) — 파일은 ask.html, 주소는 /ask (src/worker.js 가 /ask 에 이 파일을 내준다).
//   noindex,follow · 사이트맵·RSS 에 넣지 않고 다른 페이지에서 링크하지 않는다 → buildAsk()
const ASK_FILE = "ask.html";

const OUT = path.join(__dirname, "docs"); // 첫 사이트와 같은 배포 구조 (GitHub Pages: main 브랜치 /docs)
const SRC = path.join(__dirname, "src");
const ASSET_FROM = path.join(__dirname, "..", "site", "assets"); // 얼굴 처리된 사진만 들어 있는 폴더 — 원본(교육과정사진)은 쓰지 않는다
// 이 사이트만의 자산은 여기에 둔다. 같은 이름이 있으면 이쪽이 이긴다.
// 공유 카드(og.png)처럼 사이트 이름이 박히는 것은 첫 사이트와 같은 파일을 쓸 수 없다
const ASSET_OWN = path.join(__dirname, "assets");
const ASSETS = ["dc-logo-white.png", "dc-logo-black.png", "class-001.jpg", "class-006.jpg", "class-007.jpg", "class-009.jpg", "dale-book.jpg", "og.png"];
const VER = Date.now().toString(36); // 빌드마다 갱신 — CSS·JS 캐시 어긋남 방지

const fee = (v) => (v == null ? "상담 시 안내" : v.toLocaleString("ko-KR") + "원");
// 행의 수강료 — 본사 금액을 받기 전인 기수(data.js feeEst)는 금액 대신 '추후 확정'이라고만 적는다
//   (2026-12-24 사장님 "금액 예정으로 되어 있는건 지워줄래? 미정으로 하든지 추후 정한다고". 12-02~12-23 에는 지난 기수 금액에 '(예정)'을 붙여 적었다)
const feeOf = (r) => (r.feeEst ? "추후 확정" : fee(r.fee));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lines = (arr) => arr.map((t) => `<span class="ln">${esc(t)}</span>`).join(" ");
const tl = (t) => (Array.isArray(t) ? lines(t) : esc(t)); // 제목: 배열이면 줄 단위, 문자열이면 그대로
const R = (s, name) => s.replace(/\{R\}/g, name);


// 조사는 앞말 받침에 따라 갈린다 — 지역명·지사명·주제명이 값으로 들어오므로 고정할 수 없다.
// 괄호가 뒤에 붙어도 마지막 한글을 기준으로 읽는다 — "전북(전주)" 는 '주'로 본다
const jong = (w) => {
  const m = String(w).match(/[가-힣0-9](?=[^가-힣0-9]*$)/);
  if (!m) return 0; // 영문·기호로 끝나면 받침 없는 것으로 본다
  const c = m[0].charCodeAt(0);
  if (c >= 48 && c <= 57) return [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][c - 48]; // 영 일 이 삼 사 오 육 칠 팔 구
  return (c - 0xac00) % 28;
};
const eun = (w) => (jong(w) ? "은" : "는");
const iga = (w) => (jong(w) ? "이" : "가");
const eul = (w) => (jong(w) ? "을" : "를");

// ------------------------------------------------------------
// 개강 상태 — 첫 사이트와 같은 기준. 페이지에서도 접속 시점 기준으로 다시 계산한다(app.js)
//   접수 중(open) → 개강 7일 이내(soon) → 개강 완료(past) → 수료일 경과(done) / "MM.DD"가 아니면 일정 문의(tba)
// ------------------------------------------------------------
const TODAY_KST = (() => { const d = new Date(Date.now() + 9 * 3600 * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); })();
// 날짜 해석은 lib-dates.js 한 곳에만 둔다 — test-dates.js가 같은 함수를 검사한다
const D = require("./lib-dates.js");
const schedDate = (mmdd, ref = TODAY_KST) => D.schedDate(mmdd, ref);
const closeDate = (r) => D.closeDate(r, TODAY_KST);
const schedStatus = (r) => D.schedStatus(r, TODAY_KST);
const isoDay = D.isoDay;
const TODAY = isoDay(TODAY_KST);
// 페이지 날짜 — 파일 이름을 시드로 한 달에 한 번만 바뀐다(전 사이트 정책: URL 시드·월 단위 고정, 주 단위 랜덤 회전 금지).
//   빌드 날짜를 그대로 쓰면 다시 빌드할 때마다 모든 페이지가 한꺼번에 '수정됨'이 된다(2026-09-29 점검).
//   이번 달 안의 고정 날짜(1~28일), 아직 오지 않았으면 지난달 같은 날. 공개일(2026-09-22)보다 앞서지 않는다.
//   JSON-LD dateModified · 사이트맵 lastmod · 푸터 '정보 업데이트' 가 모두 이 값을 쓴다
//   EDITED: 본문을 실제로 고친 페이지는 고친 날을 적는다 — 시드 날짜보다 늦을 때만 쓰인다(2026-12-16). 답 한 문장만 함께 바뀐 지역 페이지는 넣지 않는다
//   2026-12-22 점검(보고서 31·155·161번): 홈·지역별 안내·CEO 주제 허브·사전 안내는 12-16 에 인천이 늘고 대전 날짜가 바뀌었는데 날짜가 그대로여서 그날을 적었다.
//   FIX_1222 = 12-22 점검으로 보이는 글을 고친 장(개강 일정, 모집 중인 지역 23장)의 날짜 — 올리는 날(KST)이 다르면 이 값 하나만 고친다
const FIX_1222 = "2026-12-22";
//   FIX_1224 = 12-24 본사 최신 목록 반영(대구 HIP 10기 추가, 포항 29기 날짜·금액, 목록에 없는 상주·서울 DCC·이천여주양평·구미 빼기)으로 일정이 바뀐 장
const FIX_1224 = "2026-12-24";
const EDITED = { "course-ceo.html": FIX_1224, "course-dcc.html": FIX_1224, "course-hip.html": FIX_1224, "faq.html": "2026-12-16", "about.html": "2026-12-16", "schedule.html": FIX_1224, "index.html": FIX_1224, "regions.html": FIX_1224, "topic-ceo.html": "2026-12-16", "next-cohort.html": "2026-12-16" };
//   EDITED_SET: 한 지역을 묶어서 적는다 — 새로 만든 인천 17장(처음 올린 날보다 앞선 날짜를 쓰지 않게), 개강일이 바뀐 대전 17장 (2026-12-16)
//   여러 줄에 걸리면 가장 늦은 날을 쓴다. 12-22 줄의 지역은 그날 모집 중이던 곳을 그대로 적은 것이라 일정이 바뀌어도 고치지 않는다
const EDITED_SET = [
  [/^(region-incheon\.|incheon-)/, "2026-12-16"], [/^(region-daejeon\.|daejeon-)/, "2026-12-16"],
  [/^region-(seoul|busan|daegu|daejeon|gwangju|ulsan|incheon|jeonbuk|cheonan-asan|yongin|suwon|goyang|siheung|gwangmyeong|hwaseong-osan|gwangju-hanam|icheon|pohang|gumi|sangju|changwon|jinju|yeosu)\.html$/, FIX_1222],
  // 12-24: 일정이 바뀐 여섯 지역(지역 장 + 주제 조합 장) — 포항(날짜·금액), 대구(HIP 추가), 서울(DCC 빠짐), 상주·이천·구미(기수 빠짐)
  [/^(region-)?(pohang|daegu|seoul|sangju|icheon|gumi)[.-]/, FIX_1224],
];
const editedSet = (file) => EDITED_SET.filter(([re]) => re.test(file)).map(([, d]) => d).sort().pop() || "";
const LAUNCH_DAY = Date.UTC(2026, 8, 22);
const seedHash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h); };
function pageDate(file) {
  const off = seedHash("m:" + file) % 28;
  const d = new Date(TODAY_KST);
  let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1 + off);
  if (t > TODAY_KST) t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1 + off);
  return [isoDay(Math.max(t, LAUNCH_DAY)), EDITED[file] || "", editedSet(file)].sort().pop();
}
const ST_LABEL = { open: "접수 중", soon: "마감 임박", past: "개강 완료", done: "종료", tba: "일정 문의" };
const isActive = (r) => D.isActive(r, TODAY_KST);
const openKey = (r) => { const t = schedDate(r.open); return t == null ? "9999" : isoDay(t); };
const byOpen = (a, b) => openKey(a).localeCompare(openKey(b));
const bySchedule = (a, b) => (isActive(a) === isActive(b) ? byOpen(a, b) : isActive(a) ? -1 : 1);
const isDayCourse = (r) => /일$/.test(String(r.weeks || ""));
const nextOf = (rows) => rows.filter((r) => schedDate(r.open) != null).sort(byOpen)[0];
// "목·금" 같은 표기를 schema.org DayOfWeek로 — 구조화 데이터에 한글 요일을 그대로 넣으면 읽히지 않는다
const DAY_LD = { 월: "Monday", 화: "Tuesday", 수: "Wednesday", 목: "Thursday", 금: "Friday", 토: "Saturday", 일: "Sunday" };
const byDayLd = (day) => String(day || "").split(/[·,\s]+/).map((d) => DAY_LD[d.trim()]).filter(Boolean).map((d) => `https://schema.org/${d}`);
const nextLabel = (r) => (r ? `${r.open}(${r.day})` : "");
// 일정 날짜 칸 — YEAR_LABEL(2026 하반기)과 다른 해에 열리는 기수만 연도를 붙인다 ("2027.01.12", 2026-11-02 서울 CEO 104기)
const BASE_YEAR = parseInt(YEAR_LABEL, 10);
// '2026 하반기 N개 기수 모집' — 다른 해 개강 기수(2027.01 서울 CEO 104)가 섞이면 연도 라벨을 뺀다
const termPrefix = (rows) => (rows.some((r) => { const t = schedDate(r.open); return t != null && new Date(t).getUTCFullYear() !== BASE_YEAR; }) ? "" : `${YEAR_LABEL} `);
const openLabel = (r) => { const t = schedDate(r.open); return t != null && new Date(t).getUTCFullYear() !== BASE_YEAR ? `${new Date(t).getUTCFullYear()}.${r.open}` : r.open; };

// 일정표 필터 = 교육 대상 01~03과 같은 묶음
const GROUPS = [
  { key: "ceo", label: "경영자", courses: ["ceo"] },
  { key: "leader", label: "리더 · 팀장", courses: ["tla", "lac", "ltm", "dylp"] },
  { key: "personal", label: "직장인 · 개인", courses: ["dcc", "hip", "dcs", "youth"] },
];
function groupsOf(r) {
  const g = GROUPS.filter((x) => x.courses.includes(r.course)).map((x) => x.key);
  // CEO 대상 기수는 경영자 필터에도 넣는다 — 과정 이름이 아니라 데이터의 variant로 판정한다
  if (!g.includes("ceo") && /CEO|경영자/.test(String(r.variant || ""))) g.push("ceo");
  return g;
}
const COURSE_ORDER = ["ceo", "dcc", "dcs", "lac", "ltm", "dylp", "hip", "tla", "youth"];
// 지금 일정(SCHEDULE)에 있는 과정 — 홈 첫 화면·일정 페이지 설명문의 '○○ 과정의 개강 일정'에 쓴다. 일정에 없는 과정을 적지 않는다
//   (2026-12-09 검토: 2027 상반기에는 리더십·프레젠테이션 기수가 없다)
const SCHED_KINDS = COURSE_ORDER.filter((k) => SCHEDULE.some((x) => x.course === k));
const KIND_LIST = SCHED_KINDS.map((k) => ({ ceo: "최고경영자 코스", dcc: "데일카네기 코스(DCC)", youth: "청소년 리더십 과정" })[k] || COURSES[k].name).join(", ");
const KIND_CODES = SCHED_KINDS.map((k) => ({ ceo: "최고경영자 코스", dcc: "DCC", youth: "청소년 리더십 과정" })[k] || COURSES[k].code).join("·");
const BRANCH_ORDER = ["hq", "gyeonggi", "korea", "daejeon", "jeonbuk", "daegu", "busan", "changwon", "gwangju", "ulsan"];
const courseFile = (k) => `course-${k}.html`;
const regionFile = (s) => `region-${s}.html`;
const concernFile = (c) => `concern-${c.slug}.html`;
const topicFile = (t) => `topic-${t.slug}.html`;
const comboFile = (regionSlug, t) => `${regionSlug}-${t.slug}.html`;
const COMBO_TOPICS = TOPICS.filter((t) => t.combo);

// 빌드 시점의 모집 현황 (페이지에서 접속 시점 기준으로 다시 계산한다)
const ACTIVE = SCHEDULE.filter(isActive);
// 사전 안내를 앞세울 때 — 올해 기수 가운데 이미 개강(종료 포함)한 쪽이 더 많을 때 (2026-10-22 사장님 "내년 과정 미리 문의하는 시스템… 잘 반영해줘").
//   헤더 알약·홈 첫 슬라이드·상담 창·모바일 메뉴·푸터·빈 일정 칸이 '다음 기수 사전 안내'로 바뀐다. 내년 SCHEDULE 이 들어오면 저절로 꺼진다
const PREP = SCHEDULE.length - ACTIVE.length > ACTIVE.length;
const PREP_TXT = (k) => String(PREP_COPY[k]).replace(/\{NEXT\}/g, NEXT_TERM).replace(/\{YEAR\}/g, YEAR_LABEL);
const LIVE = {
  count: ACTIVE.length,
  regions: new Set(ACTIVE.map((r) => r.region)).size,
  next: nextOf(ACTIVE),
  byGroup: Object.fromEntries(GROUPS.map((g) => [g.key, ACTIVE.filter((r) => groupsOf(r).includes(g.key)).length])),
  byCourse: Object.fromEntries(COURSE_ORDER.map((k) => [k, ACTIVE.filter((r) => r.course === k).length])),
  byRegion: Object.fromEntries(Object.keys(REGIONS).map((s) => [s, ACTIVE.filter((r) => r.region === s).length])),
};

// 모든 페이지에 싣는 일정 요약 — 일정표가 없는 페이지에서도 '모집 N개 기수' 같은 숫자를
// 접속 시점 기준으로 다시 계산할 수 있게 한다 (빌드 시점 값으로 굳으면 시간이 갈수록 어긋난다)
const SCHED_JSON = JSON.stringify(SCHEDULE.map((r) => ({
  o: isoDay(schedDate(r.open)),
  c: isoDay(closeDate(r)),
  d: r.open,
  w: r.day || "",
  r: r.region,
  k: r.course,
  g: groupsOf(r),
}))).replace(/</g, "\\u003c");

// ------------------------------------------------------------
// 조각
// ------------------------------------------------------------
const IC = {
  arrow: `<svg class="ic ic-arrow" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  prev: `<svg class="ic" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12 5 7 10l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  next: `<svg class="ic" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="m8 5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pause: `<svg class="ic ic-pause" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7 5v10M13 5v10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  play: `<svg class="ic ic-play" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7.5 5.2v9.6L15 10z" fill="currentColor"/></svg>`,
  phone: `<svg class="ic" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6.6 3.8h2.6l1.3 3.6-1.7 1.3a11.6 11.6 0 0 0 6.5 6.5l1.3-1.7 3.6 1.3v2.6a2 2 0 0 1-2.2 2A16.4 16.4 0 0 1 4.6 6a2 2 0 0 1 2-2.2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
  plus: `<svg class="ic ic-plus" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 4.5v11M4.5 10h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  close: `<svg class="ic" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  chev: `<svg class="ic ic-chev" viewBox="0 0 20 20" width="12" height="12" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

const NAV = [
  ["과정 안내", "courses.html"],
  ["개강 일정", "schedule.html"],
  ["지역별 안내", "regions.html"],
  ["고민별 안내", "concerns.html"],
  ["기업교육", "corporate.html"],
  ["데일 카네기", "about.html"],
];
const NAV_MORE = [["주제별 안내", "topics.html"], ["수강 후기", "reviews.html"], ["자주 묻는 질문", "faq.html"]];

function headerHtml(file) {
  const cur = (h) => (file === h ? ' aria-current="page"' : "");
  const links = NAV.map(([t, h]) => `<a href="${h}"${cur(h)}>${t}</a>`).join("");
  return `<header class="hd" id="hd">
  <div class="wrap hd-in">
    <a class="hd-brand" href="/" aria-label="Dale Carnegie ${SITE.TAG} 홈으로">
      <img class="logo logo-w" src="assets/dc-logo-white.png" alt="Dale Carnegie" width="900" height="229">
      <img class="logo logo-b" src="assets/dc-logo-black.png" alt="Dale Carnegie" width="900" height="229" aria-hidden="true">
      <span class="hd-tag">${SITE.TAG}</span>
    </a>
    <nav class="hd-nav" aria-label="주요 메뉴">${links}</nav>
    <div class="hd-act">
      ${PREP ? `<a class="hd-pill hd-pill-new" href="next-cohort.html"><b>NEW</b>${esc(PREP_TXT("pill").replace("년 ", " "))}</a>` : `<a class="hd-pill hd-pill-new" href="schedule.html"><b>NEW</b>${YEAR_LABEL} 모집</a>`}
      <a class="hd-pill hd-pill-cta" href="#consult">상담 신청</a>
      <button type="button" class="hd-burger" id="burger" aria-label="메뉴 열기" aria-expanded="false" aria-controls="mnav"><span></span><span></span></button>
    </div>
  </div>
</header>
<div class="mnav" id="mnav" hidden>
  <nav class="mnav-in" aria-label="모바일 메뉴">
    ${[...NAV, ...NAV_MORE].map(([t, h], i) => `<a href="${h}"${cur(h)}><small>${String(i + 1).padStart(2, "0")}</small>${t}</a>`).join("\n    ")}
    ${PREP ? `<a href="next-cohort.html"${cur("next-cohort.html")}><small>${String(NAV.length + NAV_MORE.length + 1).padStart(2, "0")}</small>${esc(PREP_TXT("menu"))}</a>` : ""}
    <a class="mnav-cta" href="#consult">상담 신청 ${IC.arrow}</a>
  </nav>
</div>`;
}

// 브레드크럼 — trail: [["홈","/"], ["과정 안내","courses.html"], ["최고경영자 코스", null]]
const abs = (h) => `${SITE.BASE_URL}/${h === "index.html" || h === "/" ? "" : h}`;
function crumbsHtml(trail) {
  return `<nav class="crumbs-nav" aria-label="현재 위치"><ol class="crumbs">${trail.map(([t, h]) => `<li>${h ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}</li>`).join("")}</ol></nav>`;
}
function crumbsLd(trail) {
  if (!SITE.BASE_URL) return null;
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: trail.map(([t, h], i) => ({ "@type": "ListItem", position: i + 1, name: t, ...(h ? { item: abs(h) } : {}) })) };
}

// 하위 페이지 공통 히어로 (홈보다 낮은 어두운 띠)
function heroSm({ trail, badge, eyebrow, title, sub, subHtml = "", extra = "", actions = null }) {
  const acts = actions ? `<div class="hero-actions">${actions.map(([t, h, primary]) => `<a class="btn ${primary ? "btn-white" : "btn-line"}" href="${h}">${esc(t)}${primary ? IC.arrow : ""}</a>`).join("")}</div>` : "";
  return `<section class="hero hero-sm" id="top">
  <div class="hero-bg" aria-hidden="true"><i class="glow g1"></i><i class="glow g2"></i><i class="grain"></i></div>
  <div class="wrap">
    ${trail ? crumbsHtml(trail) : ""}
    ${badge ? `<span class="hero-badge">${esc(badge)}</span>` : ""}
    ${eyebrow ? `<p class="hero-eyebrow">${esc(eyebrow)}</p>` : ""}
    <h1 class="hero-title">${Array.isArray(title) ? `<span class="ln">${esc(title[0])}</span> <span class="ln hl">${esc(title[1])}</span>` : esc(title)}</h1>
    ${subHtml ? `<p class="hero-sub">${subHtml}</p>` : sub ? `<p class="hero-sub">${esc(sub)}</p>` : ""}
    ${extra}
    ${acts}
  </div>
</section>`;
}

const secHead = ({ eyebrow, title, sub, dark = false, cls = "" }) =>
  `<div class="sec-head reveal${cls ? " " + cls : ""}">${eyebrow ? `<p class="eyebrow${dark ? " on-dark" : ""}">${esc(eyebrow)}</p>` : ""}<h2 class="h-xl${dark ? " on-dark" : ""}">${tl(title)}</h2>${sub ? `<p class="lead${dark ? " on-dark" : ""}">${esc(sub)}</p>` : ""}</div>`;

// 수강료 포함 항목 — 금액 아래 작은 단추를 누르면 그 행 아래로 목록이 펼쳐진다 (2026-12-24 사장님 "포함항목이 좀 어색하게 있네").
//   그 전에는 금액 밑에 왼쪽으로 붙은 밑줄 글자였고, 누르면 브라우저 알림 창(alert)이 떴다.
//   글 끝에 띄어 쓴 괄호 말('… (부가세 포함)')은 항목이 아니라 금액 전체에 붙는 말이라 목록 밖 덧말로 뺀다
function inclParts(text) {
  const m = String(text).match(/^(.*\S)\s+\(([^()]+)\)$/);
  return { items: (m ? m[1] : String(text)).split(/\s+·\s+/).filter(Boolean), tail: m ? m[2] : "" };
}
// 일정 행 — 수료일은 표기하지 않는다(첫 사이트와 같은 규칙). 이틀 과정만 교육일 전체를 적는다
function schedRow(r) {
  const incl = r.includes ? inclParts(r.includes) : null;
  const st = schedStatus(r);
  const c = COURSES[r.course];
  const reg = REGIONS[r.region];
  const courseName = r.variant && !/대상$/.test(r.variant) ? r.variant : c.name;
  const period = isDayCourse(r) && r.close ? `${r.open}~${r.close} · ${r.weeks}` : `${r.weeks}${r.day ? ` · 매주 ${r.day}요일` : ""}${r.time ? ` ${r.time}` : ""}`;
  return `<li class="sch-row st-${st}" data-groups="${groupsOf(r).join(" ")}" data-region="${r.region}" data-open="${isoDay(schedDate(r.open))}" data-close="${isoDay(closeDate(r))}" data-day="${esc(r.day || "")}" data-label="${esc(r.open)}">
        <div class="sch-date"><strong>${esc(openLabel(r))}</strong><span>${esc(r.day || "")}</span></div>
        <div class="sch-main"><h3><a href="${regionFile(r.region)}">${esc(r.name)}</a>${r.gi ? ` <em>${esc(r.gi)}기</em>` : ""}</h3><p><a href="${courseFile(r.course)}">${esc(courseName)}</a> · ${esc(period)}</p></div>
        <div class="sch-end">
          <div class="sch-fee">${feeOf(r)}${incl ? `<button type="button" class="fee-note" aria-expanded="false" aria-label="${esc(r.name)} 수강료 포함 항목">포함 항목${IC.chev}</button>` : ""}</div>
          <div class="sch-st"><span class="st-badge">${ST_LABEL[st]}</span></div>
          <a class="sch-cta" href="#consult" data-preset-course="${esc(c.name)}" data-preset-region="${esc(reg.name)}" aria-label="${esc(r.name)} 상담 신청">상담${IC.arrow}</a>
        </div>${incl ? `
        <div class="sch-incl" hidden><strong>수강료 포함 항목${incl.tail ? `<small>${esc(incl.tail)}</small>` : ""}</strong><ul>${incl.items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
      </li>`;
}
// tools: 대상·지역 필터가 있는 전체 목록(홈·일정 페이지) / 없으면 그대로 다 보여 주는 목록(과정·지역 페이지)
function schedListHtml(rows, { tools = false } = {}) {
  const items = rows.slice().sort(bySchedule).map(schedRow).join("\n      ");
  if (!tools) return `<ul class="sch-list reveal">\n      ${items}\n    </ul>`;
  const pills = [`<button type="button" class="pill is-on" role="radio" data-group="all" aria-checked="true">전체</button>`]
    .concat(GROUPS.map((g) => `<button type="button" class="pill" role="radio" data-group="${g.key}" aria-checked="false" tabindex="-1">${g.label}</button>`)).join("");
  const regionOpts = Object.entries(REGIONS).map(([slug, r]) => `<option value="${slug}">${r.name}</option>`).join("");
  return `<div class="sch-tools reveal" id="schTools">
      <div class="pills" role="radiogroup" aria-label="교육 대상으로 거르기">${pills}</div>
      <label class="sch-select"><span class="sr">지역 선택</span><select id="schRegion"><option value="all">전 지역</option>${regionOpts}</select></label>
    </div>
    <p class="sch-count reveal" id="schCount" aria-live="polite"></p>
    <ul class="sch-list reveal" id="schList">
      ${items}
    </ul>
    <p class="sch-empty" id="schEmpty" hidden>${esc(C.SCHEDULE_COPY.empty)} <a href="#consult">상담 신청하기</a></p>
    <div class="sch-foot">
      <button type="button" class="sch-more" id="schMore" aria-expanded="false" hidden><span></span>${IC.plus}</button>
      <button type="button" class="sch-past" id="schPast" aria-expanded="false" hidden>이미 개강한 기수 <b></b>개 <i>보기</i></button>
    </div>`;
}

// 카드 아래 '모집 현황' 줄 — 빌드 시점 값으로 찍되, app.js가 접속 시점 기준으로 다시 채운다.
// region을 주면 그 지역 기수만 센다 (지역 페이지에서 전국 숫자를 보여 주면 안 된다)
function liveFoot({ course = null, region = null, none }) {
  const rows = ACTIVE.filter((r) => (!course || r.course === course) && (!region || r.region === region));
  const next = nextOf(rows);
  const txt = rows.length
    ? `<i class="dot"></i>${rows.length}개 기수 모집 중${next ? ` · ${esc(next.open)} 개강` : ""}`
    : esc(none);
  const attrs = [course ? ` data-live-course="${course}"` : "", region ? ` data-live-region="${region}"` : "", ` data-live-none="${esc(none)}"`].join("");
  return `<span class="card-foot"${attrs}><span class="live-txt">${txt}</span><b>${IC.arrow}</b></span>`;
}

// 지역·조합 페이지 히어로의 '지금 N개 기수 모집 중' 문장 — 빌드 때 값으로 찍고 app.js가 접속 시점 기준으로
// 그 지역(주제가 있으면 그 과정들)만 다시 센다. 그사이 모두 개강해 남은 기수가 없으면 none 문장으로 바꾼다.
// 제목·설명문은 브라우저에서 바꿀 수 없으니 개강일이 지나면 다시 빌드해야 한다 (README '개강일이 지나면')
function liveSub({ tmpl, none, region, courses = null, rows }) {
  const next = nextOf(rows);
  // 날짜가 아직 없는 기수('3월 중')뿐이면 그 말을 그대로 쓴다 — '가장 빠른 개강은 문의 시 안내입니다'가 되지 않게(app.js 도 같다, 2026-12-09)
  const html = esc(tmpl)
    .replace("{N}", `<span data-n>${rows.length}</span>`)
    .replace("{NEXT}", `<span data-next>${esc(nextLabel(next) || (rows[0] && rows[0].open) || "문의 시 안내")}</span>`);
  return `<span data-live-sub data-region="${region}"${courses ? ` data-courses="${courses.join(" ")}"` : ""} data-none="${esc(none)}">${html}</span>`;
}

// 카드
// 그 지역 최고경영자 코스의 기간 — 전북은 16주다(2026-12-09 본사 목록). 과정 소개·주제 글에 적힌 '12주'를 그 지역 페이지에서만 이 값으로 바꾼다
const ceoWeeksOf = (slug) => { const x = SCHEDULE.find((r) => r.region === slug && r.course === "ceo" && /^\d+주$/.test(r.weeks || "")); return x ? x.weeks : "12주"; };
const WEEK_TIMES = { "13주": "열세 번", "16주": "열여섯 번" }; // 글 속의 '열두 번'도 같이 바꾼다
// 과정 소개 커리큘럼 아래 기간 안내 — 12주가 아닌 지역만 일정에서 읽어 적는다(옛 '지역에 따라 13주 또는 16주'는 지난 일정 기준, 2026-12-09 검토)
const CEO_ODD = [...new Map(SCHEDULE.filter((x) => x.course === "ceo" && /^\d+주$/.test(x.weeks || "") && x.weeks !== "12주").map((x) => [x.region, x.weeks])).entries()];
const CEO_WEEKS_NOTE = CEO_ODD.length ? `${CEO_ODD.map(([g, w]) => `${REGIONS[g].name} 기수는 ${w}`).join(", ")}로 운영합니다.` : "";
// 자주 묻는 질문의 {WEEKS} — 두 과정의 기간 한 줄도 일정에서 읽는다 (2026-12-16)
const DCC_WEEKS_SAID = [...new Set(SCHEDULE.filter((x) => x.course === "dcc" && /^\d+주$/.test(x.weeks || "")).map((x) => x.weeks))].sort().join(" 또는 ") || "8주";
const WEEKS_LINE = `기간은 데일카네기 코스가 ${DCC_WEEKS_SAID}, 최고경영자 코스가 12주${CEO_ODD.length ? `이고 ${CEO_ODD.map(([g, w]) => `${REGIONS[g].name} 기수만 ${w}`).join(", ")}` : ""}입니다.`;
const noteOf = (d) => String(d.curriculumNote || "").replace("{CEO_WEEKS}", CEO_WEEKS_NOTE).trim();
const ceoWk = (s, slug) => { const w = ceoWeeksOf(slug); return String(s).split("12주").join(w).split("열두 번").join(WEEK_TIMES[w] || "열두 번"); };
function courseCard(k, region = null) {
  const c = COURSES[k];
  const none = region ? `${REGIONS[region].name} 개강 일정은 문의 시 안내` : "개강 일정은 문의 시 안내";
  return `<a class="card card-course reveal" href="${courseFile(k)}">
        <span class="card-code">${esc(c.code)}</span>
        <h3>${esc(c.name)}</h3>
        <p>${esc(c.tag)}</p>
        <dl class="card-meta"><div><dt>기간</dt><dd>${esc(k === "ceo" && region ? ceoWk(c.duration, region) : c.duration)}</dd></div><div><dt>대상</dt><dd>${esc(c.target)}</dd></div></dl>
        ${liveFoot({ course: k, region, none })}
      </a>`;
}
// 과정이 하나뿐인 묶음(경영자)은 카드 하나가 덩그러니 남으므로 사진을 쓴 가로형 카드로 낸다
function courseFeature(k) {
  const c = COURSES[k];
  const d = COURSE_DETAIL[k];
  return `<a class="feature reveal" href="${courseFile(k)}">
        <span class="feature-fig"><img src="assets/${d.img}" alt="${esc(c.name)} 교육 현장" loading="lazy" decoding="async" aria-hidden="true"></span>
        <span class="feature-body">
          <span class="card-code">${esc(c.code)}</span>
          <strong>${esc(c.name)}</strong>
          <span class="feature-lead">${esc(d.lead)}</span>
          <span class="feature-meta"><i>${esc(c.duration)}</i><i>${esc(c.target)}</i></span>
          ${liveFoot({ course: k, none: "개강 일정은 문의 시 안내" })}
        </span>
      </a>`;
}
function corpCard() {
  return `<a class="card card-course reveal" href="corporate.html">
        <span class="card-code">Corporate</span>
        <h3>기업 맞춤 교육</h3>
        <p>사전 진단에서 시작해 회사마다 다르게 설계합니다</p>
        <dl class="card-meta"><div><dt>형태</dt><dd>사내·단체 과정 (4시간 특강부터 여러 회차까지)</dd></div><div><dt>대상</dt><dd>기업 · 기관 · 단체</dd></div></dl>
        <span class="card-foot">진행 방식 보기<b>${IC.arrow}</b></span>
      </a>`;
}
// 담당 지사 칸 — 담당이 확인되지 않은 지역(BRANCH 의 tbd, 지금은 인천)은 지사 이름 대신 상담 때 알려 드린다고 적는다 (2026-12-16)
const branchBox = (br) => `<div class="venue reveal">
      <h3>담당 지사</h3>
      <p>${esc(br.tbd ? "상담 때 안내" : br.label)}</p>
      <small>${br.tbd ? "상담 신청을 남겨 주시면 담당 지사와 연락 방법을 알려 드립니다." : "지사 연락은 상담 신청이나 전화 상담 버튼으로 받고 있습니다."}</small>
    </div>`;
function regionCard(slug) {
  const r = REGIONS[slug];
  return `<a class="card card-region reveal" href="${regionFile(slug)}">
        <h3>${esc(r.name)}</h3>
        <p>${esc(BRANCH[r.branch].label)}</p>
        ${liveFoot({ region: slug, none: "다음 기수 준비 중" })}
      </a>`;
}
function concernCard(c) {
  return `<a class="card card-concern reveal" href="${concernFile(c)}">
        <span class="card-word">${esc(c.word)}</span>
        <h3>“${esc(c.quote)}”</h3>
        <p>${esc(c.one)}</p>
        <span class="card-foot">원인과 방법 보기<b>${IC.arrow}</b></span>
      </a>`;
}
// 그 지역에서만 참인 사실들 — 조합 페이지 본문을 지역마다 다르게 만드는 재료
function regionFacts(slug) {
  const r = REGIONS[slug];
  const br = BRANCH[r.branch];
  const all = SCHEDULE.filter((x) => x.region === slug);
  const act = all.filter(isActive);
  const courses = [...new Set(all.map((x) => x.course))];
  // 기수 번호는 과정마다 따로 매긴다 — 과정을 가리지 않고 가장 큰 번호를 쓰면 부산이 데일카네기 코스 116기(아직 개강 전)를
  //   지역의 '가장 높은 기수'로 내세웠다(2026-12-09 검토). 최고경영자 코스(차세대 과정 제외) 번호를 먼저 쓰고, 문장에 과정 이름을 밝힌다
  const giRows = all.filter((x) => x.gi && !isNaN(+x.gi));
  const giPick = giRows.filter((x) => x.course === "ceo" && !x.variant);
  const topRow = (giPick.length ? giPick : giRows).slice().sort((p, q) => +q.gi - +p.gi)[0];
  const sisters = Object.keys(REGIONS).filter((x) => x !== slug && REGIONS[x].branch === r.branch);
  const alum = ALUMNI.filter((a) => a.region === slug);
  const fees = [...new Set(act.map((x) => x.fee).filter(Boolean))].sort((a, b) => a - b);
  const out = [];
  if (topRow) {
    const top = +topRow.gi;
    const cn = topRow.course === "ceo" ? topRow.variant || "최고경영자 코스" : topRow.course === "dcc" ? "데일카네기 코스" : COURSES[topRow.course].name;
    out.push(top >= 5
      ? `${r.name} ${cn}${eun(cn)} 이번이 ${top}기입니다. 한 지역에서 기수 번호가 이만큼 쌓였다는 것은 그동안 같은 과정이 반복해서 열렸다는 뜻입니다.`
      : `${r.name} ${cn}${eun(cn)} 아직 ${top}기입니다. 이제 자리를 잡아 가는 지역이라 한 기수 인원이 적고, 그만큼 서로 이야기할 시간이 깁니다.`);
  }
  if (courses.length) out.push(`${YEAR_LABEL} 일정에 올라온 ${r.name} 과정은 ${courses.map((k) => COURSES[k].name).join(", ")}입니다.`);
  if (!br.tbd) out.push(`${r.name} 기수는 ${br.label}${iga(br.label)} 운영합니다.`);
  if (sisters.length) out.push(`${br.label}${eun(br.label)} ${r.name} 외에 ${sisters.map((x) => REGIONS[x].name).join(", ")}도 함께 관할합니다. 이 지역에 기수가 열리지 않는 때에는 관할 안의 다른 지역 기수로 안내해 드립니다.`);
  else if (!br.tbd) out.push(`${br.label}${eun(br.label)} ${r.name} 지역을 단독으로 맡고 있어, 일정이 이 지역 사정에 맞춰 잡힙니다.`);
  if (alum.length) out.push(`수료 후에는 ${alum[0].name} 동문회에 들어갑니다. ${alum[0].acts.slice(0, 3).join(", ")} 같은 모임이 운영되고 있습니다.`);
  // 모집 중인 기수 가운데 수강료가 아직 없는 기수(서울 CEO 104기)가 섞여 있으면 이 문장을 쓰지 않는다 —
  //   '모집 중인 기수의 수강료는 770,000원'이라고 쓰면 청소년 과정 금액이 최고경영자 코스 금액처럼 읽힌다 (2026-11-17). 금액은 일정 목록의 줄마다 나온다
  if (fees.length && act.every((x) => x.fee != null)) out.push(fees.length === 1 ? `현재 모집 중인 기수의 수강료는 ${fee(fees[0])}입니다.` : `현재 모집 중인 기수의 수강료는 ${fee(fees[0])}부터 ${fee(fees[fees.length - 1])}까지입니다.`);
  return out;
}

// 주제 글의 지역 문장 — 담당 지사가 확인되지 않은 지역(BRANCH 의 tbd, 지금은 인천)은 그 지역 동문 모임이 있다고 전제하지 않는 글(…Tbd)을 쓴다 (2026-12-16)
const regionCopy = (t, key, slug) => R((BRANCH[REGIONS[slug].branch].tbd && t[key + "Tbd"]) || t[key], REGIONS[slug].name);
function topicCard(t, region = null) {
  const href = region ? comboFile(region, t) : topicFile(t);
  const name = region ? `${REGIONS[region].name} ${t.kw}` : t.kw;
  return `<a class="card card-topic reveal" href="${href}">
        <span class="card-word">${esc(t.word || t.kw)}</span>
        <h3>${esc(name)}</h3>
        <p>${esc(region ? regionCopy(t, "regionLead", region) : t.lead)}</p>
        <span class="card-foot">자세히 보기<b>${IC.arrow}</b></span>
      </a>`;
}
const relatedCards = (keys) => keys.map((k) => (k === "corporate" ? corpCard() : courseCard(k))).join("\n      ");
const faqItem = (q, a, n, open = false) => `<details class="qa"${open ? " open" : ""}><summary><span class="qa-no">Q${String(n).padStart(2, "0")}</span><span class="qa-q">${esc(q)}</span>${IC.plus}</summary><div class="qa-a"><p>${esc(a)}</p></div></details>`;
// 답의 {WEEKS} 는 일정에서 채운다 — 화면과 구조화 데이터가 같은 글을 쓰게 여기서 한 번에 바꾼다 (2026-12-16)
for (const g of C.FAQ) g.items = g.items.map(([q, a]) => [q, a.replace("{WEEKS}", WEEKS_LINE)]);
const FAQ_FLAT = C.FAQ.flatMap((g) => g.items);

// 상담 신청 — 입력 항목·동의 방식은 첫 사이트와 같게 맞춘다 (같은 접수 시트(GAS)로 들어가기 때문)
function consultHtml(preset = {}) {
  const K = C.CONSULT;
  // 청소년 과정·캠프 페이지에서 여는 상담 창인가 — 안내 줄과 칸 예시를 학부모에게 맞춘다(칸 이름·시트 열은 그대로). 2026-11-17 검토:
  //   성인 과정용 안내(개강 일주일 전 마감·서류 심사)가 청소년 페이지에도 나와 안내문(정원이 차면 마감)과 엇갈렸다
  const youthPreset = preset.course === COURSES.youth.name || preset.course === CAMP_OPTION;
  const sel = (v, p) => (p && v === p ? " selected" : "");
  const courseOpts = Object.values(COURSES).map((c) => `<option value="${esc(c.name)}"${sel(c.name, preset.course)}>${esc(c.name)} (${c.code})</option>`).join("")
    + `<option value="기업 맞춤 교육"${sel("기업 맞춤 교육", preset.course)}>기업 맞춤 교육 (사내·단체)</option>`
    + `<option value="${esc(CAMP_OPTION)}"${sel(CAMP_OPTION, preset.course)}>${esc(CAMP_OPTION)} (방학)</option><option value="${esc(NEXT_OPTION)}"${sel(NEXT_OPTION, preset.course)}>${esc(NEXT_OPTION)} (대기 문의)</option>`
    + `<option value="기타 문의">기타 문의</option>`;
  const regionOpts = Object.values(REGIONS).map((r) => `<option value="${esc(r.name)}"${sel(r.name, preset.region)}>${esc(r.name)}</option>`).join("") + `<option value="기타/미정">기타/미정</option>`;
  return `<dialog class="consult-dlg" id="consult" aria-labelledby="consultT">
  <button type="button" class="dlg-x" data-close aria-label="닫기">${IC.close}</button>
  <div class="consult-in">
    <div class="consult-copy">
      <p class="eyebrow">${K.eyebrow}</p>
      <h2 class="h-xl" id="consultT">${lines(K.title)}</h2>
      <p class="lead">${esc(K.sub)}</p>
      <ul class="ticks">${(youthPreset ? YOUTH_CAMP.consultPoints.map(([a, b]) => youthPick(a, b)) : PREP ? [...K.points, PREP_TXT("point")] : K.points).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    </div>
    <form class="form" id="consultForm" novalidate>
      <div class="form-grid">
        <label class="fd"><span>이름 <b>*</b></span><input type="text" name="이름" required placeholder="성함" autocomplete="name"></label>
        <label class="fd"><span>연락처 <b>*</b></span><span class="fd-tel"><select name="연락처앞" aria-label="휴대전화 앞자리"><option value="010" selected>010</option><option value="011">011</option><option value="016">016</option><option value="017">017</option><option value="018">018</option><option value="019">019</option></select><input type="tel" name="연락처" required placeholder="1234-5678" inputmode="numeric" aria-label="휴대전화 뒷자리" autocomplete="tel-national"></span></label>
        <label class="fd"><span>소속 <b>*</b></span><input type="text" name="소속" required placeholder="${youthPreset ? "예: 자녀 학교와 학년 (OO중 2학년)" : "예: OO전자 / 자영업"}" autocomplete="organization"></label>
        <label class="fd"><span>직급</span><input type="text" name="직급" placeholder="${youthPreset ? "예: 학부모" : "예: 대표 / 팀장"}" autocomplete="organization-title"></label>
        <label class="fd"><span>문의 과정 <b>*</b></span><select name="관심과정" required><option value="">선택해 주세요</option>${courseOpts}</select></label>
        <label class="fd"><span>문의 지역 <b>*</b></span><select name="지역" required><option value="">선택해 주세요</option>${regionOpts}</select></label>
        <label class="fd fd-wide"><span>문의 내용</span><textarea name="문의내용" rows="4" maxlength="1000" placeholder="문의하시게 된 계기, 지금 겪고 있는 상황, 궁금한 점을 편하게 적어 주세요"></textarea></label>
      </div>
      <div class="agree">
        <input type="checkbox" id="agree" name="동의" required checked>
        <label for="agree">개인정보 수집·이용에 동의합니다. <em>(필수)</em></label>
      </div>
      <details class="agree-more">
        <summary>수집 항목·이용 목적 보기</summary>
        <div>
          <b>수집 항목</b>: 이름, 연락처, 소속, 직급(적은 경우), 문의 과정, 문의 지역, 문의 내용(적은 경우). 신청 일시와 신청한 페이지 주소도 함께 저장됩니다.<br>
          <b>이용 목적</b>: 상담 연락과 과정 일정·수강료·접수 절차 안내<br>
          <b>보관</b>: 접수 내용은 운영자가 관리하는 구글 시트에 저장되고 담당자에게 메일로 전달됩니다. 서비스 서버가 국외에 있을 수 있습니다.<br>
          동의하지 않으실 수 있습니다. 동의하지 않으시면 온라인 상담 신청은 할 수 없고, 전화 상담은 그대로 이용하실 수 있습니다.
        </div>
      </details>
      <button type="submit" class="btn btn-ink form-submit">상담 신청하기${IC.arrow}</button>
      <p class="form-fine">남겨 주신 정보는 상담 목적으로만 사용합니다.</p>
      <div class="form-done" id="consultDone" hidden tabindex="-1">
        <strong>상담 신청이 접수되었습니다.</strong>
        <p>확인 후 순서대로 연락드리겠습니다. 감사합니다.</p>
      </div>
      <p class="form-fail" id="consultFail" hidden role="alert" data-msg="접수가 전달되지 않았습니다. 잠시 뒤 다시 시도하시거나 전화로 문의해 주시면 바로 도와드리겠습니다." data-tel="${PHONE.tel}" data-tel-label="전화 상담"></p>
    </form>
  </div>
</dialog>`;
}

// 모바일에서만 접는 목록(details.fold). 넓은 화면에서는 파싱 도중 바로 열어 예전 모습 그대로 둔다
const FOLD_OPEN = `<script>if(matchMedia("(min-width:900px)").matches)document.querySelectorAll("details.fold:not([open])").forEach(function(d){d.open=true})</script>`;

// 푸터 + 플로팅 [전화 상담][상담 신청]. 2026-11-30 뺐던 전화 버튼을 2026-12-03 사장님 지시("모든사이트 모바일에 전화버튼 다시")로 되살렸다.
//   PC 에서는 공용 t.js 가 tel: 클릭을 받아 번호 안내 창을 띄운다 — PC 에서 이 버튼을 숨기지 말 것
function footerHtml(file) {
  const regions = Object.entries(REGIONS).map(([slug, r]) => `<a href="${regionFile(slug)}">${esc(r.name)}</a>`).join("");
  const courses = COURSE_ORDER.map((k) => `<a href="${courseFile(k)}">${esc(COURSES[k].name)}</a>`).join("");
  const pages = [...NAV, ...NAV_MORE, ...(PREP ? [[esc(PREP_TXT("menu")), "next-cohort.html"]] : [])].map(([t, h]) => `<a href="${h}">${t}</a>`).join("");
  return `<footer class="ft">
  <div class="wrap">
    <div class="ft-top">
      <div class="ft-brand">
        <img src="assets/dc-logo-white.png" alt="Dale Carnegie" width="900" height="229" loading="lazy">
        <p>데일카네기 트레이닝 공개과정·기업교육 안내</p>
        <a class="btn btn-white" href="#consult">상담 신청${IC.arrow}</a>
      </div>
      <div class="ft-cols">
        <details class="ft-col fold"><summary>과정</summary><div>${courses}</div></details>
        <details class="ft-col fold"><summary>안내</summary><div>${pages}<a href="corporate.html#faq">기업교육 진행 방식</a></div></details>
      </div>
    </div>
    <details class="ft-regions fold">
      <summary>지역별 개강 일정</summary>
      <div>${regions}</div>
    </details>
    ${FOLD_OPEN}
    <p class="ft-fine"><span class="ft-fine-t">과정 일정과 수강료는 사정에 따라 바뀔 수 있습니다. 정확한 내용은 상담 신청으로 확인해 주세요.<br>광고전화는 정중히 사절합니다. <span class="ft-indep">데일카네기코리아 공식 홈페이지가 아닌 <span>파트너 운영 페이지입니다.</span></span></span><span>정보 업데이트 ${pageDate(file).replace(/-/g, ".")}</span></p>
  </div>
</footer>
<div class="float" id="float">
  <a class="float-tel" href="tel:${PHONE.tel}" aria-label="전화 상담 ${PHONE.display}">${IC.phone}<span>전화 상담</span></a>
  <a class="float-cta" href="#consult">상담 신청</a>
</div>`;
}

// ------------------------------------------------------------
// 공통 틀
// ------------------------------------------------------------
// 페이지마다 제목·설명 — RSS 가 쓴다
const PAGE_META = new Map();

function layout({ file, title, desc, body, hero, ld = [], trail = null, head = "" }) {
  title = fitTitle(title);
  desc = fitDesc(desc);
  PAGE_META.set(file, { title, desc });
  // 404는 /a/b/c 같은 하위 주소에서도 뜨기 때문에 상대 경로로는 CSS·JS·링크가 전부 깨진다.
  // 도메인이 정해져 있으면 루트 기준 경로를 쓴다
  const is404 = file === "404.html" && !!SITE.BASE_URL;
  const ROOT = is404 ? "/" : "";
  // 404는 /404.html 을 직접 열면 200으로 나간다 — 색인되지 않게 noindex 를 달고 canonical·RSS·og:url 은 넣지 않는다.
  // <base href> 를 쓰면 '#main' 같은 앵커가 홈(/#main)으로 풀려 건너뛰기 링크가 다른 문서로 간다.
  // 그래서 base 대신 아래 rootLinks() 로 href·src 를 루트 기준(/)으로 바꾼다(카네기 1과 같은 방식, 2026-11-10 점검)
  // 문의 남기기(ask.html)는 주소가 /ask 다 — canonical·og:url 은 그 주소로, RSS 링크 대신 noindex,follow (2026-12-03)
  const isAsk = file === ASK_FILE;
  const url = is404 ? "" : (SITE.BASE_URL ? (isAsk ? `${SITE.BASE_URL}/ask` : abs(file)) : "");
  const ldAll = [...ld];
  const bl = trail && crumbsLd(trail);
  if (bl) ldAll.push(bl);
  const tracker = SITE.TRACKER ? `<script defer src="${SITE.TRACKER.src}" data-site="${SITE.TRACKER.site}"></script>` : "";
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(withSuffix(title))}</title>
<meta name="description" content="${esc(desc)}">
${[["google", SITE.VERIFY_GOOGLE], ["naver", SITE.VERIFY_NAVER]].flatMap(([k, v]) => String(v || "").split(",").map((c) => c.trim()).filter(Boolean).map((c) => `<meta name="${k}-site-verification" content="${esc(c)}">
`)).join("")}${url ? `<link rel="canonical" href="${url}">
${isAsk ? `<meta name="robots" content="noindex,follow">` : `<link rel="alternate" type="application/rss+xml" title="${esc(SITE.NAME)}" href="${SITE.BASE_URL}/rss.xml">`}` : `<meta name="robots" content="noindex">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(withSuffix(title))}">
<meta property="og:description" content="${esc(desc)}">
${url ? `<meta property="og:url" content="${url}">` : ""}
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="${esc(SITE.NAME)}">
${SITE.BASE_URL ? `<meta property="og:image" content="${SITE.BASE_URL}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">` : `<meta property="og:image" content="assets/og.png">`}
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0c10">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap">
<link rel="stylesheet" href="${ROOT}style.css?v=${VER}">${head ? "\n" + head : ""}
<script>document.documentElement.className += ' js';</script>
${ldAll.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n")}
</head>
<body>
<a class="skip" href="#main">본문으로 건너뛰기</a>
${headerHtml(file)}
<main id="main">
${hero}
${body}
</main>
${footerHtml(file)}
<script type="application/json" id="schedData">${SCHED_JSON}</script>
<script>window.__FORM_ENDPOINT__ = ${JSON.stringify(FORM_ENDPOINT)};</script>
<script src="${ROOT}app.js?v=${VER}" defer></script>
${tracker}
</body>
</html>`;
  return is404 ? rootLinks(html) : html;
}
// 404 전용 — 상대 href·src 를 루트 기준으로. 외부 주소·'/'·'#'·tel: 등은 그대로 두고, index.html 은 '/' 로(워커 301 을 거치지 않게)
//   홈 링크는 모든 장에서 '/' 로 쓴다 — index.html 로 쓰면 워커가 한 번 더 넘긴다 (2026-12-22)
const rootLinks = (html) => html
  .replace(/(?<![\w-])(href|src)="(?!(?:https?:)?\/\/|\/|#|tel:|mailto:|data:|javascript:)([^"]*)"/g, '$1="/$2"')
  .replace(/href="\/index\.html(?=["#])/g, 'href="/');
const HOME = ["홈", "/"];
// 짧은 제목에만 사이트명을 덧붙인다. 긴 제목에 붙이면 뒷부분이 잘려 접미사만 보인다
const withSuffix = (t) => (t.length + SITE.SUFFIX.length <= SUFFIX_MAX ? t + SITE.SUFFIX : t);
const webPageLd = (name, desc, file) => ({ "@context": "https://schema.org", "@type": "WebPage", name, description: desc, ...(SITE.BASE_URL ? { url: abs(file) } : {}), inLanguage: "ko-KR", dateModified: pageDate(file) });

// ------------------------------------------------------------
// 홈
// ------------------------------------------------------------
function homeHero() {
  const fill = (s) => s
    .replace("{YEAR}", YEAR_LABEL)
    .replace("{KINDS}", KIND_LIST)
    .replace("{REGIONS}", `<span data-live="regions">${LIVE.regions}</span>`)
    .replace("{COUNT}", `<span data-live="count">${LIVE.count}</span>`)
    .replace("{NEXT}", LIVE.next ? `가장 빠른 개강은 <span data-live="next">${nextLabel(LIVE.next)}</span>입니다.` : "");
  const nxs = (v) => (typeof v === "string" ? nx(v) : Array.isArray(v) ? v.map(nx) : v);
  const PS = PREP_COPY.slide;
  const prepSlide = { badge: PS.badge, eyebrow: ACTIVE.length ? PS.eyebrow : PS.eyebrowAll, title: PS.title, sub: PS.sub, cta: PS.cta, cta2: ACTIVE.length ? PS.cta2 : PS.cta2All };
  const HERO_LIST = PREP ? [Object.fromEntries(Object.entries(prepSlide).map(([k, v]) => [k, nxs(v)])), ...C.HERO] : C.HERO;
  const slides = HERO_LIST.map((s, i) => {
    return `<div class="slide${i === 0 ? " is-on" : ""}" data-i="${i}"${i === 0 ? "" : ' aria-hidden="true"'}>
        <span class="hero-badge">${fill(esc(s.badge))}</span>
        <p class="hero-eyebrow">${fill(esc(s.eyebrow))}</p>
        <p class="hero-title"><span class="ln">${esc(s.title[0])}</span> <span class="ln hl">${esc(s.title[1])}</span></p>
        <p class="hero-sub">${fill(esc(s.sub))}</p>
        <div class="hero-actions">
          <a class="btn btn-white" href="${s.cta.href}">${s.cta.label}${IC.arrow}</a>
          <a class="btn btn-line" href="${s.cta2.href}">${s.cta2.label}</a>
        </div>
      </div>`;
  }).join("\n      ");
  const n = HERO_LIST.length;
  return `<section class="hero" id="top" data-slide="0">
  <div class="hero-bg" aria-hidden="true"><i class="glow g1"></i><i class="glow g2"></i><i class="grain"></i></div>
  <div class="wrap hero-in">
    <h1 class="sr">데일카네기 리더십 트레이닝 — 공개과정과 기업 맞춤 교육 안내</h1>
    <div class="hero-copy">
      ${slides}
    </div>
    <div class="mosaic" aria-hidden="true">
      <div class="tile t1 ph"><img src="assets/class-006.jpg" alt="데일카네기 교육 현장" width="1200" height="757"></div>
      <div class="tile t2"></div>
      <div class="tile t3"><span>Since<br><b>1912</b></span></div>
      <div class="tile t4"><span>Human<br>Relations</span></div>
      <div class="tile t5 ph"><img src="assets/dale-book.jpg" alt="데일 카네기의 책" width="1200" height="900"></div>
      <div class="tile t6 ph"><img src="assets/class-001.jpg" alt="데일카네기 수업 장면" width="1200" height="900"></div>
      <div class="tile t7"><span>Learning<br>by Doing</span></div>
      <div class="tile t8"></div>
    </div>
  </div>
  <div class="wrap hero-ctrl">
    <div class="hero-count"><b id="heroNow">01</b><i>/</i><span>0${n}</span></div>
    <div class="hero-bar"><i id="heroBar"></i></div>
    <div class="hero-btns">
      <button type="button" id="heroPrev" aria-label="이전 슬라이드">${IC.prev}</button>
      <button type="button" id="heroPause" aria-label="자동 넘김 멈춤" aria-pressed="false">${IC.pause}${IC.play}</button>
      <button type="button" id="heroNext" aria-label="다음 슬라이드">${IC.next}</button>
    </div>
  </div>
  <a class="hero-scroll" href="#intro"><span>Scroll</span><i></i></a>
</section>`;
}

function introHtml() {
  // 흐르는 띠의 문장 하나하나가 고민별 안내 페이지로 이어진다
  const row = (arr, rev) => {
    const items = arr.map((c) => `<li><a href="${concernFile(c)}">${esc(c.quote)}</a></li>`).join("");
    // 복제 트랙은 끊김 없이 흐르게 하려고 둔 것 — 보조기술에서 숨기고 키보드 포커스도 받지 않게 한다
    return `<div class="mq${rev ? " mq-rev" : ""}"><ul class="mq-track">${items}</ul><ul class="mq-track" aria-hidden="true" inert>${items}</ul></div>`;
  };
  return `<section class="intro" id="intro">
  <div class="wrap intro-in reveal">
    <p class="eyebrow">${C.INTRO.eyebrow}</p>
    <h2 class="h-xl">${lines(C.INTRO.title)}</h2>
    <p class="lead">${esc(C.INTRO.sub)}</p>
  </div>
  <nav class="mq-wrap reveal" aria-label="상담에서 자주 듣는 말">
    ${row(CONCERNS.filter((c) => c.row === 0), false)}
    ${row(CONCERNS.filter((c) => c.row === 1), true)}
  </nav>
  <p class="intro-more reveal"><a class="btn btn-soft" href="concerns.html">고민별 안내 전체 보기${IC.arrow}</a></p>
</section>`;
}

// 교육 대상 블록의 과정 칩 → 과정 페이지 링크
const CHIP_LINK = [["최고경영자", "ceo"], ["차세대", "ceo"], ["TLA", "tla"], ["DYLP", "dylp"], ["LAC", "lac"], ["LTM", "ltm"], ["DCC", "dcc"], ["HIP", "hip"], ["DCS", "dcs"], ["청소년", "youth"]];
const chipHtml = (t) => { const hit = CHIP_LINK.find(([k]) => t.includes(k)); return hit ? `<li><a href="${courseFile(hit[1])}">${esc(t)}</a></li>` : `<li>${esc(t)}</li>`; };

function solutionsHtml() {
  const blocks = C.SOLUTIONS.map((s, i) => {
    // 모집 중인 기수가 없는 대상은 칩을 넣지 않는다 — 숨겨 둔 '0개 기수 모집 중'을 검색 로봇이 읽지 않게(2026-12-22). 개강해서 0이 되면 app.js 가 접는다
    const liveChip = s.cta.filter
      ? !LIVE.byGroup[s.cta.filter] ? "" : `<div class="sol-live" data-live-group="${s.cta.filter}"><i></i><span><b data-live-n>${LIVE.byGroup[s.cta.filter]}</b>개 기수 모집 중</span></div>`
      : `<div class="sol-live"><i></i><span>150여 개 모듈 조합</span></div>`;
    const cta = s.cta.filter
      ? `<a class="btn btn-soft" href="#schedule" data-filter="${s.cta.filter}">${s.cta.label}${IC.arrow}</a>`
      : `<a class="btn btn-soft" href="corporate.html">${s.cta.label}${IC.arrow}</a>`;
    return `<article class="sol${i % 2 ? " sol-flip" : ""}" id="sol-${s.no}">
    <div class="wrap sol-in">
      <div class="sol-media reveal">
        <figure class="sol-fig">
          <img src="assets/${s.img}" alt="${esc(s.alt)}" loading="lazy" decoding="async">
          <figcaption>${esc(s.en)}</figcaption>
        </figure>
        ${liveChip}
      </div>
      <div class="sol-body reveal">
        <div class="sol-no"><strong>${s.no}</strong><span class="tag">${s.badge}</span></div>
        <h3 class="h-lg">${lines(s.title)}</h3>
        <p class="sol-desc">${esc(s.desc)}</p>
        <details class="sol-steps fold"><summary>진행 방식</summary>
        <ol class="steps" data-steps>
          ${s.steps.map(([t, d], k) => `<li><span class="step-n">${k + 1}</span><div><h4>${esc(t)}</h4><p>${esc(d)}</p></div></li>`).join("\n          ")}
        </ol>
        </details>${FOLD_OPEN}
        <ul class="chips">${s.chips.map(chipHtml).join("")}</ul>
        ${cta}
      </div>
    </div>
  </article>`;
  }).join("\n  ");
  return `<section class="sols" id="solutions" aria-label="교육 대상별 안내">
  ${blocks}
</section>`;
}

function statsHtml() {
  const S = C.STATS;
  return `<section class="stats" id="stats">
  <div class="stats-bg" aria-hidden="true"><i class="glow g1"></i><i class="glow g2"></i></div>
  <div class="wrap">
    <div class="stats-head reveal">
      <p class="eyebrow on-dark">${S.eyebrow}</p>
      <h2 class="h-xl on-dark">${lines(S.title)}</h2>
    </div>
    <dl class="stats-grid">
      ${S.items.map((it, i) => `<div class="stat reveal" style="--d:${i * 90}ms"><dt>${it.label}</dt><dd>${it.prefix ? `<small>${it.prefix}</small>` : ""}<b data-count="${it.n}">${it.n.toLocaleString("ko-KR")}</b><em>${it.suffix}</em></dd></div>`).join("\n      ")}
    </dl>
    <ul class="trust">
      ${S.trust.map(([t, d], i) => `<li class="reveal" style="--d:${i * 70}ms"><strong>${t}</strong><span>${d}</span></li>`).join("\n      ")}
    </ul>
    <p class="stats-more reveal"><a class="btn btn-line" href="about.html">데일 카네기 이야기${IC.arrow}</a></p>
  </div>
</section>`;
}

function homeScheduleHtml() {
  return `<section class="sch" id="schedule">
  <div class="wrap">
    ${secHead({ eyebrow: C.SCHEDULE_COPY.eyebrow, title: `${YEAR_LABEL} 개강 일정`, sub: C.SCHEDULE_COPY.sub })}
    ${cohortNote(SCHEDULE, { all: true })}
    ${schedListHtml(SCHEDULE, { tools: true })}
    <div class="regs-strip reveal">
      <h3>찾으시는 말로 보기</h3>
      <div class="chips-lg">${TOPICS.map((t) => `<a href="${topicFile(t)}">${esc(t.kw)}</a>`).join("")}</div>
    </div>
    <div class="regs-strip reveal">
      <h3>지역별로 보기</h3>
      <div class="chips-lg">${Object.entries(REGIONS).map(([slug, r]) => `<a href="${regionFile(slug)}" data-live-chip="${slug}">${esc(r.name)}<small${LIVE.byRegion[slug] ? "" : " hidden"}>${LIVE.byRegion[slug] || ""}</small></a>`).join("")}</div>
    </div>
  </div>
</section>`;
}

function voicesHtml() {
  const V = C.VOICES;
  const endorse = ENDORSEMENTS.map((e) => `<li class="vc"><blockquote><p>${esc(e.text)}</p><footer><strong>${esc(e.name)}</strong><span>${esc(e.title)}</span></footer></blockquote></li>`).join("\n        ");
  const reviews = REVIEWS.map((rv, i) => `<li><button type="button" class="rv" data-review="${i}">
          <span class="rv-no">${String(i + 1).padStart(2, "0")}</span>
          <strong>${esc(rv.title)}</strong>
          <span class="rv-ex">${esc(rv.excerpt)}</span>
          <span class="rv-by">${esc(rv.author)}<i>더 보기${IC.arrow}</i></span>
        </button></li>`).join("\n        ");
  const data = JSON.stringify(REVIEWS.map((r) => ({ t: r.title, a: r.author, p: r.paras }))).replace(/</g, "\\u003c");
  return `<section class="voices" id="voices">
  <div class="wrap">
    <div class="voices-head reveal">
      <div>
        <p class="eyebrow on-dark">${V.eyebrow}</p>
        <h2 class="h-xl on-dark">${lines(V.title)}</h2>
      </div>
      <p class="lead on-dark">${esc(V.sub)}</p>
    </div>
  </div>
  <div class="vc-wrap reveal">
    <ul class="vc-track" id="vcTrack" tabindex="0" aria-label="추천의 글" data-hs data-hs-host=".vc-nav">
        ${endorse}
    </ul>
    <div class="wrap vc-nav">
      <button type="button" data-scroll="#vcTrack" data-dir="-1" aria-label="이전 추천의 글">${IC.prev}</button>
      <button type="button" data-scroll="#vcTrack" data-dir="1" aria-label="다음 추천의 글">${IC.next}</button>
    </div>
  </div>
  <div class="wrap">
    <h3 class="rv-title reveal">수료생이 남긴 후기</h3>
    <ul class="rv-grid reveal" data-hs>
        ${reviews}
    </ul>
    <p class="voices-more reveal"><a class="btn btn-line" href="reviews.html">후기 전체 보기${IC.arrow}</a></p>
  </div>
  <dialog class="rv-dialog" id="rvDialog" aria-labelledby="rvT">
    <button type="button" class="dlg-x" data-close aria-label="닫기">${IC.close}</button>
    <p class="eyebrow">수강 후기</p>
    <h3 id="rvT"></h3>
    <p class="rv-dialog-by" id="rvA"></p>
    <div id="rvP"></div>
  </dialog>
  <script type="application/json" id="rvData">${data}</script>
</section>`;
}

function storyHtml() {
  const S = C.STORY;
  return `<section class="story" id="story">
  <div class="wrap story-in">
    <figure class="story-fig reveal">
      <img src="assets/dale-book.jpg" alt="자신의 책 『인간관계론』을 읽고 있는 데일 카네기" loading="lazy" decoding="async" width="1200" height="900">
      <span class="story-year">1936</span>
    </figure>
    <div class="story-body reveal">
      <p class="eyebrow">${S.eyebrow}</p>
      <h2 class="h-xl">${lines(S.title)}</h2>
      ${S.paras.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
      <ol class="tl">
        ${S.timeline.map(([y, t]) => `<li><b>${y}</b><span>${esc(t)}</span></li>`).join("\n        ")}
      </ol>
      <p class="story-more"><a class="btn btn-ink" href="about.html">데일 카네기 소개 더 보기${IC.arrow}</a></p>
    </div>
  </div>
</section>`;
}

function homeFaqHtml() {
  const tabs = C.FAQ.map((g, i) => `<button type="button" role="tab" id="faqTab${i}" aria-controls="faqPanel${i}" aria-selected="${i === 0}" class="pill${i === 0 ? " is-on" : ""}"${i === 0 ? "" : ' tabindex="-1"'}>${g.tab}</button>`).join("");
  let n = 0;
  // 홈에는 묶음마다 앞 2개만 — 같은 질문 답을 faq.html과 통째로 중복 출력하지 않는다
  const panels = C.FAQ.map((g, i) => `<div role="tabpanel" id="faqPanel${i}" aria-labelledby="faqTab${i}" class="faq-panel"${i === 0 ? "" : " hidden"}>
        ${g.items.slice(0, 2).map(([q, a], k) => { n += 1; return faqItem(q, a, n, i === 0 && k === 0); }).join("\n        ")}
        ${g.items.length > 2 ? `<p class="faq-rest"><a href="faq.html#faq-${i}">${esc(g.tab)} 질문 ${g.items.length}개 전체 보기 →</a></p>` : ""}
      </div>`).join("\n      ");
  return `<section class="faq" id="faq">
  <div class="wrap faq-in">
    <div class="faq-head reveal">
      <p class="eyebrow">${PAGES.faq.eyebrow}</p>
      <h2 class="h-xl">${lines(PAGES.faq.title)}</h2>
      <p class="lead">${esc(PAGES.faq.sub)}</p>
      <a class="btn btn-ink" href="#consult">상담 신청${IC.arrow}</a>
      <p class="faq-more"><a href="faq.html">질문 전체 보기 →</a></p>
    </div>
    <div class="faq-body reveal">
      <div class="pills" role="tablist" aria-label="질문 분류">${tabs}</div>
      ${panels}
    </div>
  </div>
</section>`;
}

function buildIndex() {
  const body = [introHtml(), solutionsHtml(), statsHtml(), homeScheduleHtml(), voicesHtml(), storyHtml(), homeFaqHtml(), consultHtml()].join("\n");
  return layout({
    file: "index.html", title: SITE.TITLE, desc: PREP ? `데일카네기 최고경영자 코스, DCC, 리더십·프레젠테이션 과정, ${NEXT_TERM} 다음 기수 대기 신청, ${YEAR_LABEL} ${ACTIVE.length ? "남은 기수" : "일정"}, 무료 상담` : SITE.DESC, hero: homeHero(), body,
    ld: [{ "@context": "https://schema.org", "@type": "WebSite", name: SITE.NAME, ...(SITE.BASE_URL ? { url: abs("index.html") } : {}), inLanguage: "ko-KR", dateModified: pageDate("index.html") }],
  });
}

// ------------------------------------------------------------
// 과정 안내 · 과정별 상세
// ------------------------------------------------------------
function buildCourses() {
  const P = PAGES.courses;
  const groups = COURSE_GROUPS.map((g, i) => `<section class="sec${i % 2 ? " sec-alt" : ""}" id="${g.key}">
  <div class="wrap">
    ${secHead({ eyebrow: g.en, title: g.title, sub: g.desc })}
    ${g.courses.length === 1 ? courseFeature(g.courses[0]) : `<div class="grid-3">
      ${g.courses.map((k) => courseCard(k)).join("\n      ")}
    </div>`}
  </div>
</section>`).join("\n");
  const body = `${groups}
<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "For Organizations", title: "기업 · 기관", sub: "사내 교육이 필요하다면 과정을 고르기 전에 상황부터 이야기해 주세요. 사전 진단에서 시작해 회사마다 다르게 설계합니다." })}
    <div class="grid-3">
      ${corpCard()}
    </div>
  </div>
</section>
${consultHtml()}`;
  const trail = [HOME, ["과정 안내", null]];
  return layout({
    file: "courses.html", title: "과정 안내 | 경영자·리더·직장인을 위한 데일카네기 과정",
    desc: "데일카네기 최고경영자 코스, 데일카네기 코스(DCC), 신임리더·팀장·임원 리더십 과정, 프레젠테이션·세일즈·청소년 과정을 교육 대상별로 안내합니다.",
    hero: heroSm({ trail, eyebrow: P.eyebrow, title: P.title, sub: P.sub, actions: [["상담 신청", "#consult", true], ["개강 일정 보기", "schedule.html"]] }),
    body, trail, ld: [webPageLd("과정 안내", "데일카네기 공개과정 안내", "courses.html")],
  });
}

function buildCourse(key) {
  const c = COURSES[key];
  const d = COURSE_DETAIL[key];
  const group = COURSE_GROUPS.find((g) => g.key === d.group);
  const rows = SCHEDULE.filter((r) => r.course === key);
  const active = rows.filter(isActive);
  const next = nextOf(active);
  const related = CONCERNS.filter((x) => x.courses.includes(key));
  const siblings = group.courses.filter((k) => k !== key);
  const trail = [HOME, ["과정 안내", "courses.html"], [c.name, null]];
  const meta = `<dl class="hero-meta">
      <div><dt>기간</dt><dd>${esc(c.duration)}</dd></div>
      <div><dt>대상</dt><dd>${esc(c.target)}</dd></div>
      <div><dt>모집</dt><dd data-live-course="${key}" data-live-none="개강 일정은 문의 시 안내"><span class="live-txt">${active.length ? `${active.length}개 기수 접수 중${next ? ` · 가장 빠른 개강 ${esc(next.open)}` : ""}` : "개강 일정은 문의 시 안내"}</span></dd></div>
    </dl>`;
  const body = `<section class="sec">
  <div class="wrap split">
    <div class="prose reveal">
      <p class="eyebrow">About</p>
      <h2 class="h-lg">${tl(d.aboutTitle)}</h2>
      ${d.intro.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </div>
    <figure class="split-fig reveal">
      <img src="assets/${d.img}" alt="${esc(c.name)} 교육 현장" loading="lazy" decoding="async">
      <figcaption>${esc(c.eng)}</figcaption>
    </figure>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Who", title: ["이런 상황이라면", "맞는 과정입니다."] })}
    <ul class="ticks-2 reveal">${d.situations.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Outcomes", title: ["과정을 마치면", "달라지는 것"] })}
    <ul class="o-grid reveal">
      ${d.outcomes.map(([t, p]) => `<li><strong>${esc(t)}</strong><p>${esc(p)}</p></li>`).join("\n      ")}
    </ul>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Curriculum", title: "교육 내용", sub: d.curriculumSub ? `${c.duration}. ${d.curriculumSub}` : c.duration })}
    <ol class="cur reveal">
      ${d.curriculum.map(([k, v, talk]) => `<li><b>${esc(k)}</b><span>${esc(v)}${talk ? ` <small>${esc(talk)}</small>` : ""}</span></li>`).join("\n      ")}
    </ol>
    ${noteOf(d) ? `<p class="note">${esc(noteOf(d))}</p>` : ""}
  </div>
</section>
${d.perks ? `
<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Benefits", title: ["수료 후에", "이어지는 것"] })}
    <ul class="o-grid o-grid-4 reveal">
      ${d.perks.map(([t, p], i) => `<li><span class="n">0${i + 1}</span><strong>${esc(t)}</strong><p>${esc(p)}</p></li>`).join("\n      ")}
    </ul>
  </div>
</section>` : ""}
${d.admission ? `
<section class="sec sec-alt">
  <div class="wrap narrow">
    ${secHead({ eyebrow: "Admission", title: "모집 요강", sub: "서울 본원 기준 공통 안내입니다. 지역별 세부 조건은 각 지역 페이지와 상담에서 안내드립니다." })}
    <dl class="dl reveal">
      ${d.admission.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("\n      ")}
    </dl>
  </div>
</section>` : ""}

${key === "youth" ? youthAdmissionSec() : ""}
<section class="sec" id="schedule">
  <div class="wrap">
    ${secHead({ eyebrow: "Schedule", title: `${c.name} 개강 일정`, sub: active.length ? (key === "youth" ? "방학 과정 일정입니다. 자리가 차면 접수를 마감합니다." : `${YEAR_LABEL} 일정입니다. 접수는 개강 일주일 전까지 받고, 정원이 차면 먼저 마감합니다.`) : "지금 모집 중인 기수가 없습니다. 상담 신청에 지역을 적어 주시면 다음 기수 일정이 정해지는 대로 먼저 안내해 드립니다." })}
    ${cohortNote(rows)}
    ${key === "youth" ? `<div class="callout callout-next reveal"><strong>캠프 안내</strong><p>${esc(YOUTH_CAMP.courseNote)} <a href="youth-leadership-camp.html">청소년 리더십 캠프 안내 →</a></p></div>` : ""}
    ${rows.length ? schedListHtml(rows) : ""}
    <p class="sec-link reveal"><a href="schedule.html#group=${d.group}">전체 개강 일정 보기 →</a></p>
  </div>
</section>
${related.length ? `
<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Concerns", title: ["이 과정을 찾는", "이유"], sub: "상담에서 자주 듣는 말 가운데 이 과정과 이어지는 것들입니다." })}
    <div class="grid-3">
      ${related.map(concernCard).join("\n      ")}
    </div>
  </div>
</section>` : ""}
${siblings.length ? `
<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: group.en, title: `${group.title}${eul(group.title)} 위한 다른 과정` })}
    <div class="grid-3">
      ${siblings.map((k) => courseCard(k)).join("\n      ")}
    </div>
  </div>
</section>` : ""}
${consultHtml({ course: c.name })}`;
  return layout({
    file: courseFile(key),
    // 청소년 과정은 접수 중인 기수가 있으면 방학 이름과 지역을 앞세운다(개강 뒤 재빌드에서 빠진다) (2026-12-09)
    title: key === "youth" && active.length ? `${c.name}(${c.code}) | ${youthSeason(active[0])} ${REGIONS[active[0].region].name} ${active[0].weeks}` : `${c.name}(${c.code}) | ${c.duration}`,
    // 청소년 과정 설명문은 따로 쓴다 — lead 로 시작하면 검색어(과정 이름)가 없고 '~합니다' 설명문이 된다(2026-11-17 검토).
    //   첫 사이트 youth.html 설명문과 낱말·순서가 겹치지 않게 썼다. 접수 중인 기수가 있으면 날짜·수강료, 없으면 상담 안내
    desc: key === "youth"
      ? (active.length
        ? `${c.name}(${c.code}), ${active.map((x) => `${youthSeason(x).split(" ")[1]} ${x.open}~${x.close} ${REGIONS[x.region].name}`).join("·")}, 초6부터 고1까지 이틀 16시간${active[0].fee != null ? `, 수강료 ${feeMan(active[0].fee)}` : ""}, 수료증 발급.`
        : `${c.name}(${c.code}), 초6부터 고1까지 방학 이틀 16시간, 자신감·관계·의사전달·리더십, 일정은 상담 안내.`)
      : `${d.lead} 대상은 ${c.target}, 기간은 ${c.duration}입니다.${active.length ? ` ${YEAR_LABEL} ${active.length}개 기수를 모집합니다.` : ""}`,
    hero: heroSm({ trail, badge: c.code, eyebrow: c.eng, title: c.name, sub: d.lead, extra: meta, actions: [["상담 신청", "#consult", true], ["개강 일정 보기", "#schedule"]] }),
    body, trail,
    ld: [{
      "@context": "https://schema.org", "@type": "Course", name: c.name, description: d.lead,
      provider: { "@type": "Organization", name: "데일카네기코리아" },
      ...(SITE.BASE_URL ? { url: abs(courseFile(key)) } : {}),
      // 이미 가진 일정·수강료를 넣어 검색 결과에 기수가 그대로 노출되게 한다
      ...(active.length ? {
        // 개강일을 못 읽는 행(일정 미정)은 startDate 가 빈 값이 되어 구조화 데이터가 무효가 된다
        hasCourseInstance: active.filter((r) => schedDate(r.open) != null).map((r) => ({
          "@type": "CourseInstance",
          name: `${r.name}${r.gi ? ` ${r.gi}기` : ""}`,
          courseMode: "onsite",
          location: { "@type": "Place", name: REGIONS[r.region].name, address: { "@type": "PostalAddress", addressLocality: REGIONS[r.region].name, addressCountry: "KR" } },
          startDate: isoDay(schedDate(r.open)),
          ...(isDayCourse(r) && closeDate(r) ? { endDate: isoDay(closeDate(r)) } : {}), // 수료일은 본사 확인분이 아니어서 내보내지 않는다 (data.js 주석 참고)
          courseSchedule: { "@type": "Schedule", repeatFrequency: isDayCourse(r) ? "P1D" : "P1W", ...(byDayLd(r.day).length ? { byDay: byDayLd(r.day) } : {}) },
          ...(r.fee && !r.feeEst ? { offers: { "@type": "Offer", price: r.fee, priceCurrency: "KRW", category: "수강료", availability: "https://schema.org/InStock", validFrom: TODAY } } : {}),
        })),
      } : {}),
      dateModified: pageDate(courseFile(key)),
    }],
  });
}

// ------------------------------------------------------------
// 개강 일정
// ------------------------------------------------------------
function buildSchedule() {
  const P = PAGES.schedule;
  const adm = COURSE_DETAIL.ceo.admission;
  const trail = [HOME, ["개강 일정", null]];
  const body = `<section class="sec sec-alt sec-tight" id="schedule">
  <div class="wrap">
    <h2 class="sr">전체 개강 일정</h2>
    ${cohortNote(SCHEDULE, { all: true })}
    ${schedListHtml(SCHEDULE, { tools: true })}
    ${/* 개강한 기수가 생겨 위에 안내(cohortNote)가 뜨면 이 줄은 빠진다 (2026-12-22) */ cohortNote(SCHEDULE, { all: true }) ? "" : `<p class="sch-next reveal">${esc(nx(NEXT_COHORT.scheduleLine).replace("{HALF}", YEAR_LABEL.split(" ").pop()))} <a href="next-cohort.html">사전 안내 신청 →</a></p>`}
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Regions", title: ["지역별로", "보기"], sub: "지역을 누르면 그 지역의 개강 일정과 담당 지사, 동문 활동을 볼 수 있습니다." })}
    <div class="grid-4">
      ${Object.keys(REGIONS).map(regionCard).join("\n      ")}
    </div>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap narrow">
    ${secHead({ eyebrow: "How to apply", title: "등록 절차와 환불", sub: "최고경영자 코스 서울 본원 기준입니다. 과정과 지역에 따라 조금씩 다를 수 있어 등록 전에 다시 안내해 드립니다." })}
    <dl class="dl reveal">
      ${adm.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("\n      ")}
    </dl>
  </div>
</section>
${consultHtml()}`;
  return layout({
    file: "schedule.html", title: PREP ? `${YEAR_LABEL} 개강 일정 | ${NEXT_TERM} 다음 기수 대기` : `${YEAR_LABEL} 개강 일정 | 전국 지역별 데일카네기 과정 모집`,
    desc: PREP
      ? `데일카네기 개강 일정, ${YEAR_LABEL} ${ACTIVE.length ? "남은 기수와 지난 기수" : "기수 기록"}, ${NEXT_TERM} 다음 기수 대기 신청, 지역·교육 대상별 보기.`
      : `데일카네기 ${KIND_CODES || "공개과정"}의 ${YEAR_LABEL} 전국 개강 일정. 지역과 교육 대상으로 골라 볼 수 있습니다.`,
    hero: heroSm({ trail, eyebrow: P.eyebrow, title: [`${YEAR_LABEL}`, "개강 일정"], sub: P.sub, extra: `<dl class="hero-meta"><div><dt>모집 중</dt><dd><span data-live="count">${LIVE.count}</span>개 기수</dd></div><div><dt>지역</dt><dd><span data-live="regions">${LIVE.regions}</span>개 지역</dd></div><div><dt>가장 빠른 개강</dt><dd><span data-live="next">${LIVE.next ? esc(nextLabel(LIVE.next)) : "문의"}</span></dd></div></dl>` }),
    body, trail, ld: [webPageLd(`${YEAR_LABEL} 개강 일정`, "데일카네기 전국 개강 일정", "schedule.html")],
  });
}

// ------------------------------------------------------------
// 지역별 안내 · 지역 페이지
// ------------------------------------------------------------
function buildRegions() {
  const P = PAGES.regions;
  const trail = [HOME, ["지역별 안내", null]];
  const groups = BRANCH_ORDER.map((b) => {
    const slugs = Object.keys(REGIONS).filter((s) => REGIONS[s].branch === b);
    if (!slugs.length) return "";
    return `<div class="reg-group reveal">
      <h3><span>${esc(BRANCH[b].label)}</span><small>${BRANCH[b].tbd ? "담당 지사는 상담 때 안내" : `${slugs.length}개 지역 관할`}</small></h3>
      <div class="grid-4">
        ${slugs.map(regionCard).join("\n        ")}
      </div>
    </div>`;
  }).join("\n    ");
  const body = `<section class="sec sec-alt sec-tight">
  <div class="wrap">
    <h2 class="sr">지사별 지역 목록</h2>
    ${groups}
  </div>
</section>
${consultHtml()}`;
  return layout({
    file: "regions.html", title: "지역별 안내 | 서울·경기·부산·대구·대전·광주·울산 데일카네기 과정",
    desc: `데일카네기 공개과정이 열리는 전국 ${Object.keys(REGIONS).length}개 지역. 지역별 개강 일정과 담당 지사, 수료 후 동문 활동을 안내합니다.`,
    hero: heroSm({ trail, eyebrow: P.eyebrow, title: P.title, sub: P.sub, extra: `<dl class="hero-meta"><div><dt>지역</dt><dd>${Object.keys(REGIONS).length}개</dd></div><div><dt>모집 중</dt><dd><span data-live="regions">${LIVE.regions}</span>개 지역 · <span data-live="count">${LIVE.count}</span>개 기수</dd></div></dl>` }),
    body, trail, ld: [webPageLd("지역별 안내", "데일카네기 지역별 과정 안내", "regions.html")],
  });
}

// 나중에 더한 지역은 순번을 맨 뒤로 둔다 — 목록 가운데에 끼우면 뒤 지역들의 문항이 한 칸씩 밀려, 고치지 않은 지역 글까지 바뀐다 (2026-12-16 인천)
const REGION_SEAT = [...Object.keys(REGIONS).filter((s) => s !== "incheon"), "incheon"];

function buildRegion(slug) {
  const r = REGIONS[slug];
  const br = BRANCH[r.branch];
  const rows = SCHEDULE.filter((x) => x.region === slug);
  const active = rows.filter(isActive);
  const next = nextOf(active);
  // 그 지역에서 실제로 열렸던 과정만 — 한 번도 연 적 없는 과정을 '많이 찾는 과정'으로 붙이지 않는다.
  // 기록이 아예 없는 지역은 전국 대표 과정인 CEO 하나만 두고 나머지는 상담으로 안내한다
  const courseKeys = COURSE_ORDER.filter((k) => rows.some((x) => x.course === k));
  // 동문회가 있다는 건 그 지역에서 수료생이 나왔다는 뜻이다 — 지금 일정표에 없다고 '열린 적 없다'고 쓰지 않는다
  const hasRows = courseKeys.length > 0;
  const hasHistory = hasRows || ALUMNI.some((a) => a.region === slug);
  // 동문회만 있고 일정표에 기록이 없는 지역은 카드가 0개로 비어 버린다 — 대표 과정을 세운다
  const courses = hasRows ? courseKeys : ["ceo"];
  const mine = ALUMNI.filter((a) => a.region === slug);
  const sameBranch = ALUMNI.filter((a) => a.branch === r.branch && a.region !== slug);
  const near = Object.keys(REGIONS).filter((s) => s !== slug && REGIONS[s].branch === r.branch);
  // 이 지역에 열린 기수가 없으면 같은 지사 관할에서 실제로 모집 중인 기수를 대신 보여 준다
  const nearRows = active.length ? [] : SCHEDULE.filter((x) => near.includes(x.region) && isActive(x)).sort(byOpen);
  const trail = [HOME, ["지역별 안내", "regions.html"], [r.name, null]];
  // 지역 순번에 따라 풀에서 3개씩 밀어 가며 고른다 — 이웃 지역끼리 같은 문항이 겹치지 않는다
  const rIdx = REGION_SEAT.indexOf(slug);
  const pool = REGION.faqPool.map((q) => FAQ_FLAT.find(([qq]) => qq === q)).filter(Boolean);
  const picks = [0, 1, 2].map((i) => pool[(rIdx + i) % pool.length]); // 1칸씩 밀어 이웃 지역끼리 겹치지 않게
  const sub = active.length
    ? ""
    : R(nearRows.length ? REGION.subNone : REGION.subNoneAlone, r.name); // 가까운 지역 기수가 없으면 있다고 말하지 않는다
  // 모집 중인 기수가 있으면 접속 시점에 다시 센다. 그사이 다 개강하면 아래 가까운 지역 목록이 없으므로 subNoneAlone 으로
  const subHtml = active.length ? liveSub({ tmpl: R(REGION.subOpen, r.name), none: R(REGION.subNoneAlone, r.name), region: slug, rows: active }) : "";
  const body = `<section class="sec sec-alt sec-tight" id="schedule">
  <div class="wrap">
    ${/* 개설 기록이 없으면 바로 아래 안내 문단이 같은 말을 하므로 sub를 비운다 */ ""}
    ${secHead({ eyebrow: "Schedule", title: R(REGION.scheduleTitle, r.name), sub: active.length ? C.SCHEDULE_COPY.sub : rows.length ? R(REGION.subPast, r.name) + (rows.some((x) => x.course === "youth") ? "" : ` 다음 기수는 ${NEXT_TERM}로 예정돼 있으며, 일정은 신청 인원에 따라 정해집니다.`) : "" })}
    ${!active.length && rows.length ? `<p class="sec-link reveal"><a href="next-cohort.html">${esc(NEXT_TERM)} 다음 기수 사전 안내 →</a></p>` : ""}
    ${active.length ? cohortNote(rows, { all: true }) : ""}
    ${rows.length ? schedListHtml(rows) : `<p class="sch-empty reveal">${esc(R(hasHistory ? REGION.waitingPast : REGION.waiting, r.name))} <a href="#consult">상담 신청하기</a></p>`}
    ${nearRows.length ? `<div class="near-sched reveal">
      <h3>${esc(br.label)} 관할에서 지금 모집 중인 기수</h3>
      <p>${esc(r.name)}에서 가까운 곳입니다. 등록하시면 그 지역 기수로 안내해 드립니다.</p>
      ${schedListHtml(nearRows)}
    </div>` : ""}
    <p class="sec-link reveal"><a href="schedule.html#region=${slug}">전체 개강 일정에서 보기 →</a></p>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <h2 class="sr">${esc(r.name)} 수업 장소와 담당 지사</h2>
  </div>
  <div class="wrap split">
    <div class="venue reveal">
      <h3>${REGION.venueTitle}</h3>
      <p>${esc(R(REGION.venueWhere, r.name))}</p>
      <small>${esc(REGION.venueNote)}</small>
    </div>
    ${branchBox(br)}
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({
      eyebrow: "Courses",
      // 모집 중인 기수가 하나라도 있으면 '이번에 열리는 과정', 모두 개강한 뒤에는 '열렸던 과정' (2026-12-22)
      title: (active.length ? REGION.coursesTitleOpen : hasRows ? REGION.coursesTitle : REGION.coursesTitleNone).map((t) => R(t, r.name)),
      sub: R(hasRows ? REGION.coursesSub : hasHistory ? REGION.coursesSubAlumni : REGION.coursesSubNone, r.name),
      // 빌드 뒤 모두 개강하면 app.js 가 제목 둘째 줄을 data-none 글자로 바꾼다
    }).replace('<h2 class="h-xl">', (m) => (active.length ? `<h2 class="h-xl" data-live-head="${slug}" data-none="${esc(REGION.coursesTitle[1])}">` : m))}
    <div class="grid-3">
      ${courses.map((k) => courseCard(k, slug)).join("\n      ")}
    </div>
  </div>
</section>
${mine.length || sameBranch.length ? `
<section class="sec">
  <div class="wrap">
    ${secHead({
      // 이 지역 동문회가 없으면 제목부터 '이 지역 활동'이라고 말하지 않는다
      eyebrow: "Alumni",
      title: (mine.length ? REGION.alumniTitle : REGION.alumniTitleBranch).map((t) => R(t, r.name).replace("{BR}", br.label)),
      sub: mine.length ? REGION.alumniSub : R(REGION.alumniSubBranch, r.name).replace("{BR}", br.label),
    })}
    ${mine.map((a) => `<div class="alumni reveal"><h3>${esc(a.name)} 동문회</h3><ul class="chips-lg">${a.acts.map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul></div>`).join("\n    ")}
    ${sameBranch.length ? `<div class="alumni${mine.length ? " alumni-sub" : ""} reveal"><h3>${mine.length ? `같은 지사(${esc(br.label)})가 함께 운영하는 동문회` : "같은 지사가 운영하는 동문회"}</h3>${sameBranch.map((a) => `<p><b>${esc(a.name)}</b> ${a.acts.map(esc).join(" · ")}</p>`).join("")}</div>` : ""}
  </div>
</section>` : ""}

<section class="sec sec-alt">
  <div class="wrap faq-in">
    <div class="faq-head reveal">
      <p class="eyebrow">FAQ</p>
      <h2 class="h-xl"><span class="ln">${esc(r.name)} 과정,</span> <span class="ln">이런 점이 궁금하셨죠</span></h2>
      <p class="lead">더 많은 질문과 답은 자주 묻는 질문 페이지에 있습니다.</p>
      <a class="btn btn-ink" href="faq.html">질문 전체 보기${IC.arrow}</a>
    </div>
    <div class="faq-body reveal">
      <div class="faq-panel">
        ${picks.map(([q, a], i) => faqItem(q, a, i + 1, i === 0)).join("\n        ")}
      </div>
    </div>
  </div>
</section>
${near.length ? `
<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Nearby", title: REGION.nearTitle, sub: `${br.label}${iga(br.label)} 함께 관할하는 지역입니다.` })}
    <div class="grid-4">
      ${near.map(regionCard).join("\n      ")}
    </div>
  </div>
</section>` : ""}
${consultHtml({ region: r.name })}`;
  return layout({
    file: regionFile(slug),
    title: `${r.name} 데일카네기 과정 | ${active.length ? `${termPrefix(active)}${active.length}개 기수 모집` : "개강 일정 안내"}`,
    // 지역마다 다르게 — 실제로 열린 과정, 실제 모집 현황, 그 지역 동문회 유무로 문장을 만든다
    desc: [
      active.length
        // '모집 중' 앞에는 지금 접수 중인 기수의 과정만 적는다 — 이미 개강한 과정까지 붙이면 그 과정도 모집 중으로 읽힌다
        ? `${r.name} 데일카네기 ${COURSE_ORDER.filter((k) => active.some((x) => x.course === k)).map((k) => COURSES[k].code).join("·")} ${termPrefix(active)}${active.length}개 기수 모집 중${next ? `, 가장 빠른 개강 ${next.open}` : ""}.`
        // 청소년 과정은 '다음 기수 NEXT_TERM 대기'에 넣지 않는다 — 다음 방학 일정은 받은 적이 없다 (2026-12-09 검토)
        : hasRows && courses.some((k) => k !== "youth")
          ? `${r.name}에서 열렸던 데일카네기 ${courses.filter((k) => k !== "youth").map((k) => COURSES[k].code).join("·")} 과정, ${NEXT_TERM} 다음 기수 대기 접수.`
          : `${r.name} 지역 데일카네기 과정 개설 문의와 가까운 지역 기수 안내.`,
      br.tbd ? "" : `담당 ${br.label}.`,
      mine.length ? `${r.name} 동문회 활동(${mine[0].acts.slice(0, 3).join("·")})까지 안내합니다.` : "수강료와 등록 절차를 안내합니다.",
    ].filter(Boolean).join(" "),
    hero: heroSm({ trail, eyebrow: `${REGION.eyebrow} · ${br.label}`, title: [`${r.name}에서 열리는`, "데일카네기 과정"], sub, subHtml, actions: [["상담 신청", "#consult", true], ["개강 일정 보기", "#schedule"]] }),
    body, trail,
    ld: [
      webPageLd(`${r.name} 데일카네기 과정`, `${r.name} 지역 개강 일정과 담당 지사 안내`, regionFile(slug)),
      // 담당 지사가 확인되지 않은 지역은 지사를 조직으로 선언하지 않는다
      ...(br.tbd ? [] : [{
        "@context": "https://schema.org", "@type": "EducationalOrganization",
        name: br.label.startsWith("데일카네기") ? br.label : `데일카네기 ${br.label}`, parentOrganization: { "@type": "Organization", name: "데일카네기코리아" },
        // 같은 지사가 여러 지역 페이지에서 저마다 다른 url 을 가진 별개 조직으로 선언되면 안 된다.
        // @id 를 지사마다 하나로 고정하고 담당 지역 전체를 areaServed 에 넣는다
        ...(SITE.BASE_URL ? { "@id": `${abs("regions.html")}#branch-${r.branch}`, url: abs("regions.html") } : {}),
        areaServed: Object.keys(REGIONS).filter((s) => REGIONS[s].branch === r.branch)
          .map((s) => ({ "@type": "Place", name: REGIONS[s].name })),
      }]),
      ...(active.length ? [{
        "@context": "https://schema.org", "@type": "ItemList", name: `${r.name} 모집 중인 기수`,
        itemListElement: active.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: `${x.name}${x.gi ? ` ${x.gi}기` : ""}`, ...(SITE.BASE_URL ? { url: abs(courseFile(x.course)) } : {}) })),
      }] : []),
    ],
  });
}

// ------------------------------------------------------------
// 고민별 안내
// ------------------------------------------------------------
function buildConcerns() {
  const P = PAGES.concerns;
  const trail = [HOME, ["고민별 안내", null]];
  const body = `<section class="sec sec-alt sec-tight">
  <div class="wrap">
    <h2 class="sr">상담에서 자주 듣는 말 12가지</h2>
    <div class="grid-3">
      ${CONCERNS.map(concernCard).join("\n      ")}
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap split">
    <div class="prose reveal">
      <p class="eyebrow">For Organizations</p>
      <h2 class="h-lg">회사 안에서 반복되는 문제라면</h2>
      <p>${esc(CORPORATE.sub)}</p>
      <p><a class="btn btn-ink" href="corporate.html">기업 맞춤 교육 안내${IC.arrow}</a></p>
    </div>
    <div class="prose reveal">
      <p class="eyebrow">For Individuals</p>
      <h2 class="h-lg">나 자신의 문제라면</h2>
      <p>${esc(PAGES.courses.sub)}</p>
      <p><a class="btn btn-soft" href="courses.html">과정 안내 보기${IC.arrow}</a></p>
    </div>
  </div>
</section>
${consultHtml()}`;
  return layout({
    file: "concerns.html", title: "고민별 안내 | 팀장 역할·발표 불안·피드백·조직 개편·세일즈",
    desc: "상담에서 자주 듣는 12가지 고민. 왜 생기는지, 데일카네기 과정에서 실제로 무엇을 하는지, 교육으로 풀리지 않는 부분은 무엇인지 다룹니다.",
    hero: heroSm({ trail, eyebrow: P.eyebrow, title: P.title, sub: P.sub }),
    body, trail, ld: [webPageLd("고민별 안내", "상담에서 자주 듣는 고민과 교육에서 하는 일", "concerns.html")],
  });
}

function buildConcern(c) {
  const trail = [HOME, ["고민별 안내", "concerns.html"], [c.quote, null]];
  const others = CONCERNS.filter((x) => x.slug !== c.slug);
  const preset = c.courses[0] === "corporate" ? { course: "기업 맞춤 교육" } : { course: COURSES[c.courses[0]].name };
  const body = `<section class="sec">
  <div class="wrap narrow prose reveal">
    <p class="eyebrow">Why</p>
    <h2 class="h-lg">왜 이런 일이 생기나</h2>
    ${c.why.map((p) => `<p>${esc(p)}</p>`).join("\n    ")}
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap split">
    <div class="reveal">
      <p class="eyebrow">What we do</p>
      <h2 class="h-lg"><span class="ln">교육에서</span> <span class="ln">실제로 하는 것</span></h2>
      <p class="lead" style="margin-top:16px">듣고 끝나는 강의가 아니라 자기 상황을 가지고 해 보는 방식입니다.</p>
    </div>
    <ol class="steps reveal" data-steps>
      ${c.practice.map(([t, d], k) => `<li><span class="step-n">${k + 1}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join("\n      ")}
    </ol>
  </div>
</section>

<section class="sec sec-tight">
  <div class="wrap narrow">
    <div class="callout reveal"><strong>교육으로 풀리지 않는 부분</strong><p>${esc(c.limit)}</p></div>
  </div>
</section>

<section class="sec" id="related">
  <div class="wrap">
    ${secHead({ eyebrow: "Courses", title: ["이 고민과 이어지는", "과정"], sub: "어느 과정이 맞는지 애매하면 상담에서 함께 정하면 됩니다." })}
    <div class="grid-3">
      ${relatedCards(c.courses)}
    </div>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "More", title: "다른 고민도 있다면" })}
    <div class="chips-lg reveal">${others.map((x) => `<a href="${concernFile(x)}">${esc(x.quote)}</a>`).join("")}</div>
  </div>
</section>
${consultHtml(preset)}`;
  return layout({
    file: concernFile(c),
    title: `“${c.quote}” | 원인과 교육에서 하는 일`,
    // 본문을 자르면 문장 한가운데서 끊긴다 — 완성된 문장만 이어 붙여 155자 안으로 맞춘다
    desc: (() => {
      const parts = [c.one, `데일카네기 ${c.courses.map((k) => (k === "corporate" ? "기업 맞춤 교육" : COURSES[k].code)).join("·")} 과정과 이어집니다.`];
      const why = c.why[0].split(". ")[0].replace(/[.·]$/, "");
      if ((parts.join(" ") + " " + why).length <= 155) parts.splice(1, 0, why + ".");
      return parts.join(" ");
    })(),
    hero: heroSm({ trail, badge: c.word, eyebrow: "상담에서 자주 듣는 말", title: `“${c.quote}”`, sub: c.one, actions: [["상담 신청", "#consult", true], ["관련 과정 보기", "#related"]] }),
    body, trail, ld: [webPageLd(c.quote, c.one, concernFile(c))],
  });
}

// ------------------------------------------------------------
// 기업 맞춤 교육
// ------------------------------------------------------------
function buildCorporate() {
  const K = CORPORATE;
  const trail = [HOME, ["기업교육", null]];
  const related = CONCERNS.filter((x) => x.courses.includes("corporate"));
  const faq = C.FAQ.find((g) => g.tab === K.faqTab);
  const body = `<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "When", title: K.momentsTitle, sub: K.momentsSub })}
    <ul class="o-grid o-grid-4 reveal">
      ${K.moments.map(([t, p], i) => `<li><span class="n">0${i + 1}</span><strong>${esc(t)}</strong><p>${esc(p)}</p></li>`).join("\n      ")}
    </ul>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "How", title: K.processTitle, sub: K.processSub })}
    <div class="split">
      <ol class="steps reveal" data-steps>
        ${K.process.map(([t, d], k) => `<li><span class="step-n">${k + 1}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join("\n        ")}
      </ol>
      <div class="reveal">
        <h3 class="h-lg" style="font-size:22px">${esc(K.areasTitle)}</h3>
        <ul class="o-grid o-grid-2" style="margin-top:20px">
          ${K.areas.map(([t, d]) => `<li><strong>${esc(t)}</strong><p>${esc(d)}</p></li>`).join("\n          ")}
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Concerns", title: ["교육 담당자들이", "상담에서 하는 말"], sub: "조직 안에서 반복되는 문제 가운데 기업교육으로 이어지는 것들입니다." })}
    <div class="grid-3">
      ${related.map(concernCard).join("\n      ")}
    </div>
  </div>
</section>

<section class="sec sec-alt" id="faq">
  <div class="wrap faq-in">
    <div class="faq-head reveal">
      <p class="eyebrow">FAQ</p>
      <h2 class="h-xl"><span class="ln">기업교육</span> <span class="ln">진행 방식</span></h2>
      <p class="lead">공개과정(최고경영자 코스, 데일카네기 코스 등)은 과정 안내에서, 지역별 일정은 개강 일정에서 보실 수 있습니다.</p>
      <a class="btn btn-ink" href="#consult">기업교육 상담 신청${IC.arrow}</a>
    </div>
    <div class="faq-body reveal">
      <div class="faq-panel">
        ${faq.items.map(([q, a], i) => faqItem(q, a, i + 1, i === 0)).join("\n        ")}
      </div>
    </div>
  </div>
</section>
${consultHtml({ course: "기업 맞춤 교육" })}`;
  return layout({
    file: "corporate.html", title: "기업 맞춤 교육 | 팀장 교육·성과관리·코칭·조직문화·세일즈 사내교육",
    desc: "조직 개편 직후, 리더 교체, 성과 정체, 승진자 육성. 기업이 교육을 찾는 때는 대개 정해져 있습니다. 데일카네기 기업교육은 담당자·리더·구성원을 먼저 듣고 150여 개 모듈에서 필요한 것만 꺼내 씁니다.",
    hero: heroSm({ trail, eyebrow: K.eyebrow, title: K.title, sub: K.sub, actions: [["기업교육 상담 신청", "#consult", true], ["고민별 안내 보기", "concerns.html"]] }),
    body, trail,
    // FAQPage 구조화 데이터는 faq.html 한 곳에서만 낸다 — 같은 Q&A를 두 URL에 중복 마크업하지 않는다
    ld: [webPageLd("기업 맞춤 교육", "사전 진단에서 시작하는 데일카네기 기업교육 안내", "corporate.html")],
  });
}

// ------------------------------------------------------------
// 수강 후기 · 데일 카네기 소개 · FAQ · 404
// ------------------------------------------------------------
function buildReviews() {
  const P = PAGES.reviews;
  const trail = [HOME, ["수강 후기", null]];
  const body = `<section class="sec sec-alt sec-tight">
  <div class="wrap">
    ${secHead({ eyebrow: "Endorsements", title: "추천의 글", sub: "세계적인 경영자와 국내 각계 리더들이 데일카네기 코스를 이렇게 이야기합니다." })}
    <div class="endorse reveal">
      ${ENDORSEMENTS.map((e) => `<blockquote><p>${esc(e.text)}</p><footer><strong>${esc(e.name)}</strong><span>${esc(e.title)}</span></footer></blockquote>`).join("\n      ")}
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap narrow">
    ${secHead({ eyebrow: "Reviews", title: ["수강생이", "남긴 후기"], sub: "과정을 마친 분들이 남긴 글을 간추린 내용입니다. 이름은 가려져 있습니다." })}
    <div class="reviews">
      ${REVIEWS.map((rv, i) => `<article class="review reveal" id="rv-${i + 1}">
        <span class="review-no">${String(i + 1).padStart(2, "0")}</span>
        <h3>${esc(rv.title)}</h3>
        <p class="review-by">${esc(rv.author)}</p>
        <p><strong>${esc(rv.excerpt)}</strong></p>
        <p>${esc(rv.paras[0])}</p>
        ${rv.paras.length > 1 ? `<details class="review-more fold"><summary>이어서 읽기</summary>${rv.paras.slice(1).map((p) => `<p>${esc(p)}</p>`).join("\n        ")}</details>` : ""}
      </article>`).join("\n      ")}
    </div>
    ${FOLD_OPEN}
  </div>
</section>
${consultHtml()}`;
  return layout({
    file: "reviews.html", title: "수강 후기 | 최고경영자 코스·데일카네기 코스 수료생 이야기",
    desc: "워렌 버핏, 리 아이아코카, 손병두 등 추천의 글 7편과 데일카네기 최고경영자 코스·DCC 수료생 후기 8편을 간추린 내용. 12주·8주 과정에서 무엇이 달라졌는지 읽어 보실 수 있습니다.",
    hero: heroSm({ trail, eyebrow: P.eyebrow, title: P.title, sub: P.sub }),
    body, trail, ld: [webPageLd("수강 후기", "데일카네기 과정 수료생 후기", "reviews.html")],
  });
}

function buildAbout() {
  const A = ABOUT;
  const trail = [HOME, ["데일 카네기", null]];
  const body = `<section class="sec">
  <div class="wrap story-in">
    <figure class="story-fig reveal">
      <img src="assets/dale-book.jpg" alt="자신의 책 『인간관계론』을 읽고 있는 데일 카네기" loading="lazy" decoding="async" width="1200" height="900">
      <span class="story-year">1936</span>
    </figure>
    <div class="story-body prose reveal">
      <p class="eyebrow">Story</p>
      <h2 class="h-xl">${lines(C.STORY.title)}</h2>
      ${A.story.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
      <ol class="tl">
        ${C.STORY.timeline.map(([y, t]) => `<li><b>${y}</b><span>${esc(t)}</span></li>`).join("\n        ")}
      </ol>
    </div>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Method", title: A.cycleTitle, sub: A.cycleSub })}
    <ul class="o-grid o-grid-4 reveal">
      ${A.cycle.map(([t, en, p], i) => `<li><span class="n">0${i + 1}</span><strong>${esc(t)} <em>${esc(en)}</em></strong><p>${esc(p)}</p></li>`).join("\n      ")}
    </ul>
    <div class="t-split prose reveal">
      <h3 class="h-lg">${esc(A.splitTitle)}</h3>
      <dl class="dl">
        ${A.split.map(([t, s, p]) => `<div><dt>${esc(t)}</dt><dd><b>${esc(s)}</b> ${esc(p)}</dd></div>`).join("\n        ")}
      </dl>
      <p>${esc(A.splitNote)}</p>
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap split">
    <div class="reveal">
      <p class="eyebrow">Leadership</p>
      <h2 class="h-xl">${lines(A.ladderTitle)}</h2>
      <p class="lead" style="margin-top:18px">데일카네기 과정이 사람을 이끄는 힘을 기르는 순서입니다. 지금 나의 리더십은 몇 번째 계단에 있는지 생각해 보십시오.</p>
    </div>
    <ol class="steps reveal" data-steps>
      ${A.ladder.map(([t, d], k) => `<li><span class="step-n">${k + 1}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join("\n      ")}
    </ol>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap narrow prose reveal">
    <p class="eyebrow">Korea</p>
    <h2 class="h-xl">${lines(A.koreaTitle)}</h2>
    ${A.korea.map((p) => `<p>${esc(p)}</p>`).join("\n    ")}
  </div>
</section>

<section class="sec">
  <div class="wrap narrow">
    <blockquote class="quote-big reveal"><p>${esc(A.quote.text)}</p><footer><b>${esc(A.quote.by)}</b>${esc(A.quote.title)}</footer></blockquote>
  </div>
</section>
${consultHtml()}`;
  return layout({
    file: "about.html", title: "데일 카네기 소개 | 인간관계론의 저자, 1912년부터 이어진 교육",
    desc: "1912년 뉴욕 YMCA의 강의실에서 시작한 데일 카네기의 이야기와 데일카네기 트레이닝의 교육 방법, 1992년부터 이어온 데일카네기코리아의 교육 실적.",
    hero: heroSm({ trail, eyebrow: A.eyebrow, title: A.title, sub: A.sub }),
    body, trail,
    ld: [{ "@context": "https://schema.org", "@type": "Person", name: "Dale Carnegie", alternateName: "데일 카네기", birthDate: "1888-11-24", deathDate: "1955-11-01", description: "『인간관계론』의 저자, 데일카네기 트레이닝 창시자" }],
  });
}

function buildFaq() {
  const P = PAGES.faq;
  const trail = [HOME, ["자주 묻는 질문", null]];
  let n = 0;
  const groups = C.FAQ.map((g, i) => `<section class="sec${i % 2 ? " sec-alt" : ""}${i === 0 ? " sec-tight" : ""}" id="faq-${i}">
  <div class="wrap faq-in">
    <div class="faq-head reveal">
      <p class="eyebrow">${String(i + 1).padStart(2, "0")}</p>
      <h2 class="h-xl">${esc(g.tab)}</h2>
    </div>
    <div class="faq-body reveal">
      <div class="faq-panel">
        ${g.items.map(([q, a], k) => { n += 1; return faqItem(q, a, n, i === 0 && k === 0); }).join("\n        ")}
      </div>
    </div>
  </div>
</section>`).join("\n");
  const body = `${groups}
${consultHtml()}`;
  return layout({
    file: "faq.html", title: "자주 묻는 질문 | 수업 방식·등록·환불·수료 후·기업교육",
    desc: "데일카네기 과정 상담에서 자주 받는 질문. 수업 진행 방식, 내성적인 사람도 가능한지, 등록과 환불, 수료 후 동문회, 기업교육 진행 방식.",
    hero: heroSm({ trail, eyebrow: P.eyebrow, title: P.title, sub: P.sub, extra: `<div class="chips-lg hero-chips">${C.FAQ.map((g, i) => `<a href="#faq-${i}">${esc(g.tab)}</a>`).join("")}</div>` }),
    body, trail,
    ld: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ_FLAT.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }],
  });
}

// ------------------------------------------------------------
// 검색 키워드 — 목록 · 허브 · 지역 조합
// ------------------------------------------------------------
function buildTopics() {
  const trail = [HOME, ["주제별 안내", null]];
  const body = `<section class="sec sec-alt sec-tight">
  <div class="wrap">
    <h2 class="sr">주제별 안내</h2>
    <div class="grid-3">
      ${TOPICS.map((t) => topicCard(t)).join("\n      ")}
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "By region", title: ["지역을 정해 놓고", "찾고 계시다면"], sub: "주제를 고른 뒤 지역을 누르면 그 지역의 개강 일정과 담당 지사까지 함께 나옵니다." })}
    ${COMBO_TOPICS.map((t) => `<details class="topic-regions fold">
      <summary><span>${esc(t.kw)}</span><small>${Object.keys(REGIONS).length}개 지역</small></summary>
      <div class="chips-lg">${Object.entries(REGIONS).map(([slug, r]) => `<a href="${comboFile(slug, t)}">${esc(r.name)} ${esc(t.kw)}</a>`).join("")}</div>
      <p class="sec-link"><a href="${topicFile(t)}">${esc(t.kw)} 전체 안내 →</a></p>
    </details>`).join("\n    ")}
    ${FOLD_OPEN}
  </div>
</section>
${consultHtml()}`;
  return layout({
    file: "topics.html", title: "주제별 안내",
    desc: `기업교육·CEO교육·리더십교육·팀장교육·세일즈교육 등 상황별 안내와 지역별 개강 일정.`,
    hero: heroSm({ trail, eyebrow: "Topics", title: ["어떤 교육이", "필요하신가요"], sub: `교육 이름으로 찾는 분도 있고, 지역을 먼저 정하는 분도 있습니다. ${TOPICS.length}가지 주제로도, 지역으로도 찾으실 수 있습니다.` }),
    body, trail, ld: [webPageLd("주제별 안내", "주제별 데일카네기 교육 안내", "topics.html")],
  });
}

// 키워드 허브 — 전국 기준
function buildTopic(t) {
  const trail = [HOME, ["주제별 안내", "topics.html"], [t.kw, null]];
  const related = CONCERNS.filter((c) => (t.concerns || []).includes(c.slug));
  const rows = SCHEDULE.filter((r) => t.courses.includes(r.course));
  const active = rows.filter(isActive);
  const preset = t.courses[0] === "corporate" ? { course: "기업 맞춤 교육" } : { course: COURSES[t.courses[0]].name };
  const body = `<section class="sec">
  <div class="wrap narrow prose reveal">
    <p class="eyebrow">Why you searched</p>
    <h2 class="h-lg">이 말로 찾으실 때는</h2>
    ${t.intent.map((p) => `<p>${esc(p)}</p>`).join("\n    ")}
  </div>
</section>

${t.body.map((sec, i) => `<section class="sec${i % 2 === 0 ? " sec-alt" : ""}">
  <div class="wrap narrow prose reveal">
    <h2 class="h-lg">${esc(sec.h)}</h2>
    ${sec.p.map((p) => `<p>${esc(p)}</p>`).join("\n    ")}
  </div>
</section>`).join("\n")}

<section class="sec sec-tight">
  <div class="wrap narrow">
    <div class="callout reveal"><strong>교육으로 풀리지 않는 부분</strong><p>${esc(t.limit)}</p></div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Courses", title: ["이 주제와", "이어지는 과정"] })}
    <div class="grid-3">
      ${relatedCards(t.courses)}
    </div>
  </div>
</section>
${rows.length ? `
<section class="sec sec-alt" id="schedule">
  <div class="wrap">
    ${secHead({ eyebrow: "Schedule", title: `${t.kw} 관련 개강 일정`, sub: active.length ? C.SCHEDULE_COPY.sub : "지금 모집 중인 기수가 없습니다. 상담 신청에 지역을 적어 주시면 다음 기수 일정이 정해지는 대로 먼저 안내해 드립니다." })}
    ${cohortNote(rows, { all: true })}
    ${schedListHtml(rows)}
    <p class="sec-link reveal"><a href="schedule.html">전체 개강 일정 보기 →</a></p>
  </div>
</section>` : ""}
${t.combo ? `
<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "By region", title: `지역별 ${t.kw} 안내`, sub: "지역을 고르시면 그 지역의 개강 일정과 담당 지사를 함께 보실 수 있습니다." })}
    <div class="chips-lg chips-more reveal">${Object.entries(REGIONS).map(([slug, r]) => `<a href="${comboFile(slug, t)}">${esc(r.name)} ${esc(t.kw)}</a>`).join("")}</div>
  </div>
</section>` : ""}
${related.length ? `
<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Concerns", title: ["상담에서", "자주 듣는 말"], sub: "이 주제로 찾아오신 분들이 실제로 하시는 이야기입니다." })}
    <div class="grid-3">
      ${related.map(concernCard).join("\n      ")}
    </div>
  </div>
</section>` : ""}

<section class="sec${related.length ? "" : " sec-alt"}" id="faq">
  <div class="wrap faq-in">
    <div class="faq-head reveal">
      <p class="eyebrow">FAQ</p>
      <h2 class="h-xl"><span class="ln">${esc(t.kw)}</span> <span class="ln">관련 질문</span></h2>
      <p class="lead">여기에 없는 내용은 상담 신청에 적어 주세요.</p>
      <a class="btn btn-ink" href="#consult">상담 신청${IC.arrow}</a>
      <p class="faq-more"><a href="faq.html">전체 질문 보기 →</a></p>
    </div>
    <div class="faq-body reveal">
      <div class="faq-panel">
        ${t.faq.map(([q, a], i) => faqItem(q, a, i + 1, i === 0)).join("\n        ")}
      </div>
    </div>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "More", title: "다른 주제도 보시려면" })}
    <div class="chips-lg chips-more reveal">${TOPICS.filter((x) => x.slug !== t.slug).map((x) => `<a href="${topicFile(x)}">${esc(x.kw)}</a>`).join("")}</div>
  </div>
</section>
${consultHtml(preset)}`;
  return layout({
    file: topicFile(t),
    title: `${t.kw} 안내`,
    desc: `${t.lead} ${t.intent[0].split(". ")[0]}. 데일카네기 ${t.courses.filter((k) => k !== "corporate").map((k) => COURSES[k].code).join("·")} 과정과 전국 개강 일정을 함께 안내합니다.`,
    hero: heroSm({ trail, badge: t.kw, eyebrow: "Topic", title: t.kw, sub: t.lead, actions: [["상담 신청", "#consult", true], ...(rows.length ? [["개강 일정 보기", "#schedule"]] : [])] }),
    body, trail,
    ld: [
      webPageLd(`${t.kw} 안내`, t.lead, topicFile(t)),
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: t.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  });
}

// 지역 × 키워드 조합
function buildCombo(slug, t) {
  const r = REGIONS[slug];
  const br = BRANCH[r.branch];
  const name = `${r.name} ${t.kw}`;
  const rows = SCHEDULE.filter((x) => x.region === slug && t.courses.includes(x.course));
  const active = rows.filter(isActive);
  const next = nextOf(active);
  const near = Object.keys(REGIONS).filter((x) => x !== slug && REGIONS[x].branch === r.branch);
  const nearRows = active.length ? [] : SCHEDULE.filter((x) => near.includes(x.region) && t.courses.includes(x.course) && isActive(x)).sort(byOpen);
  const mine = ALUMNI.filter((a) => a.region === slug);
  const allRows = SCHEDULE.filter((x) => x.region === slug); // 주제와 무관하게 그 지역 전체 이력
  // 그 칸의 머리 — 접수 중인 기수가 있을 때 '열렸던·진행된 기수'라 쓰면 틀린 말이 된다 (2026-12-09 검토)
  const histHead = allRows.some(isActive)
    ? { eyebrow: "This term", title: [`${r.name}`, `${YEAR_LABEL} 전체 일정`], sub: `${r.name}의 ${YEAR_LABEL} 기수 전체입니다.${allRows.some((x) => !isActive(x)) ? " 이미 개강한 기수도 함께 있습니다." : ""}` }
    : { eyebrow: "History", title: [`${r.name}에서`, "열렸던 기수"], sub: `${r.name}에서 진행된 기수입니다.` };
  const trail = [HOME, ["주제별 안내", "topics.html"], [t.kw, topicFile(t)], [r.name, null]];
  const preset = t.courses[0] === "corporate" ? { course: "기업 맞춤 교육", region: r.name } : { course: COURSES[t.courses[0]].name, region: r.name };
  const lead = regionCopy(t, "regionLead", slug);
  const facts = regionFacts(slug);
  const subNone = `${lead} 지금 이 주제로 열린 기수는 없지만 상담은 받고 있습니다.`;
  const sub = active.length ? "" : subNone;
  const subHtml = active.length
    ? liveSub({ tmpl: `${lead} 지금 {N}개 기수를 모집하고 있고, 가장 빠른 개강은 {NEXT}입니다.`, none: subNone, region: slug, courses: t.courses, rows: active })
    : "";
  const body = `<section class="sec">
  <div class="wrap narrow prose reveal">
    <p class="eyebrow">${esc(r.name)}</p>
    <h2 class="h-lg">${esc(name)}${eul(name)} 찾으셨다면</h2>
    <p>${esc(ceoWk(regionCopy(t, "regionNote", slug), slug))}</p>
    <p>${esc(ceoWk(t.intent[0], slug))}</p>
  </div>
</section>

<section class="sec sec-alt" id="schedule">
  <div class="wrap">
    ${secHead({ eyebrow: "Schedule", title: `${r.name} 개강 일정`, sub: active.length ? C.SCHEDULE_COPY.sub : rows.length && PREP ? `${r.name}에서 이 주제로 열렸던 기수는 이미 수업을 시작했습니다. 다음 기수는 ${NEXT_TERM}로 예정돼 있고, 날짜는 신청 인원을 보고 정합니다.` : "" })}
    ${rows.length ? schedListHtml(rows) : `<p class="sch-empty reveal">${esc(r.name)}에서 이 주제로 열린 기수는 아직 없습니다. <a href="#consult">상담 신청</a>에 지역을 적어 주시면 개설될 때 먼저 연락드립니다.${PREP ? " " + esc(PREP_TXT("empty")) : ""}</p>`}
    ${!active.length && rows.length && PREP ? `<p class="sec-link reveal"><a href="next-cohort.html">${esc(PREP_TXT("menu"))} 신청 →</a></p>` : active.length ? cohortNote(rows, { all: true }) : ""}
    ${nearRows.length ? `<div class="near-sched reveal">
      <h3>${esc(br.label)} 관할에서 지금 모집 중인 기수</h3>
      <p>${esc(r.name)}에서 가까운 곳입니다. 등록하시면 그 지역 기수로 안내해 드립니다.</p>
      ${schedListHtml(nearRows)}
    </div>` : ""}
    <p class="sec-link reveal"><a href="${regionFile(slug)}">${esc(r.name)} 전체 과정 안내 →</a> · <a href="${topicFile(t)}">${esc(t.kw)} 자세히 보기 →</a></p>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <h2 class="sr">${esc(r.name)} 수업 장소와 담당 지사</h2>
  </div>
  <div class="wrap split">
    <div class="venue reveal">
      <h3>${REGION.venueTitle}</h3>
      <p>${esc(R(REGION.venueWhere, r.name))}</p>
      <small>${esc(REGION.venueNote)}</small>
    </div>
    ${branchBox(br)}
  </div>
</section>
${facts.length ? `
<section class="sec sec-alt">
  <div class="wrap narrow prose reveal">
    <h2 class="h-lg">${esc(r.name)}${eun(r.name)} 이렇게 운영합니다</h2>
    ${facts.map((p) => `<p>${esc(p)}</p>`).join("\n    ")}
  </div>
</section>` : ""}
${allRows.length ? `
<section class="sec">
  <div class="wrap">
    ${secHead(histHead)}
    ${schedListHtml(allRows)}
  </div>
</section>` : ""}

<section class="sec${allRows.length ? " sec-alt" : ""}">
  <div class="wrap narrow prose reveal">
    <h2 class="h-lg">${esc(t.body[0].h)}</h2>
    ${t.body[0].p.map((p) => `<p>${esc(ceoWk(p, slug))}</p>`).join("\n    ")}
    ${t.limit ? `<div class="callout"><strong>교육으로 풀리지 않는 부분</strong><p>${esc(ceoWk(t.limit, slug))}</p></div>` : ""}
    <p class="sec-link"><a href="${topicFile(t)}">${esc(t.kw)} 전체 안내 보기 →</a></p>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Courses", title: [`${r.name}에서 들을 수 있는`, "관련 과정"] })}
    <div class="grid-3">
      ${t.courses.map((k) => (k === "corporate" ? corpCard() : courseCard(k, slug))).join("\n      ")}
    </div>
  </div>
</section>
${mine.length ? `
<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Alumni", title: REGION.alumniTitle.map((x) => R(x, r.name)), sub: REGION.alumniSub })}
    ${mine.map((a) => `<div class="alumni reveal"><h3>${esc(a.name)} 동문회</h3><ul class="chips-lg">${a.acts.map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul></div>`).join("\n    ")}
  </div>
</section>` : ""}

<section class="sec${mine.length ? "" : " sec-alt"}">
  <div class="wrap">
    ${secHead({ eyebrow: "More", title: `${r.name}의 다른 주제` })}
    <div class="chips-lg chips-more reveal">${COMBO_TOPICS.filter((x) => x.slug !== t.slug).map((x) => `<a href="${comboFile(slug, x)}">${esc(r.name)} ${esc(x.kw)}</a>`).join("")}</div>
    <h3 class="sec-title-sm" style="margin-top:34px;font-size:16px;font-weight:700">다른 지역의 ${esc(t.kw)}</h3>
    <div class="chips-lg reveal" style="margin-top:14px">${near.concat(Object.keys(REGIONS).filter((x) => x !== slug && !near.includes(x)).slice(0, 9)).map((x) => `<a href="${comboFile(x, t)}">${esc(REGIONS[x].name)}</a>`).join("")}</div>
  </div>
</section>
${consultHtml(preset)}`;
  return layout({
    file: comboFile(slug, t),
    title: `${name}${active.length ? ` | ${active.length}개 기수 모집` : ""}`,
    desc: `${lead} ${active.length ? `${termPrefix(active)}${active.length}개 기수 모집 중${next ? `, 가장 빠른 개강 ${next.open}` : ""}.` : rows.length && PREP ? `다음 기수 ${NEXT_TERM}, 대기 접수.` : "개설 문의와 가까운 지역 기수를 안내합니다."}${br.tbd ? "" : ` 담당 ${br.label}.`}`,
    hero: heroSm({ trail, badge: t.kw, eyebrow: `${br.label} · ${r.name}`, title: [`${r.name}에서 찾는`, t.kw], sub, subHtml, actions: [["상담 신청", "#consult", true], ["개강 일정 보기", "#schedule"]] }),
    body, trail,
    ld: [
      webPageLd(name, lead, comboFile(slug, t)),
      ...(active.length ? [{
        "@context": "https://schema.org", "@type": "ItemList", name: `${name} 모집 중인 기수`,
        itemListElement: active.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: `${x.name}${x.gi ? ` ${x.gi}기` : ""}`, ...(SITE.BASE_URL ? { url: abs(courseFile(x.course)) } : {}) })),
      }] : []),
    ],
  });
}

function build404() {
  const P = PAGES.notFound;
  const body = `<section class="sec">
  <div class="wrap">
    <h2 class="sr">주요 페이지</h2>
    <div class="grid-4">
      ${[...NAV, ...NAV_MORE].map(([t, h]) => `<a class="card reveal" href="${h}"><h3>${t}</h3><span class="card-foot">이동<b>${IC.arrow}</b></span></a>`).join("\n      ")}
    </div>
  </div>
</section>
${consultHtml()}`;
  return layout({
    file: "404.html", title: "페이지를 찾을 수 없습니다", desc: P.sub,
    hero: heroSm({ badge: "404", title: P.title, sub: P.sub, actions: [["홈으로", "/", true]] }),
    body,
  });
}

// 문의 남기기 /ask (2026-12-03 사장님) — 전화를 못 받았을 때 사장님이 문자로 보내는 주소.
//   상담 폼은 다른 장과 같은 consultHtml() 을 그대로 쓴다(칸 이름·필수·검사·전송·완료 화면·t.js 집계가 같다).
//   다른 장에서는 '상담 신청'을 눌러야 뜨는 팝업(dialog)이지만, 이 장에서는 처음부터 펼친 폼으로 둔다:
//   dialog → div(id="consult" 는 그대로 — 머리글 '상담 신청'을 누르면 app.js 가 첫 칸에 초점을 준다), 닫기 단추·안내 문구 칸은 뺀다.
//   과정·지역은 홈 폼처럼 아무것도 고르지 않은 상태. 전화 버튼 띠(.float)는 이 장 <style> 로만 숨긴다(공용 CSS·JS 는 그대로).
//   동의 안내의 '전화 상담은 그대로 이용' 문장은 이 장 결과에서만 뺀다. 전송 실패 안내(data-tel)는 공용 폼 그대로 둔다.
function buildAsk() {
  const swap = (s, re, to, what) => { if (!re.test(s)) throw new Error(`buildAsk: 상담 폼에서 ${what} 을(를) 찾지 못했습니다 — consultHtml() 이 바뀌었으면 여기도 맞출 것`); return s.replace(re, to); };
  let form = consultHtml();
  form = swap(form, /^<dialog class="consult-dlg" id="consult" aria-labelledby="consultT">/, `<div class="ask-form" id="consult">`, "팝업 여는 태그");
  form = swap(form, /<\/dialog>$/, "</div>", "팝업 닫는 태그");
  form = swap(form, /\s*<button type="button" class="dlg-x"[^]*?<\/button>/, "", "닫기 단추");
  form = swap(form, /\s*<div class="consult-copy">[^]*?<\/div>/, "", "안내 문구 칸");
  form = swap(form, /온라인 상담 신청은 할 수 없고, 전화 상담은 그대로 이용하실 수 있습니다\./, "온라인 상담 신청은 할 수 없습니다.", "동의 안내의 전화 문장");
  const head = `<style>
/* 문의 남기기 장에서만: 전화 버튼 띠 숨김, 상담 폼을 히어로 바로 아래에 펼친다 */
.float{display:none!important}
.ask-sec{padding:clamp(20px,3vw,40px) 0 clamp(56px,8vw,96px);background:var(--peach)}
.ask-form{max-width:760px}
.ask-form .consult-in{display:block}
</style>`;
  return layout({
    file: ASK_FILE, title: "문의 남기기", desc: "전화를 받지 못해 죄송합니다. 여기에 남겨 주시면 확인하는 대로 연락드리겠습니다.",
    hero: heroSm({ title: "전화를 받지 못해 죄송합니다", sub: "여기에 남겨 주시면 확인하는 대로 연락드리겠습니다." }),
    body: `<section class="ask-sec">
  <div class="wrap">
    ${form}
  </div>
</section>`,
    head,
  });
}

// ------------------------------------------------------------
// 출력
// ------------------------------------------------------------
// ------------------------------------------------------------
// 다음 기수 대기 안내 · 청소년 리더십 캠프 (2026-10-15 사장님)
//   ⚠ 개강일·수강료·캠프 일정은 모집 인원에 따라 바뀐다 — 본사 안내로 확정돼 data.js SCHEDULE 에 든 값(2026-11-17 청소년 과정)만 쓰고,
//     그 밖의 날짜·금액(다음 기수·단체 캠프·다른 지역)은 지어 쓰지 말고 상담에서 안내
// ------------------------------------------------------------
const nx = (s) => String(s).replace(/\{NEXT\}/g, NEXT_TERM).replace(/\{YEAR\}/g, YEAR_LABEL);
// 개강한 기수가 있으면 과정·일정·지역 페이지 일정 머리에 붙이는 안내
//   청소년 과정은 방학에 맞춰 열리고 다음 일정을 받은 적이 없다 — 개강한 뒤에도 '다음 기수 NEXT_TERM' 안내에 세지 않는다 (2026-11-17)
function cohortNote(rows, { all = false } = {}) {
  const past = rows.filter((r) => !isActive(r) && r.course !== "youth");
  if (!past.length) return "";
  const txt = nx(all ? NEXT_COHORT.noteAll : NEXT_COHORT.note).replace("{N}", past.length);
  return `<div class="callout callout-next reveal"><strong>${esc(NEXT_TERM)} 안내</strong><p>${esc(txt)} <a href="next-cohort.html">다음 기수 사전 안내 →</a></p></div>`;
}
const NEXT_OPTION = `${NEXT_TERM} 과정 사전 안내`;
const CAMP_OPTION = "청소년 리더십·소통 캠프";

// ------------------------------------------------------------
// 청소년 과정(카네기 청소년 리더십 과정) 모집 안내 — 2026-11-17 본사 안내문, 2026-12-09 새 모집 안내 기준. 사실은 data.js SCHEDULE 의 youth 줄에서 읽는다
//   ⚠ 이 사이트는 강의장 이름·주소를 쓰지 않는다 — 장소는 지역 이름과 담당 지사까지만(README)
//   ⚠ 수료일은 표기하지 않는 것이 규칙이지만 이틀 과정은 교육일 전체가 일정이라 "12.28~12.29"로 적는다(schedRow 와 같음)
// ------------------------------------------------------------
const youthOpenRows = () => ACTIVE.filter((x) => x.course === "youth");
const yDay = (x, last) => { const a = String(x.day || "").split("·"); return last ? a[a.length - 1] : a[0]; };
// "1월 18일(월)~19일(화)"
const youthDatesLong = (x) => {
  const [om, od] = x.open.split(".").map(Number), [cm, cd] = x.close.split(".").map(Number);
  return `${om}월 ${od}일(${yDay(x)})~${cm === om ? "" : cm + "월 "}${cd}일(${yDay(x, true)})`;
};
// 방학 이름 앞의 해는 개강하는 해 — 2027.01.18 과정은 "2027 겨울방학"(2026-12-09 본사 새 포스터 표기).
//   12-02 에는 학년도로 세어 앞 해를 썼는데, 모집 안내의 일정 칸이 이 해를 그대로 읽어 "2026년 1월 18일"로 올라가 있었다
const youthSeason = (x) => { const m = Number(x.open.split(".")[0]); return `${new Date(schedDate(x.open)).getUTCFullYear()} ${m === 12 || m <= 2 ? "겨울방학" : m === 7 || m === 8 ? "여름방학" : "방학"}`; };
const feeMan = (v) => (v % 10000 === 0 ? `${(v / 10000).toLocaleString("ko-KR")}만 원` : fee(v));
// content-extra.js YOUTH_CAMP 의 토큰을 접수 중인 첫 청소년 기수 값으로 바꾼다
const youthFill = (s, x) => String(s)
  .split("{SEASON}").join(youthSeason(x)).split("{REGION}").join(REGIONS[x.region].name).split("{DATES}").join(youthDatesLong(x))
  .split("{TIME}").join(x.time || "").split("{FEE}").join(x.fee != null ? feeMan(x.fee) : "상담에서 안내").split("{QUOTA}").join(String(x.quota || ""));
// [open, closed] 가운데 지금 맞는 문장 — 접수 중인 기수가 없으면 closed(없으면 open 그대로, 토큰이 없는 문장이어야 한다)
//   접수 중인 기수에 그 문장이 쓰는 값(시간·정원·수강료·식사)이 비어 있으면 closed 로 돌아간다 — '이틀 모두 이고', '정원이 명' 같은 깨진 문장을 막는다
const youthPick = (open, closed) => {
  const x = youthOpenRows()[0];
  if (!x) return closed || open;
  const need = [["{TIME}", x.time], ["{QUOTA}", x.quota], ["{FEE}", x.fee != null], ["점심", x.meal]];
  if (closed && need.some(([tok, v]) => String(open).includes(tok) && !v)) return closed;
  return youthFill(open, x);
};
// 모집 안내 표 [항목, 내용] — 접수 중인 청소년 기수마다 하나
function youthAdmission(x) {
  const br = BRANCH[REGIONS[x.region].branch];
  return [
    ["일정", `${youthSeason(x).split(" ")[0]}년 ${youthDatesLong(x)} · ${x.weeks}`],
    ...(x.time ? [["시간", `이틀 모두 ${x.time}${x.hours ? ` · ${x.hours % 2 === 0 && x.weeks === "2일" ? `하루 ${x.hours / 2}시간, ` : ""}총 ${x.hours}시간` : ""}`]] : []),
    ...(x.commute ? [["수업 방식", "통학형 (숙박 없이 이틀 모두 집에서 오갑니다)"]] : []),
    ["대상", `${COURSES.youth.target}${x.quota ? ` · 정원 ${x.quota}명(정원이 차면 마감)` : ""}`],
    // 장소 칸에 지사 이름을 같이 쓰면 강의장 이름처럼 읽힌다(검토 지적) — 지역만 적고 담당 지사는 따로
    ["장소", `${REGIONS[x.region].name} (자세한 장소는 접수하실 때 안내)`],
    ["담당", br.label],
    ["수강료", x.fee != null ? `${feeMan(x.fee)}${x.sibling ? ` (형제·자매 함께 신청 시 ${x.sibling}% 할인, 중복 할인 없음)` : ""}` : "상담에서 안내"],
    ...(x.meal ? [["식사", x.meal]] : []),
    ...(x.cert ? [["수료", `${x.cert} 발급`]] : []),
  ];
}
// 모집 안내 구역 — 과정 페이지(course-youth.html)와 캠프 페이지가 함께 쓴다. 접속 시점에 개강일이 지나면 app.js 가 표를 접고 안내 문장(data-past)을 끼워 넣는다([data-live-until])
//   숨긴 글로 미리 넣어 두지 않는다 — 글자만 읽는 검색 로봇이 접수 중인 기수를 마감으로 읽을 수 있다(2026-12-22)
function youthAdmissionSec({ alt = false } = {}) {
  const rows = youthOpenRows();
  const Y = YOUTH_CAMP;
  if (!rows.length) {
    return `<section class="sec${alt ? " sec-alt" : ""}" id="admission">
  <div class="wrap narrow">
    ${secHead({ eyebrow: "Admission", title: "방학 과정 모집 안내", sub: Y.admissionClosed })}
    <p class="sec-link reveal"><a href="#consult" data-preset-course="${esc(CAMP_OPTION)}">상담 신청 →</a></p>
  </div>
</section>`;
  }
  return `<section class="sec${alt ? " sec-alt" : ""}" id="admission">
  <div class="wrap narrow">
    ${secHead({ eyebrow: "Admission", title: `${youthSeason(rows[0])} 모집 안내`, sub: Y.admissionSub })}
    ${rows.map((x) => `<div data-live-until="${isoDay(schedDate(x.open))}" data-past="${esc(`${REGIONS[x.region].name} ${youthSeason(x).split(" ")[1]} 과정(${x.open}~${x.close})은 개강했습니다. ${Y.admissionClosed}`)}">
      <dl class="dl reveal lu-open">
        ${youthAdmission(x).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}
      </dl>
    </div>`).join("")}
    <p class="sec-link reveal"><a href="#consult" data-preset-course="${esc(CAMP_OPTION)}">접수·상담 신청 →</a></p>
  </div>
</section>`;
}

function buildNextCohort() {
  const N = NEXT_COHORT;
  const past = SCHEDULE.filter((r) => !isActive(r) && r.course !== "youth"); // 청소년 과정은 '다음 기수 NEXT_TERM' 안내에 넣지 않는다 (2026-12-09 검토)
  // 새 학기 일정이 막 들어와 개강한 기수가 하나도 없을 때(2026-12 — 2027 상반기)는 '올해 기수는 시작했습니다'가 틀린 말이 되고
  //   '개강한 기수' 칸이 비어 나온다 — 머리 문장을 바꾸고(titleNone·subNone) 그 칸은 내지 않는다 (2026-12-09)
  //   머리 문장은 개강한 기수가 접수 중인 기수보다 많아질 때(PREP)까지 '지금 모집 중'으로 둔다 — 스물일곱 중 두셋만 개강한 1월에 '올해 기수는 시작했습니다'가 되지 않게
  const none = !past.length;
  const heroTitle = (PREP ? N.title : N.titleNone).map(nx), heroSub = nx(PREP ? N.sub : N.subNone);
  const trail = [HOME, ["개강 일정", "schedule.html"], ["다음 기수 사전 안내", null]];
  const body = `<section class="sec">
  <div class="wrap narrow prose reveal">
    <p class="eyebrow">Why wait</p>
    <h2 class="h-lg">${tl(["개강이 지난 기수에", "들어가지 않는 이유"])}</h2>
    ${N.why.map((p) => `<p>${esc(p)}</p>`).join("\n    ")}
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "How it works", title: ["사전 안내는", "이렇게 진행됩니다"] })}
    <ul class="o-grid reveal">
      ${N.steps.map(([t, p], i) => `<li><span class="n">0${i + 1}</span><strong>${esc(t)}</strong><p>${esc(nx(p))}</p></li>`).join("\n      ")}
    </ul>
    <p class="sec-link reveal"><a href="#consult" data-preset-course="${esc(NEXT_OPTION)}">${esc(NEXT_TERM)} 사전 안내 신청 →</a></p>
  </div>
</section>
${ACTIVE.length ? `
<section class="sec" id="open">
  <div class="wrap">
    ${secHead({ eyebrow: "Still open", title: `${none ? "지금" : "아직"} 접수 중인 기수`, sub: "기다리지 않고 바로 시작하실 수 있는 기수입니다. 신청 상황에 따라 일찍 마감되거나 일정이 바뀔 수 있습니다." })}
    ${schedListHtml(ACTIVE)}
  </div>
</section>` : ""}

${none ? "" : `<section class="sec${ACTIVE.length ? " sec-alt" : ""}">
  <div class="wrap">
    ${secHead({ eyebrow: "Started", title: `${YEAR_LABEL} 개강한 기수`, sub: `이미 수업을 시작했거나 마친 기수입니다. 같은 지역의 다음 기수는 ${NEXT_TERM}에 열릴 예정입니다.` })}
    ${schedListHtml(past)}
  </div>
</section>`}

<section class="sec sec-alt" id="faq">
  <div class="wrap narrow">
    ${secHead({ eyebrow: "FAQ", title: "기다리시는 분들이 묻는 것" })}
    <div class="faq-panel reveal">
      ${N.faq.map(([q, a], i) => faqItem(q, nx(a), i + 1, i === 0)).join("\n      ")}
    </div>
  </div>
</section>
${consultHtml({ course: NEXT_OPTION })}`;
  return layout({
    file: "next-cohort.html",
    title: `${NEXT_TERM} 다음 기수 사전 안내 | 최고경영자 코스`,
    desc: `데일카네기 최고경영자 코스 다음 기수 ${NEXT_TERM} 예정, ${none ? "" : "개강 지난 지역 "}대기 신청, 지역별 일정 상담 안내${ACTIVE.length ? `, ${YEAR_LABEL} 접수 중인 기수` : ""}.`,
    hero: heroSm({ trail, badge: NEXT_TERM, eyebrow: N.eyebrow, title: heroTitle, sub: heroSub, actions: [["사전 안내 신청", "#consult", true], ["접수 중인 기수", ACTIVE.length ? "#open" : "schedule.html"]] }),
    body, trail,
    ld: [webPageLd(`${NEXT_TERM} 다음 기수 사전 안내`, heroSub, "next-cohort.html"),
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: N.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: nx(a) } })) }],
  });
}

function buildYouthCamp() {
  const Y = YOUTH_CAMP;
  const c = COURSES.youth;
  const trail = [HOME, ["과정 안내", "courses.html"], [c.name, courseFile("youth")], ["리더십 캠프", null]];
  // 2026-11-17 본사 안내문·2026-12-09 새 모집 안내(2027 겨울방학 서울 01.18~01.19, 초6~고1, 통학형 2일 총 16시간, 77만 원) — 접수 중인 청소년 기수가 있으면 날짜·수강료를 쓰고,
  //   개강 뒤 빌드에서는 YOUTH_CAMP 의 closed 문장으로 돌아간다. 토큰은 youthPick() 이 채운다
  const youthOpen = youthOpenRows();
  // 이름이 '캠프'라 숙박을 묻는다 — 통학형으로 확정된 기수가 접수 중일 때만 답을 붙인다(세 번째 질문 '언제, 어디서' 바로 뒤)
  const stay = youthOpen.find((x) => x.commute && x.time);
  const faq = Y.faq.flatMap(([q, a, closed], i) => [[q, youthPick(a, closed)], ...(i === 2 && stay ? [[Y.faqStay[0], youthFill(Y.faqStay[1], stay)]] : [])]);
  // 겨울방학 과정이 접수 중이면 새 학년 앞이라는 말을 소개에 붙인다
  const winter = youthOpen.some((x) => /겨울/.test(youthSeason(x)));
  const body = `<section class="sec">
  <div class="wrap split">
    <div class="prose reveal">
      <p class="eyebrow">About the camp</p>
      <h2 class="h-lg">${tl(["설명보다", "해 보는 시간이 긴 캠프"])}</h2>
      ${[...Y.intro, ...(winter ? [Y.introWinter] : [])].map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </div>
    <figure class="split-fig reveal">
      <img src="assets/class-009.jpg" alt="발표 실습 장면" loading="lazy" decoding="async">
      <figcaption>${esc(c.eng)}</figcaption>
    </figure>
  </div>
</section>

${youthAdmissionSec({ alt: true })}

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "At school", title: ["성적표에 찍히지 않는", "학교의 네 장면"], sub: Y.scenesNote })}
    <ul class="o-grid o-grid-4 reveal">
      ${Y.scenes.map(([t, p], i) => `<li><span class="n">0${i + 1}</span><strong>${esc(t)}</strong><p>${esc(p)}</p></li>`).join("")}
    </ul>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Signs", title: ["이런 모습이 보이면", "캠프가 도움이 됩니다"] })}
    <ul class="ticks-2 reveal">${Y.signs.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "Four pillars", title: ["캠프에서", "다루는 네 가지"] })}
    <ul class="o-grid o-grid-4 reveal">
      ${Y.pillars.map(([t, en, p], i) => `<li><span class="n">0${i + 1}</span><strong>${esc(t)} <em>${esc(en)}</em></strong><p>${esc(p)}</p></li>`).join("\n      ")}
    </ul>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Two days", title: "이틀의 흐름", sub: c.duration })}
    <ol class="cur reveal">
      ${Y.days.map(([k, v]) => `<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join("\n      ")}
    </ol>
    <p class="note">여덟 모듈에서 무엇을 하는지는 <a href="${courseFile("youth")}">${esc(c.name)}</a> 페이지에 있습니다.</p>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    ${secHead({ eyebrow: "By grade", title: ["학년에 따라", "힘을 주는 곳이 다릅니다"] })}
    <ul class="o-grid reveal">
      ${Y.grades.map(([t, p]) => `<li><strong>${esc(t)}</strong><p>${esc(p)}</p></li>`).join("\n      ")}
    </ul>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    ${secHead({ eyebrow: "Formats", title: "운영 방식", sub: "단체 캠프와 다른 지역 과정은 신청 인원을 보고 날짜와 장소를 정해 상담에서 안내해 드립니다." })}
    <ul class="o-grid reveal">
      ${Y.formats.map(([t, p, closed]) => `<li><strong>${esc(t)}</strong><p>${esc(youthPick(p, closed))}</p></li>`).join("\n      ")}
    </ul>
    <p class="sec-link reveal"><a href="#consult" data-preset-course="${esc(CAMP_OPTION)}">캠프 상담 신청 →</a></p>
  </div>
</section>

<section class="sec" id="faq">
  <div class="wrap narrow">
    ${secHead({ eyebrow: "FAQ", title: "부모님이 자주 묻는 것" })}
    <div class="faq-panel reveal">
      ${faq.map(([q, a], i) => faqItem(q, a, i + 1, i === 0)).join("\n      ")}
    </div>
  </div>
</section>
${consultHtml({ course: CAMP_OPTION })}`;
  return layout({
    file: "youth-leadership-camp.html",
    // 접수 중인 기수가 있으면 그 방학 이름을 쓴다(개강 뒤 재빌드에서 빠진다)
    title: `청소년 리더십 캠프 | ${youthOpen.length ? youthSeason(youthOpen[0]) : "방학"} 2일 소통·발표 과정`,
    // 접수 중인 기수가 있으면 날짜·수강료를 적는다 — 개강 뒤 재빌드에서 빠진다 (설명문은 80자 안팎, 명사로 끊어서)
    desc: youthOpen.length
      ? `청소년 리더십 캠프, 초6~고1 대상, ${youthOpen.map((x) => `${youthSeason(x).split(" ")[1]} ${x.open}~${x.close} ${REGIONS[x.region].name}`).join("·")} 2일 16시간${youthOpen[0].fee != null ? `, 수강료 ${feeMan(youthOpen[0].fee)}` : ""}, 학교·단체 캠프 상담.`
      : "청소년 리더십 캠프, 초6~고1 대상, 방학 2일 소통·발표·관계·리더십 연습, 학교·단체 캠프 가능, 일정·참가비 상담 안내.",
    hero: heroSm({ trail, badge: "YOUTH", eyebrow: Y.eyebrow, title: Y.title, sub: Y.sub, extra: `<dl class="hero-meta"><div><dt>기간</dt><dd>${esc(c.duration)}</dd></div><div><dt>대상</dt><dd>${esc(c.target)}</dd></div><div><dt>일정</dt><dd>${youthOpen.length ? youthOpen.map((x) => esc(`${REGIONS[x.region].name} ${x.open}~${x.close} (${x.weeks}${x.variant ? ", " + x.variant.replace(/ 대상$/, "") : ""})`)).join("<br>") : "상담 시 안내"}</dd></div></dl>`, actions: [["캠프 상담 신청", "#consult", true], ["청소년 코스 보기", courseFile("youth")]] }),
    body, trail,
    ld: [{ "@context": "https://schema.org", "@type": "Course", name: "청소년 리더십 캠프", description: Y.sub, provider: { "@type": "Organization", name: "데일카네기코리아" }, ...(SITE.BASE_URL ? { url: abs("youth-leadership-camp.html") } : {}), dateModified: pageDate("youth-leadership-camp.html") },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }],
  });
}

const PAGE_LIST = [
  ["index.html", buildIndex],
  ["courses.html", buildCourses],
  ...COURSE_ORDER.map((k) => [courseFile(k), () => buildCourse(k)]),
  ["schedule.html", buildSchedule],
  ["regions.html", buildRegions],
  ...Object.keys(REGIONS).map((s) => [regionFile(s), () => buildRegion(s)]),
  ["concerns.html", buildConcerns],
  ...CONCERNS.map((c) => [concernFile(c), () => buildConcern(c)]),
  ["topics.html", buildTopics],
  ...TOPICS.map((t) => [topicFile(t), () => buildTopic(t)]),
  ...COMBO_TOPICS.flatMap((t) => Object.keys(REGIONS).map((slug) => [comboFile(slug, t), () => buildCombo(slug, t)])),
  ["corporate.html", buildCorporate],
  ["reviews.html", buildReviews],
  ["about.html", buildAbout],
  ["faq.html", buildFaq],
  ["next-cohort.html", buildNextCohort],
  ["youth-leadership-camp.html", buildYouthCamp],
  ["404.html", build404],
  [ASK_FILE, buildAsk], // 문의 남기기 /ask — 사이트맵·RSS 에서 뺀다(아래)
];

fs.mkdirSync(path.join(OUT, "assets"), { recursive: true });
// 지난 빌드의 잔재(이름이 바뀐 페이지)가 남지 않도록 html만 먼저 지운다
const WILL_WRITE = new Set(PAGE_LIST.map(([n]) => n));
// 생성기가 만드는 이름 형태 — 이 형태인데 이번 목록에 없으면 이름이 바뀐 옛 페이지이므로 지운다
const GENERATED = new RegExp("^(index|courses|schedule|regions|concerns|topics|corporate|reviews|about|faq|404|ask|next-cohort|youth-leadership-camp|course-[a-z]+|region-[a-z-]+|concern-[a-z-]+|topic-[a-z-]+|[a-z-]+-(" + COMBO_TOPICS.map((t) => t.slug).join("|") + "))\.html$");
const existing = fs.readdirSync(OUT).filter((f) => f.endsWith(".html"));
const stale = existing.filter((f) => !WILL_WRITE.has(f) && GENERATED.test(f));
const strays = existing.filter((f) => !WILL_WRITE.has(f) && !GENERATED.test(f));
for (const f of existing) if (WILL_WRITE.has(f) || stale.includes(f)) fs.unlinkSync(path.join(OUT, f));
for (const [name, fn] of PAGE_LIST) fs.writeFileSync(path.join(OUT, name), fn());
// style.css = 공통(홈) + 하위 페이지. 순서가 중요하다 (뒤쪽이 덮어쓴다)
fs.writeFileSync(path.join(OUT, "style.css"), ["style.css", "pages.css"].map((f) => fs.readFileSync(path.join(SRC, f), "utf8")).join("\n"));
// 파비콘 파일 — 네이버·구글은 data: 주소로 넣은 아이콘을 수집하지 못해 검색·광고에 지구본으로 나온다(2026-10-01). 실제 파일을 루트에 둔다
for (const f of fs.readdirSync(path.join(__dirname, "favicon"))) fs.copyFileSync(path.join(__dirname, "favicon", f), path.join(OUT, f));
fs.copyFileSync(path.join(SRC, "app.js"), path.join(OUT, "app.js"));
for (const f of ASSETS) {
  const own = path.join(ASSET_OWN, f);
  fs.copyFileSync(fs.existsSync(own) ? own : path.join(ASSET_FROM, f), path.join(OUT, "assets", f));
}
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
if (SITE.BASE_URL) {
  // 404·문의 남기기(ask.html, noindex)는 사이트맵에 넣지 않는다
  const urls = PAGE_LIST.map(([f]) => f).filter((f) => f !== "404.html" && f !== ASK_FILE).map((f) => `  <url><loc>${abs(f)}</loc><lastmod>${pageDate(f)}</lastmod></url>`).join("\n");
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE.BASE_URL}/sitemap.xml\n`);
  // 도메인은 Cloudflare Worker 커스텀 도메인으로 붙였다(wrangler.toml).
  // GitHub Pages로 되돌릴 일이 생기면 여기서 CNAME 파일을 다시 만들어야 한다 — 없으면 도메인 설정이 풀린다.
  // IndexNow 공용 키 확인 파일. 제출은 전문과외 워커의 중앙 크론이 매일 돌린다 —
  // 이 파일이 자기 도메인에서 열려야 그 사이트를 크론 목록에 넣을 수 있다
  fs.writeFileSync(path.join(OUT, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);

  // rss.xml — 네이버 서치어드바이저 RSS 제출용.
  // 지역×주제 조합 384장은 넣지 않는다(사이트맵으로 충분하고, 피드에 같은 틀의 글을 쏟으면 찍어 낸 글로 보인다).
  // pubDate 는 공개일로 고정한다. 빌드 날짜를 넣으면 빌드할 때마다 모든 글이 새 글처럼 보인다.
  // 나중에 페이지를 새로 더하면 RSS_DATES 에 그 파일만 그날 날짜로 적는다.
  const RSS_LAUNCH = "Tue, 22 Sep 2026 09:00:00 +0900";
  const RSS_DATES = { "next-cohort.html": "Thu, 15 Oct 2026 09:00:00 +0900", "youth-leadership-camp.html": "Thu, 15 Oct 2026 09:00:00 +0900", "region-incheon.html": "Wed, 16 Dec 2026 09:00:00 +0900" };
  const RSS_FILES = [
    "index.html", "schedule.html",
    ...COURSE_ORDER.map(courseFile),
    ...Object.keys(REGIONS).map(regionFile),
    ...TOPICS.map(topicFile),
    ...CONCERNS.map(concernFile),
    "courses.html", "regions.html", "topics.html", "concerns.html", "corporate.html", "reviews.html", "about.html", "faq.html",
    "next-cohort.html", "youth-leadership-camp.html",
  ];
  const items = RSS_FILES.map((f) => {
    const m = PAGE_META.get(f);
    if (!m) throw new Error(`RSS: ${f} 의 제목·설명이 없습니다 (PAGE_LIST 에서 빠졌는지 확인)`);
    return `  <item>
    <title>${esc(m.title)}</title>
    <link>${abs(f)}</link>
    <guid isPermaLink="true">${abs(f)}</guid>
    <pubDate>${RSS_DATES[f] || RSS_LAUNCH}</pubDate>
    <description>${esc(m.desc)}</description>
  </item>`;
  }).join("\n");
  fs.writeFileSync(path.join(OUT, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(SITE.NAME)}</title>
  <link>${abs("index.html")}</link>
  <atom:link href="${SITE.BASE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
  <description>${esc(SITE.DESC)}</description>
  <language>ko</language>
${items}
</channel>
</rss>
`);
}

console.log(`빌드 완료 → ${OUT} (${PAGE_LIST.length}개 페이지)`);
if (stale.length) console.warn(`※ 이름이 바뀐 옛 페이지 ${stale.length}개를 지웠습니다: ${stale.join(", ")}`);
if (strays.length) console.warn(`※ 생성기가 만들지 않는 html ${strays.length}개는 그대로 두었습니다: ${strays.join(", ")}`);
if (!SITE.BASE_URL) console.warn("※ SITE.BASE_URL이 비어 있습니다 — noindex 상태로 빌드했고 sitemap.xml·robots.txt는 만들지 않았습니다. 도메인이 정해지면 build.js 상단에 입력하세요.");
if (!FORM_ENDPOINT) console.warn("※ FORM_ENDPOINT가 비어 있습니다 — 상담 폼은 데모 모드(시트 기록 없음)로 동작합니다.");

// 제목 길이 맞춤 (2026-10-08 네이버 사이트 진단 권고 40자). 끝의 괄호 덧말, ' + 덧붙임' 순으로 덜어 낸다.
function fitTitle(raw, max = 40) {
  let t = String(raw || "").trim();
  if (t.length <= max) return t;
  t = t.replace(/\s*\([^()]*\)$/, "");
  if (t.length > max) t = t.replace(/\s*\+[^|]*$/, "");
  return t;
}

// 검색 결과 설명문 길이 맞춤 (2026-10-02 사장님 지시 "너무 긴 설명이라 잘리는 것 수정").
// 네이버는 80자 안팎에서 자른다. 글 중간에서 끊기지 않게 문장 단위로 줄이고,
// 첫 문장부터 길면 쉼표·가운뎃점·줄표 자리에서 끊는다. 80자 이하는 그대로 둔다(2026-10-08 네이버 사이트 진단 권고 80자 — 전엔 85).
function fitDesc(raw, max = 80) {
  const s = String(raw || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const sents = s.split(/(?<=[.?!])\s+/);
  let out = "", k = 0;
  for (; k < sents.length; k++) {
    const next = out ? out + " " + sents[k] : sents[k];
    if (next.length > max) break;
    out = next;
  }
  if (out.length >= 45) return out;
  // 남은 첫 문장을 구절 단위로 덧붙인다
  const room = max - (out ? out.length + 1 : 0);
  const parts = sents[k].split(/(?<=[,·—])\s+|\s+(?=[—(])/);
  let cl = "";
  for (const p of parts) {
    const next = cl ? cl + " " + p : p;
    if (next.length > room) break;
    cl = next;
  }
  cl = cl.replace(/[\s,·—(]+$/, "");
  // 괄호가 열린 채 끊겼으면 그 괄호 앞까지 물린다
  while ((cl.match(/\(/g) || []).length > (cl.match(/\)/g) || []).length) cl = cl.slice(0, cl.lastIndexOf("(")).replace(/[\s,·—]+$/, "");
  // 조사로 끝나 말이 끊기거나 너무 짧은 구절은 붙이지 않는다
  if (out.length >= 30 && (cl.length < 15 || /(과|와|의|을|를|이|가|에|는|은|도|로|고|며)$/.test(cl))) return out;
  if (cl.length < 15) return out || s.slice(0, max).replace(/\s+\S*$/, "");
  if (!/[.?!]$/.test(cl)) cl += ".";
  return out ? out + " " + cl : cl;
}

# 데일카네기 두 번째 사이트 (site2)

첫 사이트(`../site`, leadershipcourse.co.kr)와 **같은 데이터를 쓰되 문장과 디자인은 다른** 두 번째 홍보 사이트.
531개 페이지를 정적으로 생성한다(사이트맵은 404 와 ask 를 뺀 529장).

## 쓰는 법

```bash
node build.js        # docs/ 에 531개 페이지 생성
node serve.js        # http://localhost:4173 미리보기 (PORT 로 바꿀 수 있다)
node make-og.js      # 공유 카드(assets/og.png) 다시 뽑기 — src/og.html 을 고쳤을 때만
```

## 배포

**ceotrainingcourse.com — Cloudflare Worker `ceotrainingcourse`** (2026-09-22 공개).
GitHub Pages가 아니다. **푸시는 배포가 아니고**, 저장소는 소스 보관용이다.

```bash
node build.js
npx wrangler deploy          # wrangler.toml 의 [assets] directory=./docs 를 올린다
```

이 폴더에는 wrangler가 설치돼 있지 않다. `sangsang-workers/node_modules/.bin/wrangler` 를
`--config` 와 함께 쓰면 된다.

- `wrangler.toml` 의 `routes` 가 `custom_domain = true` 라 배포할 때 Cloudflare DNS 레코드까지 만들어진다.
  wrangler 로그인 토큰에는 DNS 편집 권한이 없지만 커스텀 도메인은 Workers API로 처리되어 이 경로로는 된다.
- **`html_handling = "none"` 을 바꾸지 말 것.** 이 사이트는 주소가 전부 `.html` 이다.
  기본값(`auto-trailing-slash`)이면 `/foo.html` 을 `/foo` 로 넘겨 canonical·sitemap과 어긋난다.
  `/` 는 `src/worker.js` 가 `index.html` 로 이어 준다.
- `SITE.BASE_URL` 을 비우면 전 페이지가 `noindex` 로 나가고 canonical·sitemap·rss·robots가 빠진다.
  도메인을 바꿀 때만 건드린다.
- `404.html` 은 없는 주소에 워커가 404 상태로 내주지만 `/404.html` 을 직접 열면 200 이라, `noindex` 를 달고
  canonical·RSS·og:url 을 넣지 않는다(2026-11-10). `/a/b/c` 같은 하위 주소에서도 뜨므로 `layout()` 의 `rootLinks()` 가
  href·src 를 루트 기준(`/`)으로 바꾼다. `<base href>` 는 쓰지 않는다 — 쓰면 `#main` 건너뛰기 링크가 홈으로 넘어간다.
- **문의 남기기 `/ask`**(2026-12-03 사장님 — 전화를 못 받았을 때 문자로 보내는 주소): 파일은 `docs/ask.html`(`build.js buildAsk()`), 주소는 `/ask` 하나다.
  `src/worker.js` 가 `/ask` 에 ask.html 을 200 으로 내주고 `/ask.html`·`/ask/` 는 `/ask` 로 301 한다. noindex,follow·canonical `/ask`,
  사이트맵·RSS 에서 빼고(404 와 같은 자리) 다른 페이지에서 링크하지 않는다. 상담 폼은 `consultHtml()` 결과를 그대로 쓰되 팝업(dialog)을
  펼친 `div#consult` 로 바꾸고 닫기 단추·안내 문구 칸·동의 안내의 '전화 상담은 그대로' 문장만 뺀다(칸·전송은 같다 — consultHtml 을 고치면
  buildAsk 의 바꿔치기가 맞는지 볼 것, 못 찾으면 빌드가 멈춘다). 전화 띠(`.float`)는 그 장 `<style>` 로만 숨긴다.
- `rss.xml`(네이버 서치어드바이저 제출용)은 조합 페이지와 404·ask 를 뺀 81장이다. 날짜는 공개일로 고정했다 —
  빌드 날짜를 넣으면 빌드할 때마다 모든 글이 새 글처럼 보인다. 새 페이지를 더하면 `RSS_DATES` 에 그 파일만 그날 날짜로 적는다.
- `src/worker.js` 는 **http 로 들어온 요청**과 대표 도메인이 아닌 호스트(www 등)를 https 대표 주소로 301 한다(2026-09-29).
- `/index.html` 직접 요청은 `/` 로 301 한다(2026-09-30, 스쿨링트립과 같음) — 홈 canonical·sitemap 이 `/` 라서. 다른 `.html` 주소는 그대로 200 이다.
- `workers_dev = false`(2026-09-30) — `ceotrainingcourse.zskykr.workers.dev` 는 닫혀 있다(404). 대표 도메인 하나만 연다.
- `.wrangler/`(계정 ID·계정 이름이 든 로컬 캐시)는 커밋하지 않는다(`.gitignore`, 2026-09-29 추적 해제 — 옛 커밋에는 남아 있다).

### 개강일이 지나면 다시 빌드·배포

모집 상태는 빌드한 날 기준으로 찍힌다. 일정표 행·카드 아래 모집 현황·지역/조합 페이지 히어로 문장
(`data-live-sub`)·지역 페이지 과정 칸 제목(`data-live-head`)은 `app.js` 가 접속 시점에 다시 세지만, **`<title>`·설명문·JSON-LD(ItemList·CourseInstance)는 다시 빌드해야 바뀐다.**
개강일이 지난 다음 날 `node build.js` → 배포를 한 번 돌려야 검색 결과에 '모집 중'이 남지 않는다.

### 페이지 날짜

JSON-LD `dateModified`·사이트맵 `lastmod`·푸터 '정보 업데이트'는 `pageDate(file)` 한 값을 쓴다 —
파일 이름을 시드로 그 달 안의 고정 날짜(1~28일, 아직 안 왔으면 지난달 같은 날, 공개일 09-22보다 앞서지 않음).
빌드 날짜를 넣지 말 것. 다시 빌드할 때마다 전 페이지가 한꺼번에 '수정됨'이 된다(2026-09-29 점검).
본문을 실제로 고친 페이지만 `build.js` 의 `EDITED` 에 고친 날을 적는다 — 시드 날짜보다 늦을 때만 쓰이고, 다음 달 날짜가 그보다 늦어지면 저절로 물러난다(2026-12-16).
12-22 점검으로 글을 고친 장(개강 일정·모집 중인 지역 23장)의 날짜는 `FIX_1222` 값 하나다.

## 페이지 구성 (531개)

| 묶음 | 수 | 파일 |
|---|---|---|
| 단독 | 12 | index, courses, schedule, regions, concerns, topics, corporate, reviews, about, faq, 404, ask(문의 남기기 — 2026-12-03 추가) |
| 사전 안내·캠프 | 2 | next-cohort(다음 기수 사전 안내), youth-leadership-camp(청소년 리더십 캠프) — 2026-10-15 추가 |
| 과정 상세 | 9 | `course-<key>.html` |
| 지역 | 28 | `region-<slug>.html` |
| 고민별 | 12 | `concern-<slug>.html` |
| 검색 주제 허브 | 20 | `topic-<slug>.html` |
| 지역 × 주제 | 448 | `<region>-<topic>.html` (조합 주제 16 × 지역 28) |

검색 주제는 2단이다. 1단 허브(`topic-*.html`)가 전국 기준으로 그 키워드를 설명하고,
2단 조합(`<region>-<topic>.html`)이 같은 키워드를 그 지역의 실제 데이터와 붙인다.

**조합 페이지가 얇아지지 않게 하는 것이 이 구조의 핵심이다.** 지역마다 실제로 다른 값
(개설 이력, 최고 기수 번호, 지사 관할 지역, 동문회 활동, 수강료 범위)을
`regionFacts()`가 문장으로 만들어 본문에 싣는다. 이것을 빼면 같은 주제의 28개 지역 페이지가
서로 베낀 문서가 되어 검색엔진이 doorway page로 본다.

담당 지사가 확인되지 않은 지역(`data.js` 의 `BRANCH` 에 `tbd` 가 있는 것, 지금은 인천)은 지사 이름과
그 지역 동문 모임을 말하지 않는다. 주제 글은 `regionLeadTbd`·`regionNoteTbd` 가 있으면 그것을 대신 쓴다(`regionCopy()`).

현재 수치 (`node test-similar.js`로 확인):
- 평균 본문 2,090자
- 같은 주제 다른 지역 유사도 0.631 / 같은 지역 다른 주제 0.436
- 80% 넘는 쌍 0개 (최대 0.779)

주제를 더 늘릴 때는 이 수치를 먼저 확인할 것. 같은 주제 다른 지역이 0.7을 넘으면
주제를 늘리지 말고 지역 데이터를 더 싣는 쪽을 먼저 봐야 한다.

## 파일

| 파일 | 내용 |
|---|---|
| `build.js` | 생성기. 페이지 구조·레이아웃·구조화 데이터 |
| `content.js` | 홈 문구 (히어로, 교육 대상 4블록, 통계, FAQ, 상담) |
| `content-courses.js` | 과정 9개 상세 문구 |
| `content-concerns.js` | 고민별 안내 12편 |
| `content-pages.js` | 소개·기업교육·지역·목록 페이지 문구 |
| `content-topics.js` | 검색 주제 20개 (허브 + 지역 조합) |
| `lib-dates.js` | 개강·수료일 연도 해석 (build.js와 test-dates.js가 공유) |
| `src/style.css` | 공통 디자인 |
| `src/pages.css` | 하위 페이지 디자인 (style.css 뒤에 이어 붙는다) |
| `src/app.js` | 모든 페이지 공통 동작 |
| `src/og.html` | 공유 카드 원본. `node make-og.js` 로 `assets/og.png` 를 뽑는다 |
| `assets/` | 이 사이트만의 자산. 같은 이름이 있으면 `../site/assets` 보다 우선한다 |
| `docs/` | 생성 결과. 직접 고치지 말 것 |

## 첫 사이트와 공유하는 것

일정·지역·과정·후기는 `../site/data.js`, 추천의 글은 `../site/ceo-content.js`를 읽는다.
**개강 일정이 바뀌면 `../site/data.js`의 `SCHEDULE`만 고치고 두 폴더에서 각각 `node build.js`를 돌린다.**

상담 폼은 첫 사이트와 같은 GAS 시트로 들어간다. 입력 항목 이름(`이름`·`연락처`·`소속`·`직급`·`관심과정`·`지역`·`문의내용`)을 바꾸면 시트가 깨진다.
연락처는 숫자가 7자리보다 적으면 보내지 않고 안내를 띄운다. 문의 내용은 `maxlength="1000"` —
GET 주소로 보내므로 긴 글은 주소 길이 한도에 걸려 접수되지 않았는데도 완료 화면이 뜰 수 있다(2026-09-29).
우클릭·텍스트 선택·F12 막기는 넣지 않는다(전 사이트 규칙, 꺼 둔 코드도 09-29에 지웠다).

**문장은 공유하지 않는다.** 같은 자료를 쓰되 문구는 새로 썼다(중복 콘텐츠 방지).
예외는 인용문 — 추천의 글, 수강 후기, 정규 커리큘럼 모듈명은 양쪽이 같아도 된다.
겹치는지 확인하려면 두 사이트의 한글 문장 교집합을 비교하면 된다.

## 날짜 규칙 (건드리기 전에 읽을 것)

데이터의 개강·수료일은 `"MM.DD"`라 연도가 없다. `schedDate()`는 작년·올해·내년 중
기준일에 **가장 가까운 해**를 고른다. 수료일은 개강일을 기준으로 다시 읽고,
그래도 개강일보다 앞서면 이듬해로 본다. 로직은 `lib-dates.js` 한 곳에만 둔다.

달 번호끼리 빼서 비교하는 방식으로 바꾸면 **10월 개강 + 1월 수료** 조합에서 한 해가 어긋나
아직 개강도 안 한 기수가 '종료'로 찍힌다. 실제로 두 번 그렇게 깨졌다.
날짜 로직을 고쳤으면 `node test-dates.js`를 돌릴 것.

## 톤 규칙

AI 말투와 과장 표현을 쓰지 않는다. "가장/최고의/반드시/정말" 같은 말과 근거 없는 효과 약속을 빼고,
과정을 설명하기보다 고객이 지금 겪는 문제를 설명한다. 교육으로 풀리지 않는 부분은 풀리지 않는다고 적는다.

사이트가 자기가 한 일을 해설하지 않는다. "지역별 페이지를 따로 두었습니다", "N가지 주제로 나눠 두었습니다",
"지난 기수도 함께 두어 보실 수 있게 했습니다" 같은 문장은 쓰지 않는다. 방문자가 보게 될 것만 쓰고,
그것을 어떻게 배치했는지는 쓰지 않는다. 특히 조합 페이지에서 구조를 설명하면 검색 유입용 페이지라는 것을
그대로 알려 주는 꼴이 된다.

```bash
grep -onE "(나눠 두|나눠 놓|따로 두|함께 두|모아 두|정리했습니다|실었습니다|게 했습니다|들어 있어|가늠하실)" build.js content*.js
```

## 전 사이트 공통 규칙 (상위 CLAUDE.md)

- **전화번호를 화면 글자로 내보내지 않는다.** `tel:` href·`aria-label`·JSON-LD `telephone` 만 허용하고,
  버튼·본문에는 "전화 상담" 같은 글자 라벨만 쓴다. 전화 진입점도 **우하단 플로팅 버튼 하나뿐**이다.
- **일정은 개강일만 적고 수료일은 적지 않는다.** `close` 는 '종료' 상태를 계산하는 데만 쓴다.
  예외는 2일 과정(DYLP) 하나로, 카드에 `11.12~11.13 · 2일` 처럼 교육일을 적고 '매주'를 붙이지 않는다.
- **사진은 `../site/assets` 의 얼굴 처리된 것만** 쓴다. `교육과정사진/` 원본은 쓰지 않는다.
  사람 이름·전화번호가 읽히는 사진도 쓰지 않는다(수료증 사진 `class-004.jpg` 를 그래서 뺐다).
- 개인정보 동의 체크는 폼당 하나, 라벨은 짧게, 상세는 접힌 `<details>` 안에.

앞의 두 가지는 `node test-pages.js` 가 `visibleTel`·`telLinks` 로 검사한다.

## 빌드 후 점검

```bash
node build.js && node test-dates.js && node test-pages.js && node test-console.js
```

| 스크립트 | 보는 것 |
|---|---|
| `test-dates.js` | 개강·수료일 연도 해석. 빌드 날짜를 24개로 바꿔 가며 미개강 기수가 '종료'로 찍히지 않는지 |
| `test-pages.js` | 깨진 내부 링크·이미지, id 중복, 페이지당 h1 개수, 템플릿 자국(`undefined`·`{R}`), `#앵커` 유효성, title·description·h1이 페이지마다 다른지, title 60자 초과, 화면 글자에 전화번호 노출, 페이지당 tel 링크 2개 이상, `rss.xml` 링크가 실제 페이지로 이어지는지·중복·날짜 |
| `test-console.js` | 531개 페이지를 헤드리스 크롬으로 열어 콘솔 오류·예외 수집 (크롬이 설치돼 있어야 한다). 60개마다 크롬을 새로 띄운다 — 탭 하나로 다 돌면 `ERR_INSUFFICIENT_RESOURCES` 가 난다 |
| `test-similar.js` | 지역×주제 조합 페이지끼리 얼마나 겹치는지 (위 '페이지 구성' 참고) |

마지막 것이 특히 중요하다. 빌드는 멀쩡히 통과하는데 브라우저에서만 터지는 오류가 있고,
실제로 모든 과정·지역 페이지(33개)에서 JS가 통째로 죽던 것을 이 검사로 잡았다.

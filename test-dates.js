// 개강·수료일 연도 해석 회귀 테스트 — node test-dates.js
//
// 데이터의 날짜는 "MM.DD"라 연도가 없다. 연도를 잘못 고르면 두 방향으로 깨진다.
//  · 아직 개강도 안 한 기수가 '종료'로 찍혀 모집 집계에서 빠진다
//  · 한참 지난 기수가 '접수 중'으로 되살아나 끝난 과정을 모집한다고 안내한다
// 둘 다 실제로 겪었다. build.js가 쓰는 lib-dates.js를 그대로 불러 검사한다.
const { SCHEDULE } = require("../site/data.js");
const D = require("./lib-dates.js");

const iso = D.isoDay;
const day = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const mmddOf = (r) => { const [m, d] = r.open.split("."); return { m: +m, d: +d }; };

let fail = 0;
const check = (cond, msg) => { if (!cond) { console.error("  ✗ " + msg); fail++; } };

// ── 1. 수료일은 언제 빌드하든 개강일보다 뒤여야 한다
console.log("1. 수료일 > 개강일 (빌드 날짜 24개)");
for (let m = 0; m < 12; m++) {
  for (const d of [5, 20]) {
    const ref = Date.UTC(2026, m, d);
    for (const r of SCHEDULE) {
      if (!r.close) continue;
      const o = D.schedDate(r.open, ref), c = D.closeDate(r, ref);
      check(c > o, `${iso(ref)} 빌드 · ${r.name} ${r.gi}기: 개강 ${iso(o)} / 수료 ${iso(c)}`);
    }
  }
}

// ── 2. 개강~수료 간격이 1년을 넘지 않아야 한다
console.log("2. 개강~수료 간격이 1년 미만");
{
  const ref = day("2026-09-22");
  for (const r of SCHEDULE) {
    if (!r.close) continue;
    const days = (D.closeDate(r, ref) - D.schedDate(r.open, ref)) / 864e5;
    check(days > 0 && days < 365, `${r.name} ${r.gi}기: ${days}일`);
  }
}

// ── 3. 아직 개강하지 않은 기수가 '종료'로 찍히면 안 된다
console.log("3. 미개강 기수가 done으로 찍히지 않는다");
for (const t of ["2026-04-05", "2026-05-01", "2026-06-15", "2026-07-27", "2026-08-01", "2026-09-22"]) {
  const ref = day(t);
  for (const r of SCHEDULE) {
    const o = D.schedDate(r.open, ref);
    if (o != null && o > ref) check(D.schedStatus(r, ref) !== "done", `${t} 빌드 · ${r.name} ${r.gi}기(개강 ${iso(o)})가 done`);
  }
}

// ── 4. 지난 기수가 내년 날짜로 되살아나면 안 된다
// 데이터를 갱신하지 않은 채 시간이 흐르면 개강일이 한참 지난 행이 남는다.
// 그 행이 open/soon으로 뒤집히면 이미 끝난 기수를 모집한다고 안내하게 된다
console.log("4. 지난 기수가 '접수 중'으로 되살아나지 않는다");
for (const t of ["2026-12-02", "2027-01-10", "2027-03-01", "2027-05-01", "2027-06-30"]) {
  const ref = day(t);
  for (const r of SCHEDULE) {
    if (D.schedDate(r.open, ref) == null) continue; // "3월 중"처럼 날짜 미정
    const { m, d } = mmddOf(r);
    // 이 데이터가 가리키는 실제 개강일 — 2026년 하반기 일정 + 2027년 1~6월 개강분(2026-11-02 서울 CEO 104기 01.12 사전 안내)
    const actual = Date.UTC(2027, m - 1, d); // 2026-12-02 부터 데이터는 2027 상반기 일정뿐
    if (actual >= ref - 60 * 864e5) continue; // 아직 최근이면 검사 대상 아님
    const st = D.schedStatus(r, ref);
    check(st !== "open" && st !== "soon", `${t} 빌드 · ${r.name} ${r.gi}기(실제 ${iso(actual)})가 ${st} → ${iso(D.schedDate(r.open, ref))}`);
  }
}

// ── 5. 오늘 기준 기대값 (2026-12-24 본사 최신 목록 25개 과정 — 목록에 없는 상주·서울 DCC·이천여주양평·구미 4개는 뺐다)
console.log("5. 오늘 기준 표본");
{
  const ref = day("2026-12-16");
  const jinju = SCHEDULE.find((r) => r.name === "진주 CEO");
  check(iso(D.closeDate(jinju, ref)) === "2027-05-31", `진주 수료일 ${iso(D.closeDate(jinju, ref))} (기대 2027-05-31)`);
  check(D.schedStatus(jinju, ref) === "open", `진주 상태 ${D.schedStatus(jinju, ref)} (기대 open)`);
  const youth = SCHEDULE.find((r) => r.course === "youth");
  check(iso(D.schedDate(youth.open, ref)) === "2027-01-18", `청소년 개강 ${iso(D.schedDate(youth.open, ref))} (기대 2027-01-18)`);
  const jb = SCHEDULE.find((r) => r.name === "전북 CEO"); // 16주 과정
  check(iso(D.closeDate(jb, ref)) === "2027-06-17", `전북 CEO 수료일 ${iso(D.closeDate(jb, ref))} (기대 2027-06-17)`);
  const dj = SCHEDULE.find((r) => r.name === "대전 CEO"); // 12-16 목록에서 03.04(목) → 03.09(화)
  check(iso(D.schedDate(dj.open, ref)) === "2027-03-09" && iso(D.closeDate(dj, ref)) === "2027-05-25", `대전 ${iso(D.schedDate(dj.open, ref))}~${iso(D.closeDate(dj, ref))} (기대 2027-03-09~2027-05-25)`);
  const ic = SCHEDULE.find((r) => r.name === "인천 CEO"); // 12-16 목록에 새로 들어옴
  check(iso(D.schedDate(ic.open, ref)) === "2027-03-16" && iso(D.closeDate(ic, ref)) === "2027-06-01", `인천 ${iso(D.schedDate(ic.open, ref))}~${iso(D.closeDate(ic, ref))} (기대 2027-03-16~2027-06-01)`);
  const ph = SCHEDULE.find((r) => r.name === "포항 CEO"); // 12-24 목록에서 04.07(수) → 03.04(목)
  check(iso(D.schedDate(ph.open, ref)) === "2027-03-04" && iso(D.closeDate(ph, ref)) === "2027-05-20", `포항 ${iso(D.schedDate(ph.open, ref))}~${iso(D.closeDate(ph, ref))} (기대 2027-03-04~2027-05-20)`);
  const hip = SCHEDULE.find((r) => r.name === "대구 HIP"); // 12-24 목록에 새로 들어옴 — 수·목·금 사흘
  check(iso(D.schedDate(hip.open, ref)) === "2027-03-03" && iso(D.closeDate(hip, ref)) === "2027-03-05", `대구 HIP ${iso(D.schedDate(hip.open, ref))}~${iso(D.closeDate(hip, ref))} (기대 2027-03-03~2027-03-05)`);
  // 적어 둔 요일이 달력과 맞는가 — 날짜만 고치고 요일을 안 고치는 실수를 잡는다
  for (const r of SCHEDULE) {
    const t0 = D.schedDate(r.open, ref);
    if (t0 == null || !r.day) continue;
    const wd = "일월화수목금토"[new Date(t0).getUTCDay()];
    check(r.day[0] === wd, `${r.name} ${r.open} 요일 ${r.day} (달력 ${wd})`);
  }
  const active = SCHEDULE.filter((r) => D.isActive(r, ref));
  const regions = new Set(active.map((r) => r.region)).size;
  console.log(`   모집 중 ${active.length}개 기수 · ${regions}개 지역`);
  check(active.length === 25, `모집 기수 ${active.length} (기대 25)`);
  check(regions === 20, `모집 지역 ${regions} (기대 20)`);
}

console.log(fail ? `\n실패 ${fail}건` : "\n전부 통과");
process.exit(fail ? 1 : 0);

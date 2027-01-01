// 아파트 비교평가(/compare/): 매물 두 개의 가격을 지금 시세와 견준다. 시세와 단지 자료는 site/compare.py 가 매일 만든다.
(function () {
  const S = 0, N = 1, GU = 2, DONG = 3, YEAR = 4, HH = 5, Y1 = 6, AC = 7, NB = 8, ST = 10, TY = 11, TW = 12, OWN = 13, OLD = 14, ED = 15;  // 단지 한 줄의 칸
  const PY = 0, M2 = 1, V = 2, C1 = 3, PEAK = 5, JN = 6, UP = 7, UPM = 8;  // 평형 한 줄의 칸
  const TIE = .025, BONUS = .06;  // 이보다 작은 차이는 '비슷', 고른 기준이 뚜렷하게 앞설 때 더 쳐주는 폭
  const NEW = new Date().getFullYear() - 10, OLDY = NEW - 20, ENOUGH = 30, LOW = 2, HARDSELL = .6, PART = .6;  // 입주 10년 안쪽은 모두 새 아파트, 30년 넘으면 재건축 안내, 1년 거래가 이만큼이면 모두 팔기 쉬움, 저층
  const LOC = .1, FARLOC = .2, HOME = .1, HIGH = .05;  // 입지·집·전고점 차이가 이보다 작으면 비슷.
  const CA = "#257de0", CB = "#f47230", FROM = 2021;
  const clamp = (x) => Math.max(-1, Math.min(1, x));
  const band = (f) => (f <= 1 ? 0 : f === 2 ? 1 : f <= 5 ? 2 : f <= 20 ? 3 : 4);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const num = (v) => Math.round(v).toLocaleString("ko-KR");
  function won(v) {  // 만원 → '15억 8,000만'
    v = Math.round(v / 100) * 100;
    const e = Math.floor(v / 10000), r = v % 10000;
    return (e ? e + "억" : "") + (r ? (e ? " " : "") + num(r) + "만" : "") || "0";
  }
  const wonk = (v) => won(v) + " 원";
  const min = (m) => Math.max(1, Math.round(m / 67)), walk = (m) => `걸어서 ${min(m)}분`, dist = (m) => (m < 1000 ? m + "m" : (m / 1000).toFixed(1) + "km");
  const SLOPE = {0: "거의 평지", 1: "약간 오르막", 2: "가파른 오르막", "-1": "약간 내리막", "-2": "가파른 내리막", 3: "중간에 언덕"};  // 역에서 집으로 갈 때
  const HARD = {0: 0, 1: 100, 2: 250, "-1": 100, "-2": 250, 3: 130};  // 경사를 걷는 거리로 바꾼 값(10m 오를 때 1분쯤 더 걸린다)
  function parsePrice(t) {  // '15.8' '15억 8000' '15억8천' '158000' → 만원
    t = String(t).replace(/[,\s원]/g, "");
    let m = t.match(/^(\d+(?:\.\d+)?)억(?:(\d+(?:\.\d+)?)(천)?만?)?$/);
    if (m) return Math.round(m[1] * 10000 + (m[2] ? m[2] * (m[3] ? 1000 : 1) : 0));
    if (!/^\d+(\.\d+)?만?$/.test(t)) return 0;
    const n = parseFloat(t);
    return Math.round(t.endsWith("만") ? n : n < 1000 ? n * 10000 : n < 1e7 ? n : n / 10000);
  }
  function batchim(w) {
    const c = w.replace(/[^0-9A-Za-z가-힣]/g, "").slice(-1);
    if (/[가-힣]/.test(c)) return (c.charCodeAt(0) - 0xac00) % 28 > 0;
    return /[013678LMNRlmnr]/.test(c);
  }
  const josa = (w, a, b) => w + (batchim(w) ? a : b);

  // ---------------------------------------------------------------- 판단
  // x: {a: 단지, t: 평형, f: 층, p: 매물가격}. F: 지역별 층 효과
  const fairOf = (x, F) => x.t[V] * (F[x.a[S].slice(0, 2)] || F[""])[band(x.f)];
  const sl = (x) => (x.a[ST][0] ? x.a[ST][0][3] : 0), far = (x) => (x.a[ST][0] ? x.a[ST][0][1] : 6500), st0 = (x) => (x.a[ST][0] ? x.a[ST][0][1] + HARD[sl(x)] : 6500);
  // 입지: 주변 아파트값, 역까지 거리, 가까이 모인 아파트. 집: 입주 시기와 세대수. +면 첫 번째가 앞선다
  const stk = (x) => Math.min(st0(x), 2500) / 1000, age = (x) => (.11 * Math.min(Math.max(x.a[YEAR] - OLDY, 0), 20)) / 10, size = (x) => .085 * Math.log(Math.min(x.a[HH], 3000));
  const thin = (x) => (x.a[TW] ? x.a[TW][0] / 100 : 0), few = (x) => (x.a[TW] ? x.a[TW][1] : 0);  // 가까이 모인 아파트가 적으면 그만큼 낮춘다
  const pp = (x) => (x.a[NB] && x.a[OWN] ? PART * x.a[OWN] + (1 - PART) * x.a[NB] : x.a[NB] || 0);  // 평당가: 이 단지 60%, 주변 40%. 주변만 보면 비싼 단지 옆의 싼 단지가 더 높게 나온다
  const place1 = (A, B) => (pp(A) && pp(B) ? .9 * Math.log(pp(A) / pp(B)) + .1 * (stk(B) - stk(A)) + thin(B) - thin(A) : null);
  const home1 = (A, B) => age(A) - age(B) + size(A) - size(B);
  const peaks = (A, B) => (A.t[UP] && B.t[UP] ? {d: Math.log(A.t[UP] / B.t[UP])} : null);  // 고른 평형의 전고점(2021~2023년 가장 비싼 거래)을 금액으로 견준다
  function steps(A, B, j) {  // 입지 → 전고점 → 집 → 매물 순서로 앞서는 쪽(0 비슷, 1 첫 번째, 2 두 번째)
    const l = place1(A, B), h = home1(A, B), pk = peaks(A, B), side = (v, t) => (Math.abs(v) < t ? 0 : v > 0 ? 1 : 2);
    return {none: l === null, loc: side(l || 0, LOC), big: Math.abs(l || 0) >= FARLOC, pk, high: side(pk ? pk.d : 0, HIGH), home: side(h, HOME), byAge: Math.abs(age(A) - age(B)) >= Math.abs(size(A) - size(B)), price: j.byPrice};
  }
  const CRAM = 250, BIGHH = 800, kid = (x) => x.a[ED] || ["", 0, 0, -1];  // 학원가로 보는 입시 학원 수(1km 안)와 세대수. kid: [배정 초등학교, 걷는 분, 큰길 1, 중학교 졸업생의 특목·자사고 진학 %(-1 모름)]
  function edu(A, B) {  // 입시 학원이 아주 많은 큰 단지: 상대가 세대수로 크게 앞서도 학군을 먼저 알린다
    const s = (x, y) => x.a[AC] >= CRAM && x.a[HH] >= BIGHH && x.a[AC] >= 2 * y.a[AC];
    return A.a === B.a ? 0 : s(A, B) ? 1 : s(B, A) ? 2 : 0;
  }
  function rival(X, e, q) {  // 학군에서 밀리는 단지가 앞서는 점 하나
    const x = X[2 - e], y = X[e - 1], k = 3 - e;
    return x.a[HH] >= 1000 && x.a[HH] >= 1.4 * y.a[HH] ? "대단지를 원하면" : x.a[YEAR] >= NEW && x.a[YEAR] >= y.a[YEAR] + 5 ? "새 아파트를 원하면" : q.loc === k ? "입지를 먼저 보면" : q.price === k ? "가격을 먼저 보면" : "";
  }
  const walkKid = (A, B) => { const f = (x) => kid(x)[1] + (kid(x)[2] ? 4 : 0); return kid(A)[0] && kid(B)[0] ? (f(B) - f(A)) / 10 : 0; };  // 초등학교까지 걷는 시간. 큰길을 건너면 4분 더 먼 것으로 본다
  const trade = (A, B) => (A.a[Y1] >= ENOUGH && B.a[Y1] >= ENOUGH ? 0 : Math.log((A.a[Y1] + 1) / (B.a[Y1] + 1)) / Math.log(2.5));  // 1년 거래 수만 견준 값
  function resale(A, B) {  // 가까이에 다른 큰 단지가 없거나 적은 쪽은 팔기 어려운 편. 거래가 훨씬 많아도 비슷한 데까지만 본다
    const a = few(A) ? 1 : 0, b = few(B) ? 1 : 0, v = trade(A, B) + HARDSELL * (b - a);
    return a === b ? v : a ? Math.min(v, 0) : Math.max(v, 0);
  }
  const WANT = {  // 기준마다 첫 번째 매물이 앞서는 정도(-1~1)와 '차이가 있다'고 볼 최소 폭
    school: {n: "학군", d: (A, B) => Math.log((A.a[AC] + 10) / (B.a[AC] + 10)) / Math.log(2.5) + (kid(A)[3] < 0 || kid(B)[3] < 0 ? 0 : (kid(A)[3] - kid(B)[3]) / 40), min: .25},  // 입시 학원 수에, 가까운 중학교의 특목·자사고 진학 비율을 조금 더한다
    kid: {n: "초등학교", d: walkKid, min: .3},
    commute: {n: "출퇴근", d: (A, B) => (st0(B) - st0(A)) / 800, min: .25},
    fresh: {n: "새 아파트", d: (A, B) => (A.a[YEAR] >= NEW && B.a[YEAR] >= NEW ? 0 : (A.a[YEAR] - B.a[YEAR]) / 12), min: .25},
    wide: {n: "넓이", d: (A, B) => (A.t[PY] - B.t[PY]) / 8, min: .25},
    long: {n: "오래 살 집", d: (A, B) => (place1(A, B) || 0) / .34, min: LOC / .34},
    sell: {n: "나중에 팔기 쉬운 집", d: resale, min: .24},
  };
  function lead(w, A, B) {
    const v = clamp(WANT[w].d(A, B));
    return Math.abs(v) < WANT[w].min ? 0 : v;
  }
  function judge(A, B, w, F) {
    const fa = fairOf(A, F), fb = fairOf(B, F);
    const price = Math.log(B.p / fb) - Math.log(A.p / fa);  // +면 첫 번째 매물이 시세보다 상대적으로 싸다
    const plus = w ? lead(w, A, B) * BONUS : 0, total = price + plus;
    const side = (v) => (Math.abs(v) < TIE ? 0 : v > 0 ? 1 : 2);
    const win = side(total);
    return {fa, fb, price, plus, total, win, byPrice: side(price), even: win ? (win === 1 ? B : A).p * Math.exp(-Math.abs(total)) : 0};
  }
  function usual(ha, hb) {  // 최근 3년(12분기) 분기 중간값 비율의 평균. 여섯 분기보다 적으면 없음
    const r = [];
    for (let i = Math.max(0, ha.length - 12); i < ha.length; i++) if (ha[i] && hb[i]) r.push(Math.log(ha[i] / hb[i]));
    return r.length < 6 ? null : Math.exp(r.reduce((x, y) => x + y, 0) / r.length) - 1;
  }
  function others(all, A, B, j, w) {  // 비슷한 값의 다른 단지 3곳(구마다 하나)
    const X = j.win === 2 ? B : A, mid = j.win ? X.p : (A.p + B.p) / 2, py = X.t[PY];
    const seoul = [A, B].map((x) => x.a[S].slice(0, 2) === "11"), wide = w === "wide";
    const pool = [];
    for (const a of all) {
      if (a[S] === A.a[S] || a[S] === B.a[S] || !seoul.includes(a[S].slice(0, 2) === "11") || a[Y1] < 12 || (w === "sell" && few({a}))) continue;
      for (const t of a[TY]) {
        if (t[C1] < 4 || Math.abs(t[V] / mid - 1) > .03 || (wide ? t[PY] < py + 3 : Math.abs(t[PY] - py) > 1)) continue;
        pool.push({a, t});
      }
    }
    const m = (x) => (x.a[ST][0] ? x.a[ST][0][1] : 9999);
    const by = {school: (x) => -x.a[AC], fresh: (x) => -x.a[YEAR], sell: (x) => -x.a[Y1], commute: st0, wide: (x) => -x.t[PY]}[w] || ((x) => -pp(x) * Math.exp(-thin(x)));
    let list = pool, lim = 0;
    if (!w || w === "commute") for (lim of [5, 8, 12]) { list = pool.filter((x) => m(x) < 9999 && min(m(x)) <= lim); if (new Set(list.map((x) => x.a[GU])).size >= 3) break; }
    list.sort((x, y) => by(x) - by(y) || y.a[Y1] - x.a[Y1]);
    const seen = new Set(), out = [];
    for (const x of list) if (!seen.has(x.a[GU])) { seen.add(x.a[GU]); out.push(x); if (out.length === 3) break; }
    const what = {school: "입시 학원이 많은", fresh: "입주한 지 얼마 안 된", sell: "거래가 많은", long: "평당 가격이 높은", wide: "더 넓은"}[w] || `역까지 걸어서 ${lim}분 안인`;
    return {list: out, what: `비슷한 값에 ${what} ${wide ? "집" : py + "평"}`};
  }
  const API = {edu, rival, kid, judge, steps, peaks, place1, home1, usual, others, parsePrice, won, josa, lead, WANT, fairOf};
  if (typeof document === "undefined") { globalThis.CMP = API; return; }

  // ---------------------------------------------------------------- 화면
  const $ = (id) => document.getElementById(id);
  const box = $("cp");
  if (!box) return;
  const norm = (s) => String(s).toLowerCase().replace(/\s+|아파트/g, "");
  let data = null, by = {}, want = "", loading = null;
  const pick = [null, null], hist = {};
  const el = (i, k) => box.querySelector(`[data-i="${i}"] [data-k="${k}"]`);
  const load = () => (loading = loading || fetch("/data/compare/apts.json?v=10").then((r) => { if (!r.ok) throw 0; return r.json(); }).then((d) => {
    data = d;
    d.a.forEach((a) => { by[a[S]] = a; a.nn = norm(a[N]); a.hay = norm((d.r[a[GU]] || "") + a[DONG] + a[N] + (a[OLD] ? "|" + a[OLD] : "")); });
  }).catch(() => { loading = null; msg("자료를 불러오지 못했어요. 잠시 뒤 다시 해 주세요."); throw 0; }));
  const place = (a) => `${data.r[a[GU]] || ""} ${a[DONG]}`;
  const msg = (t) => { $("cp-msg").textContent = t; };

  function setApt(i, a, py) {
    pick[i] = a;
    el(i, "q").value = a ? a[N] : "";
    el(i, "where").textContent = a ? place(a) + (a[YEAR] ? ` · ${a[YEAR]}년` : "") : "";
    const s = el(i, "py");
    s.innerHTML = a ? a[TY].map((t) => `<option value="${t[PY]}">${t[PY]}평 (${Math.floor(t[M2])}㎡)</option>`).join("") : '<option value="">단지 먼저</option>';
    s.disabled = !a;
    if (a) {
      const t = a[TY].find((x) => x[PY] === py) || a[TY].slice().sort((x, y) => y[C1] - x[C1])[0];
      s.value = t[PY];
    }
    hint(i);
  }
  const typeOf = (i) => pick[i] && pick[i][TY].find((t) => String(t[PY]) === el(i, "py").value);
  function hint(i) {
    const p = parsePrice(el(i, "p").value), t = typeOf(i), f = parseInt(el(i, "f").value, 10);
    const b = [];
    if (p) b.push(`<b>${wonk(p)}</b>`);
    if (t && f > 0) b.push(`${f}층 시세 ${wonk(fairOf({a: pick[i], t, f}, data.f))}쯤`);
    el(i, "hint").innerHTML = b.join(" · ");
  }
  function attach(i) {
    const q = el(i, "q"), list = el(i, "list");
    let items = [], sel = -1;
    const close = () => { list.hidden = true; q.setAttribute("aria-expanded", "false"); };
    function render() {
      const v = q.value.trim();
      sel = -1;
      if (!v || !data || (pick[i] && v === pick[i][N])) return close();
      const nq = norm(v), toks = v.split(/\s+/).map(norm).filter(Boolean), hit = [];
      for (const a of data.a) {
        const sc = a.nn.startsWith(nq) ? 0 : a.nn.includes(nq) ? 1 : toks.every((t) => a.hay.includes(t)) ? 2 : 3;
        if (sc < 3) hit.push([sc, a]);
      }
      hit.sort((x, y) => x[0] - y[0] || y[1][Y1] - x[1][Y1]);
      items = hit.slice(0, 8).map((x) => x[1]);
      list.innerHTML = items.map((a, n) => `<a href="#" role="option" data-n="${n}"><b>${esc(a[N])}</b><span>${esc(place(a))} · ${a[YEAR]}년 · ${num(a[HH])}세대</span></a>`).join("") ||
        `<div class="ac-more">맞는 단지가 없어요.<br>300세대 이상이고 최근 1년 거래가 있는 단지만 비교할 수 있어요.</div>`;
      list.hidden = false;
      q.setAttribute("aria-expanded", "true");
    }
    const choose = (n) => { setApt(i, items[n]); close(); el(i, "f").focus(); };
    q.addEventListener("focus", () => { q.select(); load().then(render, () => {}); });
    q.addEventListener("input", () => { if (pick[i] && q.value !== pick[i][N]) { const v = q.value; setApt(i, null); q.value = v; } load().then(render, () => {}); });
    q.addEventListener("keydown", (ev) => {
      if (ev.isComposing || ev.keyCode === 229) return;
      const n = list.querySelectorAll("a");
      if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && n.length) {
        ev.preventDefault();
        sel = (sel + (ev.key === "ArrowDown" ? 1 : -1) + n.length) % n.length;
        n.forEach((x, k) => x.classList.toggle("on", k === sel));
      } else if (ev.key === "Escape") close();
      else if (ev.key === "Enter" && !list.hidden && items.length) { ev.preventDefault(); choose(Math.max(0, sel)); }
    });
    list.addEventListener("click", (ev) => { const a = ev.target.closest("a"); if (a) { ev.preventDefault(); choose(+a.dataset.n); } });
    document.addEventListener("click", (ev) => { if (!q.parentElement.contains(ev.target)) close(); });
    ["py", "f", "p"].forEach((k) => el(i, k).addEventListener("input", () => hint(i)));
  }

  function read(i) {
    const nth = i ? "두 번째" : "첫 번째", f = parseInt(el(i, "f").value, 10), p = parsePrice(el(i, "p").value), t = typeOf(i);
    const bad = (k, m) => { msg(`${nth} 매물의 ${m}`); el(i, k).focus(); return null; };
    if (!pick[i] || !t) return bad("q", "단지를 목록에서 골라 주세요.");
    if (!(f > 0 && f < 100)) return bad("f", "층을 넣어 주세요.");
    if (!(p >= 1000)) return bad("p", "매물가격을 넣어 주세요. 예: 15.8");
    const r = p / fairOf({a: pick[i], t, f}, data.f);
    if (r > 2 || r < .5) return bad("p", `매물가격을 다시 확인해 주세요. 시세는 ${wonk(fairOf({a: pick[i], t, f}, data.f))}쯤이에요.`);
    return {a: pick[i], t, f, p};
  }

  const dot = (i) => `<i class="cp-dot" style="background:${i ? CB : CA}"></i>`;
  function verdict(A, B, j, nm) {
    const W = j.win === 1 ? 0 : 1, line = [], hi = j.fa >= j.fb ? 0 : 1, lo = 1 - hi, X = [A, B];
    const g = Math.abs(j.fa - j.fb), k = X[hi].p - X[lo].p, near = g / Math.max(j.fa, j.fb) < .015, flat = Math.abs(k) / X[hi].p < .01;
    if (near) line.push("두 집의 시세는 거의 같아요.", flat ? "매물가격도 거의 같아요." : `${j.win ? "그런데 지금은" : "지금은"} ${esc(nm[k > 0 ? hi : lo])} 매물이 <b>${wonk(Math.abs(k))}</b> 더 비싸요.`);
    else line.push(`시세로는 ${esc(josa(nm[hi], "이", "가"))} ${wonk(g)} 더 비싼 집이에요.`,
      flat ? "그런데 매물가격은 거의 같아요." : k < 0 ? `그런데 매물은 오히려 <b>${wonk(-k)}</b> 더 싸요.` : Math.abs(k - g) / X[hi].p < .01 ? "매물가격도 그만큼 차이 나요." : k < g ? `그런데 매물은 <b>${wonk(k)}</b>만 더 비싸요.` : `그런데 매물은 <b>${wonk(k)}</b>이나 더 비싸요.`);
    if (want) {
      const l = lead(want, A, B), n = esc(WANT[want].n);
      if (!l) line.push(`고르신 ‘${n}’ 기준은 두 집이 비슷해요.`);
      else {
        const b = l > 0 ? 0 : 1;
        line.push(`고르신 ‘${n}’ 기준은 ${esc(josa(nm[b], "이", "가"))} 앞서요.` + (j.win && W !== b ? " 하지만 가격 차이가 더 커요." : j.byPrice && j.win !== j.byPrice ? " 그래서 가격만 볼 때와 결과가 달라졌어요." : j.win && !j.byPrice ? " 가격은 비슷해서 이 기준으로 갈렸어요." : ""));
      }
    }
    const L = 1 - W, dn = j.even && nm[L], q = steps(A, B, j), T = !want && A.a !== B.a && (q.loc || q.high || q.home), E = want ? 0 : edu(A, B), R = E && rival(X, E, q), Q = E && (R || j.win !== E);
    if (Q && j.win) line.push(`이 가격이면 <b>${esc(josa(nm[W], "이", "가"))}</b> 유리해요.`);
    if (Q) return `<div class="cp-win"><b class="cp-t">학군이 필요하면 ${dot(E - 1)}&thinsp;${esc(nm[E - 1])}${R ? `,<br>${R} ${dot(2 - E)}&thinsp;${esc(nm[2 - E])}` : ""}</b><p>${line.join("<br>")}</p><div class="cp-e">아래에서 학군부터 차례로 보세요.</div></div>`;
    return `<div class="cp-win${j.win || T ? ((j.win || T) === 2 ? " b" : " a") : ""}"><b class="cp-t">${T && !j.win ? "가격으로는 비슷하지만<br>" : "이 가격이면<br>"}${j.win ? `${esc(josa(nm[W], "이", "가"))} 유리해요` : T && !q.loc && q.high ? `전고점은 ${esc(josa(nm[T - 1], "이", "가"))} 더 높았어요` : T ? `${q.loc ? "입지는" : q.byAge ? "더 새 집은" : "세대수는"} ${q.loc || !q.byAge ? esc(josa(nm[T - 1], "이", "가")) + (q.loc ? (q.big ? " 앞서요" : " 조금 앞서요") : " 많아요") : `${esc(nm[T - 1])}${batchim(nm[T - 1]) ? "이에요" : "예요"}`}` : "둘이 비슷해요"}</b><p>${line.join("<br>")}</p>` +
      `<div class="cp-e">${j.win ? `${esc(dn)} 매물이 <b>${wonk(Math.round(j.even / 500) * 500)}</b>쯤이면<br>둘이 비슷해져요.` : T ? "아래에서 입지부터 차례로 보세요." : "가격으로는 가리기 어려워요.<br>아래에서 나에게 맞는 집을 골라 보세요."}</div></div>`;
  }
  function order(A, B, j, nm) {
    const X = [A, B], q = steps(A, B, j), n = (k) => esc(nm[k - 1]), J = (k, a, b) => esc(josa(nm[k - 1], a, b)), say = [], P = q.price, L = q.loc, K = q.high, H = q.home, apart = L && P && L !== P, E = edu(A, B);
    const good = q.byAge ? (H && X[H - 1].a[YEAR] >= NEW ? "새 아파트인" : "더 나중에 지은") : "세대수가 많은";
    if (A.a === B.a) return `<h2>어떤 집을 고를까</h2><div class="cp-box cp-ord"><p>같은 단지라 입지는 같아요.<br>동, 층, 수리 상태가 좋은 쪽을 고르세요.</p></div>`;
    if (E) say.push(kid(X[E - 1])[3] >= 0 && kid(X[2 - E])[3] > kid(X[E - 1])[3] + 3 ? `입시 학원은 <b>${J(E, "이", "가")}</b> 훨씬 많아요.<br>가까운 중학교의 특목·자사고 진학은 <b>${J(3 - E, "이", "가")}</b> 더 많아요.` : `학군은 <b>${J(E, "이", "가")}</b> 크게 앞서요.<br>걸어갈 거리에 입시 학원이 훨씬 많아요.`);
    if (q.none) say.push("평당 가격으로는 입지를 가리지 못했어요.<br>직접 가 보고 정하세요.");
    else if (apart) say.push(`입지는 <b>${n(L)}</b>,<br>매물 가격은 <b>${J(P, "이", "가")}</b> 유리해요.`);
    else if (L) say.push(P ? `입지와 가격 모두 <b>${J(L, "이", "가")}</b> 앞서요.` : `${E && E !== L ? `입지는 <b>${J(L, "이", "가")}</b> ${q.big ? "" : "조금 "}앞서고,<br>시세와 비교한 가격은 비슷해요.` : `시세와 비교한 가격은 비슷하니<br>입지가 ${q.big ? "" : "조금 "}앞서는 <b>${J(L, "을", "를")}</b> 먼저 보세요.`}`);
    else if (K) say.push(`입지는 비슷해요.<br>${E ? `학군 말고는 전고점이 더 높았던 <b>${J(K, "이", "가")}</b> 앞서요.` : `그럴 때는 전고점이 더 높았던 <b>${J(K, "을", "를")}</b> 먼저 보세요.`}` + (P && P !== K ? `<br>다만 가격은 ${J(P, "이", "가")} 유리해요.` : ""));
    else if (H) say.push(`${q.pk ? "입지와 전고점이" : "입지는"} 비슷해요.<br>${E ? "학군 말고는" : "그럴 때는"} ${good} <b>${J(H, "이", "가")}</b> 앞서요.` + (P && P !== H ? `<br>다만 가격은 ${J(P, "이", "가")} 유리해요.` : ""));
    else say.push("단지끼리는 비슷해요.<br>이럴 때는 단지보다 <b>동, 층, 수리 상태</b>가 좋은 매물을 고르세요.");
    if (K && (L || q.none)) say.push(K === L && !apart ? `전고점도 ${J(K, "이", "가")} 더 높았어요.` : `${q.none || apart ? "" : "다만 "}전고점은 <b>${J(K, "이", "가")}</b> 더 높았어요.`);
    const low = A.f <= LOW && B.f > 4 ? 1 : B.f <= LOW && A.f > 4 ? 2 : 0;
    if (low && !q.none && L === low && q.big) say.push(`${n(low)} 매물은 ${X[low - 1].f}층이지만, 입지 차이가 커서 볼 만해요.`);
    else if (low && !q.none && !q.big) say.push(`입지 차이가 크지 않으니 ${X[low - 1].f}층보다 ${X[2 - low].f}층 집이 나중에 팔기 쉬워요.`);
    const who = (k, t) => (k ? `${dot(k - 1)}<em>${n(k)}</em>${t ? `<i>${t}</i>` : ""}` : "비슷해요"), row = (i, t, w, s) => `<li><b>${i}</b><strong>${t}</strong><span>${w}</span><small>${s}</small></li>`;
    const st = (x) => (x.a[ST][0] ? `역까지 ${walk(x.a[ST][0][1])}` : "걸어갈 역 없음"), one = (f) => X.map((x, i) => `${dot(i)}${f(x, i)}`).join("<br>");
    const gap = (x, f) => { const d = x.p - f; return Math.abs(d) / f < .01 ? "시세와 비슷한 값" : `시세보다 ${wonk(Math.abs(d))} ${d > 0 ? "비쌈" : "쌈"}`; };
    const pk = q.pk, up = (x) => {
      const t = x.t, r = t[UP] ? t[V] / t[UP] - 1 : 0;
      return t[UP] ? `<b>${won(t[UP])}</b>, 지금은 ${Math.abs(r) < .01 ? "비슷함" : `${Math.round(Math.abs(r) * 100)}% ${r > 0 ? "더 높음" : "낮음"}`}` : x.a[YEAR] >= 2024 ? "그때는 입주 전이라 없음" : "그때 거래가 없음";
    };
    let no = 0;
    return `<h2>${E ? "학군" : "입지"}부터 차례로 보면</h2><div class="cp-box cp-ord"><p>${say.join("</p><p class=cp-lo>")}</p><ol>` +
      (E ? row(++no, "학군", who(E), one((x) => `1km 안 입시 학원 <b>${num(x.a[AC])}곳</b>${kid(x)[3] < 0 ? "" : `<br><span class="cp-fw">가까운 중학교 특목·자사고 진학 ${kid(x)[3]}%</span>`}`)) : "") + row(++no, "입지", q.none ? "알 수 없음" : who(L, L && !q.big ? "조금 앞섬" : ""), one((x) => `${pp(x) ? `평당 ${num(Math.round(pp(x)))}만 원` : "평당 가격 알 수 없음"}, ${st(x)}${few(x) ? `<br><span class="cp-fw">가까이에 다른 큰 단지 ${few(x) === 2 ? "없음" : "적음"}</span>` : ""}`)) +
      row(++no, "전고점", pk ? who(K, K ? "더 높았음" : "") : "비교 못 함", one(up)) +
      row(++no, "집", who(H), one((x) => `${x.a[YEAR]}년 입주${x.a[YEAR] >= NEW ? "(새 아파트)" : ""}, ${num(x.a[HH])}세대`)) +
      row(++no, "매물", who(P), one((x, i) => `${gap(x, i ? j.fb : j.fa)}, ${x.f}층`)) + `</ol></div>`;
  }
  function cautions(A, B, j, nm) {
    const out = [], X = [A, B], r = [A.p / j.fa - 1, B.p / j.fb - 1], d = Math.abs(A.p - B.p);
    const both = (f) => X.map((x, i) => (f(x) ? i : -1)).filter((i) => i >= 0), who = (k) => (k.length === 2 ? "두 집 모두" : `<b>${esc(nm[k[0]])}</b>:`);
    if (d / Math.max(A.p, B.p) > .1) out.push(`두 매물은 값이 ${wonk(d)} 차이 나요. 감당할 수 있는 금액인지부터 보세요.`);
    if (r[0] > .03 && r[1] > .03) out.push("둘 다 시세보다 비싸게 나왔어요. 값을 깎을 수 있는지 먼저 물어보세요.");
    X.forEach((x, i) => {
      const n = `<b>${esc(nm[i])}</b>`, m = x.a[ST][0];
      if (r[i] < -.08) out.push(`${n} 매물은 시세보다 많이 싸요. 수리 상태, 세입자, 층처럼 싼 이유가 있는지 확인하세요.`);
      if (!m || m[1] > 1340) out.push(`${n}: ${m ? `가장 가까운 역까지 ${walk(m[1])} 걸려요` : "걸어갈 만한 역이 없어요"}. 전철로 출퇴근한다면 먼저 따져 보세요.`);
      else if (Math.abs(m[3]) === 2) out.push(`${n}: ${m[3] > 0 ? "역에서 집까지" : "집에서 역까지"} 가파른 오르막이에요. 직접 걸어 보고 결정하세요.`);
      if (few(x) && x.a[0].startsWith("11") && !(i && A.a === B.a)) out.push(`${n}: 가까이에 다른 큰 아파트 단지가 ${few(x) === 2 ? "없어서" : "적어서"}, 부동산 경기가 나쁠 때는 팔기까지 오래 걸릴 수 있어요.`);
      if (x.f <= 2) out.push(`${n}: ${x.f}층은 값이 싼 대신 나중에 팔 때 오래 걸릴 수 있어요.`);
      if (x.a[Y1] < 10 && !(i && A.a === B.a)) out.push(`${n}: 단지 전체에서 1년 동안 ${x.a[Y1]}건만 거래됐어요. 팔고 싶을 때 오래 걸릴 수 있고, 시세도 참고만 하세요.`);
      else if (x.t[C1] < 5 && x.a[Y1] >= 10) out.push(`${n}: 이 평형은 1년 동안 ${x.t[C1]}건만 거래됐어요. 시세는 참고만 하세요.`);
    });
    const two = both((x) => x.t[PY] < 20), three = both((x) => x.t[PY] >= 20 && x.t[M2] < 59), old = both((x) => x.a[YEAR] && x.a[YEAR] < OLDY);
    if (two.length) out.push(`${who(two)} 작은 평형이에요. 방이 두 개는 되는지 확인하세요. 방이 하나면 나중에 팔기 어려워요.`);
    if (three.length) out.push(`${who(three)} 20평대라도 방이 두 개일 수 있어요. 방이 세 개인지 확인하세요.`);
    if (old.length) out.push(`${who(old)} 지은 지 30년이 넘었어요. 재건축을 기대한다면 조합과 시공사가 정해졌는지 먼저 확인하세요.`);
    return out.length ? `<h2>먼저 확인할 점</h2><ul class="cp-chk">${out.map((x) => `<li>${x}</li>`).join("")}</ul>` : "";
  }
  function priceCards(A, B, j, nm) {
    const c = (x, i, f) => {
      const d = x.p - f, s = Math.abs(d) / f < .01;
      return `<div class="cp-box"><div class="cp-nm">${dot(i)}<span>${esc(nm[i])}</span></div><dl><div><dt>매물</dt><dd>${won(x.p)}</dd></div><div><dt>${x.f}층 시세</dt><dd>${won(f)}</dd></div></dl><div class="cp-r">${s ? "시세와 비슷해요" : `${wonk(Math.abs(d))} ${d > 0 ? "비싸요" : "싸요"}`}</div></div>`;
    };
    return `<h2>매물가격 평가</h2><div class="cp-two">${c(A, 0, j.fa)}${c(B, 1, j.fb)}</div>`;
  }
  function chart(A, B, ha, hb, nm) {
    const n = ha.length, W = 366, H = 172, x0 = 32, x1 = 356, yb = 144, yt = 24, tops = [A.t, B.t].map((t) => (t[UP] ? [(Math.floor(t[UPM] / 100) - FROM) * 4 + Math.floor(((t[UPM] % 100) - 1) / 3), t[UP] / 10000] : null)), all = ha.concat(hb).filter(Boolean).map((v) => v / 100).concat(tops.filter(Boolean).map((t) => t[1]));
    if (all.length < 4) return "";
    let lo = Math.min(...all), hi = Math.max(...all), step = [.5, 1, 2, 5, 10, 20].find((s) => (hi - lo) / s <= 4.5) || 40;
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi += step;
    const X = (i) => x0 + (i * (x1 - x0)) / (n - 1), Y = (v) => yb - ((v - lo) * (yb - yt)) / (hi - lo);
    let g = "";
    for (let v = lo; v <= hi + 1e-9; v += step) g += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eceef1"/><text x="${x0 - 5}" y="${Y(v) + 4}" text-anchor="end">${+v.toFixed(1)}억</text>`;
    for (let i = 0; i < n; i += 4) g += `<text x="${X(i)}" y="163" text-anchor="${i ? "middle" : "start"}">${FROM + i / 4}</text>`;
    [[ha, CA], [hb, CB]].forEach(([h, c]) => {
      const p = h.map((v, i) => (v ? [X(i), Y(v / 100)] : null)).filter(Boolean);
      g += `<polyline fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" points="${p.map((q) => q.map((z) => z.toFixed(1)).join(",")).join(" ")}"/>`;
      if (p.length) g += `<circle cx="${p[p.length - 1][0]}" cy="${p[p.length - 1][1]}" r="4" fill="${c}" stroke="#fff" stroke-width="2"/>`;
    });
    tops.forEach((t, i) => {  // 전고점: 흰 동그라미와 값. 둘이 가까우면 낮은 쪽 값은 옆에 적는다
      if (!t) return;
      const o = tops[1 - i], x = X(t[0]), y = Y(t[1]), low = o && Math.abs(X(o[0]) - x) < 44 && (t[1] < o[1] || (t[1] === o[1] && i)), apart = low && Math.abs(Y(o[1]) - y) >= 30, left = low && !apart && t[0] < o[0] && x > 80, under = low && (apart || (t[0] < o[0] && !left));
      g += `<circle cx="${x}" cy="${y}" r="4.5" fill="#fff" stroke="${i ? CB : CA}" stroke-width="2.5"/><text class="cp-pk" x="${under || !low ? x : left ? x - 8 : x + 8}" y="${under ? y + 18 : low ? y + 4 : y - 9}" text-anchor="${under || !low ? "middle" : left ? "end" : "start"}">${+t[1].toFixed(t[1] < 10 ? 2 : 1)}억</text>`;
    });
    const u = usual(ha, hb), now = A.p / B.p - 1, pr = (v) => (Math.abs(v) < .01 ? "거의 같았어요" : `${esc(josa(nm[0], "이", "가"))} <b>${Math.round(Math.abs(v) * 100)}% ${v > 0 ? "비쌌어요" : "쌌어요"}</b>`);
    const same = Math.abs(now) < .01 ? "거의 같아요" : `${esc(josa(nm[0], "이", "가"))} <b>${Math.round(Math.abs(now) * 100)}% ${now > 0 ? "비싸요" : "싸요"}</b>`;
    return `<h2>두 집의 가격 흐름</h2><div class="cp-box"><div class="cp-lg"><span>${dot(0)}${esc(nm[0])}</span><span>${dot(1)}${esc(nm[1])}</span>${tops.some(Boolean) ? '<span><i class="cp-dot cp-o"></i>전고점</span>' : ""}</div>` +
      `<svg id="cp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${FROM}년부터 두 단지의 분기별 실거래 중간값">${g}<line id="cp-x" y1="${yt}" y2="${yb}" stroke="#9ca3af" stroke-dasharray="3 3" visibility="hidden"/></svg>` +
      `<p class="cp-tip" id="cp-tip">그래프를 누르면 그때 가격이 나와요.</p>` +
      `<p class="cp-u">${u === null ? "거래가 적어 평소 차이는 구하지 못했어요." : `최근 3년 평균: ${pr(u)}`}<br>지금 이 매물: ${same}</p><p class="cp-s">벌어진 차이가 꼭 예전으로 돌아가지는 않으니 참고로만 보세요.</p></div>`;
  }
  function bindChart(ha, hb, nm) {
    const s = $("cp-svg");
    if (!s) return;
    const n = ha.length, mv = (ev) => {
      const r = s.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((((ev.clientX - r.left) / r.width) * 366 - 32) / 324) * (n - 1))));
      const x = 32 + (i * 324) / (n - 1), v = (h) => (h[i] ? won(h[i] * 100) : "거래 없음");
      $("cp-x").setAttribute("x1", x); $("cp-x").setAttribute("x2", x); $("cp-x").setAttribute("visibility", "visible");
      $("cp-tip").innerHTML = `<b>${FROM + Math.floor(i / 4)}년 ${(i % 4) + 1}분기</b> · ${dot(0)}${v(ha)} · ${dot(1)}${v(hb)}`;
    };
    s.addEventListener("pointermove", mv); s.addEventListener("pointerdown", mv);
  }
  function people(A, B, nm) {
    const X = [A, B], a = (f) => [f(A), f(B)], rows = [];
    const add = (w, t, sub, tie, tieName) => {
      const l = lead(w, A, B), i = l > 0 ? 0 : 1;
      rows.push([w, `<div class="cp-who${want === w ? " on" : ""}"><b>${t}</b><span>${l ? `${dot(i)}<em>${esc(nm[i])}</em>` : tieName || "비슷해요"}</span><small>${l ? sub(i, 1 - i) : tie}</small></div>`]);
    };
    const yr = a((x) => x.a[YEAR]), ac = a((x) => x.a[AC]), y1 = a((x) => x.a[Y1]), nb = a((x) => Math.round(pp(x))), py = a((x) => x.t[PY]);
    const st = (x) => (x.a[ST][0] ? `${esc(x.a[ST][0][0])}까지 ${walk(x.a[ST][0][1])}${sl(x) ? `(${SLOPE[sl(x)]})` : ""}` : "걸어갈 역 없음"), ln = (x) => (x.a[ST][0] ? esc(x.a[ST][0][0]) + (x.a[ST][0][2].length ? ` ${esc(x.a[ST][0][2].join("·"))}` : "") + (sl(x) ? `(${SLOPE[sl(x)]})` : "") : "역 없음");
    const o = (i) => esc(josa(nm[i], "은", "는"));
    if (A.a[S] !== B.a[S]) {
      add("fresh", "새 아파트가 좋다면", (i, k) => `${yr[i]}년 입주, ${esc(nm[k])}보다 ${yr[i] - yr[k]}년 새 집`, `${yr[0] >= NEW && yr[1] >= NEW ? "둘 다 10년 안 된 새 아파트예요" : "입주 시기가 비슷해요"} (${yr[0]}년, ${yr[1]}년)`);
      add("school", "학군이 중요하다면", (i, k) => ac[i] > ac[k] ? `1km 안 입시 학원 ${num(ac[i])}곳, ${o(k)} ${num(ac[k])}곳` : `가까운 중학교의 특목·자사고 진학 ${kid(X[i])[3]}%, ${o(k)} ${kid(X[k])[3]}%`, `1km 안 입시 학원과 가까운 중학교를 함께 보면 비슷해요 (학원 ${num(ac[0])}곳, ${num(ac[1])}곳)`);
      const el = (x) => `${esc(kid(x)[0])} 약 ${kid(x)[1]}분${kid(x)[2] ? "(큰길 건넘)" : ""}`;
      if (kid(A)[0] && kid(B)[0]) add("kid", "초등학생 아이가 있다면", (i, k) => `${el(X[i])}, ${o(k)} ${el(X[k])}`, `학교 가는 길이 비슷해요. ${o(0)} ${el(A)}, ${o(1)} ${el(B)}`);
      add("commute", "출퇴근이 중요하다면", (i, k) => `${st(X[i])}, ${o(k)} ${st(X[k])}`, !A.a[ST][0] && !B.a[ST][0] ? "둘 다 걸어갈 만한 역이 없어요" : sl(A) !== sl(B) && Math.abs(min(A.a[ST][0][1]) - min(B.a[ST][0][1])) > 1 ? `경사까지 따지면 비슷해요. ${o(0)} ${st(A)}, ${o(1)} ${st(B)}` : `역까지 걷는 시간은 비슷해요. ${o(0)} ${ln(A)}, ${o(1)} ${ln(B)}`, A.a[ST][0] || B.a[ST][0] ? "노선 보고 결정" : "비슷해요");
      const hard = a(few), why = (f) => `가까이에 다른 큰 단지가 ${f === 2 ? "없어서" : "적어서"}<br>나중에 팔기 어려운 편이에요.`, one = hard[0] ? 0 : 1, both = hard[0] && hard[1] ? `둘 다 ${why(Math.min(...hard))}<br>` : "";
      add("sell", "나중에 팔기 쉬운 집이라면", (i, k) => `${both || (hard[k] ? `${o(k)} ${why(hard[k])}<br>` : "")}1년 동안 ${num(y1[i])}건 거래, ${o(k)} ${num(y1[k])}건`,
        !both && (hard[0] || hard[1]) ? `${o(one)} 거래가 더 많지만 (${num(y1[one])}건, ${num(y1[1 - one])}건)<br>${why(hard[one])}` : `${both}${y1[0] >= ENOUGH && y1[1] >= ENOUGH ? "둘 다 거래가 충분해요" : "1년 거래가 비슷해요"} (${num(y1[0])}건, ${num(y1[1])}건)`);
      if (want === "long" && nb[0] && nb[1]) add("long", "오래 살 집이라면", () => "평당 가격과 역까지 거리를 함께 봤어요", `입지가 비슷해요 (평당 ${num(nb[0])}만 원, ${num(nb[1])}만 원)`);
    }
    if (py[0] !== py[1]) add("wide", "넓은 집이 좋다면", (i, k) => `${py[i]}평, ${o(k)} ${py[k]}평`, `넓이가 비슷해요 (${py[0]}평, ${py[1]}평)`);
    rows.sort((x, y) => (y[0] === want) - (x[0] === want));
    return rows.length ? `<h2>이런 분께는 이 집</h2>${rows.map((r) => r[1]).join("")}` : "";
  }
  function table(A, B, nm) {
    const row = (t, a, b, l) => `<tr><th scope="row">${t}</th><td${l > 0 ? " class=cp-b" : ""}>${a}</td><td${l < 0 ? " class=cp-b" : ""}>${b}</td></tr>`;
    const el = (x) => (kid(x)[0] ? `${esc(kid(x)[0])}<br>걸어서 약 ${kid(x)[1]}분<br><small>${kid(x)[2] ? "큰길 건넘" : "큰길 안 건넘"}</small>` : "-"), mr = (x) => (kid(x)[3] < 0 ? "-" : kid(x)[3] + "%");
    const s = (x) => (x.a[ST][0] ? `${esc(x.a[ST][0][0])}<br>${walk(x.a[ST][0][1])}<br><small>${dist(x.a[ST][0][1])}</small>` : "걸어갈 역 없음"), j = (x) => (x.t[JN] ? won(x.t[JN]) : "거래 적음"), h = Math.log(A.a[HH] / B.a[HH]);
    return `<h2>한눈에 비교</h2><table class="cp-tb"><thead><tr><td></td><th scope="col">${esc(nm[0])}</th><th scope="col">${esc(nm[1])}</th></tr></thead><tbody>` +
      row("평형", `${A.t[PY]}평`, `${B.t[PY]}평`, 0) + row("입주", `${A.a[YEAR]}년`, `${B.a[YEAR]}년`, lead("fresh", A, B)) + row("세대수", num(A.a[HH]), num(B.a[HH]), Math.abs(h) > .4 ? h : 0) +
      row("가까운 역", s(A), s(B), Math.abs(far(A) - far(B)) < 200 ? 0 : far(A) < far(B) ? 1 : -1) + row("역에서 집까지", A.a[ST][0] ? SLOPE[sl(A)] : "-", B.a[ST][0] ? SLOPE[sl(B)] : "-", A.a[ST][0] && B.a[ST][0] && !sl(A) !== !sl(B) ? (sl(A) ? -1 : 1) : 0) + row("1km 안<br>입시 학원", `${num(A.a[AC])}곳`, `${num(B.a[AC])}곳`, Math.abs(Math.log((A.a[AC] + 10) / (B.a[AC] + 10))) < .2 ? 0 : A.a[AC] - B.a[AC]) +
      row("배정 초등학교", el(A), el(B), lead("kid", A, B)) + row("특목·자사고<br>진학", mr(A), mr(B), kid(A)[3] < 0 || kid(B)[3] < 0 || Math.abs(kid(A)[3] - kid(B)[3]) < 3 ? 0 : kid(A)[3] - kid(B)[3]) +
      row("1년 거래", `${num(A.a[Y1])}건`, `${num(B.a[Y1])}건`, Math.abs(trade(A, B)) < WANT.sell.min ? 0 : trade(A, B)) + row("전고점", A.t[UP] ? won(A.t[UP]) : "-", B.t[UP] ? won(B.t[UP]) : "-", (q => (q === 1 ? 1 : q === 2 ? -1 : 0))(steps(A, B, {}).high)) + row("최고가", won(A.t[PEAK]), won(B.t[PEAK]), 0) + row("전세", j(A), j(B), 0) +
      `</tbody></table><p class="cp-s">고른 평형의 값이에요. 전고점은 2021~2023년, 최고가는 2021년 이후 가장 비싼 거래, 전세는 최근 6개월 새 계약의 중간값이에요.</p>`;
  }
  function also(A, B, j) {
    const o = others(data.a, A, B, j, want);
    if (!o.list.length) return "";
    const sub = (x) => ({school: `입시 학원 ${num(x.a[AC])}곳`, fresh: `${x.a[YEAR]}년 입주`, sell: `1년 거래 ${num(x.a[Y1])}건`, long: `평당 ${num(Math.round(pp(x)))}만 원`, wide: `${x.t[PY]}평`}[want] || (x.a[ST][0] ? `${x.a[ST][0][0]} ${walk(x.a[ST][0][1])}${sl(x) ? `, ${SLOPE[sl(x)]}` : ""}` : ""));
    return `<h2>이 가격이면 이곳도</h2><p class="cp-sub">${o.what}</p>` + o.list.map((x) => `<a class="cp-al" href="/apt/${esc(x.a[S])}/#m${x.t[M2]}"><span><b>${esc(x.a[N])}</b><small>${esc(place(x.a))} · ${esc(sub(x))}</small></span><strong>${won(x.t[V])}</strong></a>`).join("");
  }
  function labels(A, B) {
    if (A.a[S] !== B.a[S]) return [A.a[N], B.a[N]];
    return A.t === B.t ? (A.f === B.f ? ["첫 번째 집", "두 번째 집"] : [`${A.f}층 집`, `${B.f}층 집`]) : [`${A.t[PY]}평`, `${B.t[PY]}평`];
  }
  const series = (a) => (hist[a[S].slice(0, 5)] = hist[a[S].slice(0, 5)] || fetch(`/data/compare/${a[S].slice(0, 5)}.json?v=9`).then((r) => r.json()));
  async function run(scroll) {
    msg("");
    try { await load(); } catch (e) { return; }
    const A = read(0), B = A && read(1);
    if (!B) return;
    const j = judge(A, B, want, data.f), nm = labels(A, B), same = A.a === B.a && A.t === B.t;
    let ha = [], hb = [];
    if (!same) try { ha = (await series(A.a))[A.a[S]][A.t[PY]]; hb = (await series(B.a))[B.a[S]][B.t[PY]]; } catch (e) { ha = hb = []; }
    const code = (x) => [x.a[S], x.t[PY], x.f, x.p].join("_");
    history.replaceState(null, "", `?a=${code(A)}&b=${code(B)}${want ? "&w=" + want : ""}`);
    $("cp-out").innerHTML = `<h2 class="cp-h">비교 결과</h2><p class="cp-sub">${A.t[PY] === B.t[PY] ? A.t[PY] + "평" : `${A.t[PY]}평과 ${B.t[PY]}평`} · 시세는 최근 실거래로 계산</p>` +
      verdict(A, B, j, nm) + order(A, B, j, nm) + priceCards(A, B, j, nm) + cautions(A, B, j, nm) + (same || !ha.length ? "" : chart(A, B, ha, hb, nm)) + people(A, B, nm) + table(A, B, nm) + also(A, B, j) +
      `<p class="cp-s">실거래로 계산한 참고 자료예요. 조망, 수리 상태, 동 위치, 주변 재개발은 들어 있지 않으니 직접 보고 결정하세요.</p>`;
    bindChart(ha, hb, nm);
    if (scroll) $("cp-out").scrollIntoView({behavior: "smooth", block: "start"});
  }
  const setWant = (w) => { want = w; box.querySelectorAll("[data-w]").forEach((b) => { b.classList.toggle("on", b.dataset.w === w); b.setAttribute("aria-pressed", b.dataset.w === w); }); };
  function fill(i, seq, py, f, p) {
    if (!by[seq]) return false;
    el(i, "f").value = f; el(i, "p").value = +(p / 10000).toFixed(4);
    setApt(i, by[seq], +py);
    return true;
  }
  attach(0); attach(1);
  box.querySelectorAll("[data-w]").forEach((b) => b.addEventListener("click", () => { setWant(want === b.dataset.w ? "" : b.dataset.w); if ($("cp-out").innerHTML) run(false); }));
  $("cp-form").addEventListener("submit", (ev) => { ev.preventDefault(); if (document.activeElement) document.activeElement.blur(); run(true); });
  $("cp-ex").addEventListener("click", () => load().then(() => { fill(0, "11290-4786", 24, 15, 158000); fill(1, "11500-477", 24, 8, 149000); run(true); }, () => {}));
  const u = new URLSearchParams(location.search), pa = (u.get("a") || "").split("_"), pb = (u.get("b") || "").split("_");
  if (u.get("w") !== "kid" && WANT[u.get("w")]) setWant(u.get("w"));
  if (pa.length === 4 && pb.length === 4) load().then(() => { const ok = fill(0, ...pa), ok2 = fill(1, ...pb); if (ok && ok2) run(false); else msg("주소에 적힌 단지를 찾지 못했어요. 단지를 다시 골라 주세요."); }, () => {});
  else if (pa[0]) load().then(() => { if (by[pa[0]]) setApt(0, by[pa[0]], +pa[1]); }, () => {});
})();

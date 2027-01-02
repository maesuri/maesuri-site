const UPDATED = "2027-01-02";
(function () {
  // 지도 칸이 화면 가까이 오면 그때 카카오맵 SDK를 불러온다(페이지 첫 로딩에는 영향 없음).
  const el = document.getElementById("amap");
  if (!el || !("IntersectionObserver" in window)) return;
  function draw() {
    const p = new kakao.maps.LatLng(+el.dataset.lat, +el.dataset.lng);
    const map = new kakao.maps.Map(el, {center: p, level: 4});
    map.setZoomable(false);  // 페이지 스크롤이 지도 확대로 바뀌지 않게
    if (matchMedia("(pointer: coarse)").matches) {
      // 터치 화면: 처음엔 손가락 스크롤이 지도에 갇히지 않게 고정. 한 번 누르면 끌기·두 손가락 확대가 켜진다(아파트 월드컵 지도와 같은 방식).
      map.setDraggable(false);
      const cover = document.createElement("button");
      cover.type = "button";
      cover.className = "wc-kcover";
      cover.style.right = "48px";  // 오른쪽 확대·축소 버튼은 가리지 않게
      cover.innerHTML = '<span style="font-size:13px;padding:5px 11px">눌러서 지도 움직이기</span>';
      cover.addEventListener("click", () => { map.setDraggable(true); map.setZoomable(true); cover.remove(); });
      el.appendChild(cover);
    }
    map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
    new kakao.maps.Marker({map: map, position: p});
    const tag = document.createElement("div");
    tag.className = "amap-tag"; tag.textContent = el.dataset.name;
    new kakao.maps.CustomOverlay({map: map, position: p, content: tag, yAnchor: 2.6});
  }
  new IntersectionObserver((ents, obs) => {
    if (!ents.some((x) => x.isIntersecting)) return;
    obs.disconnect();
    const s = document.createElement("script");
    s.src = "https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=4b72f88464c8106efa1fba52716f2858";
    s.onload = () => kakao.maps.load(draw);
    s.onerror = () => { el.innerHTML = '<p class="muted sm">지도를 불러오지 못했습니다. 위의 지도 링크를 이용해 주세요.</p>'; };
    document.head.appendChild(s);
  }, {rootMargin: "300px"}).observe(el);
})();
(function () {
  const tabs = document.querySelectorAll(".atab"), panels = document.querySelectorAll(".apanel");
  function show(i) {
    tabs.forEach((t) => t.classList.toggle("on", t.dataset.a === i));
    panels.forEach((p) => { p.hidden = p.dataset.a !== i; });
  }
  document.querySelectorAll(".morebtn").forEach((b) => b.addEventListener("click", () => {
    b.closest("table").querySelector("tbody.more").hidden = false; b.closest("tfoot").remove(); }));
  tabs.forEach((t) => t.addEventListener("click", () => { show(t.dataset.a); history.replaceState(null, "", "#a" + t.dataset.a); }));
  // 처음 열 평형: #a순번(평형을 누른 뒤의 주소, 관심 단지) 또는 #m전용면적(검색·순위 같은 목록에서 온 링크). 없으면 가장 많이 거래된 평형
  const h = location.hash.match(/^#([am])(\d+(?:\.\d+)?)$/);
  const size = (v) => { const f = Math.floor(v), d = v - f; return d > .5 || (d === .5 && f % 2) ? f + 1 : f; };  // 평형을 묶은 build.py 의 round() 와 같은 반올림
  const first = h && [...tabs].find((t) => (h[1] === "a" ? t.dataset.a === h[2] : size(parseFloat(t.textContent)) === size(+h[2])));
  show((first || document.querySelector(".atab.on")).dataset.a);
  document.querySelectorAll(".tt div s").forEach((x) => { x.title = "층·동·특수 사정 차이일 수 있음"; });
  const upd = document.getElementById("upd");
  if (upd) upd.textContent = UPDATED;

  // 그래프: 가장 가까운 점의 날짜·층·가격. 마우스는 올리면, 터치는 누르거나 좌우로 밀면 보인다.
  // 설명 자료(data-v, data-s)는 넓은 그림에만 있고, 좁은(모바일) 그림의 점은 순서가 같아 그대로 쓴다.
  const won = (v) => { const eok = Math.floor(v / 10000), man = v % 10000;
    return eok ? eok + "억" + (man ? " " + man.toLocaleString() : "") : man.toLocaleString() + "만"; };
  const xy = (svg) => [...svg.querySelectorAll(".pt")].map((p) => p.getAttribute("points").split(" ").map((a) => a.split(",").map(Number)));
  document.querySelectorAll("svg.pc[data-s]").forEach((wide) => {
    const box = wide.parentElement;
    let info, tip, ring, down = null;
    function load() {
      const [d0, span] = wide.dataset.s.split(","), t0 = Date.parse(d0), W = wide.viewBox.baseVal.width, pts = xy(wide);
      info = [...wide.querySelectorAll(".pt")].map((p, g) => p.dataset.v.split(" ").map((v, i) => {
        const [fl, price, k] = v.split(","), dj = p.classList.contains("dj");  // k: 입(주권) | 분(양권)
        const kind = [k && {"입": "입주권", "분": "분양권"}[k], dj && "직거래"].filter(Boolean).join(" ");
        const day = new Date(t0 + Math.round((pts[g][i][0] - 50) * span / (W - 60)) * 864e5).toISOString().slice(2, 10).replace(/-/g, ".");
        return {c: p.getAttribute("class").slice(2), t: day + (fl ? " · " + fl + "층" : "") + " · " + won(+price) + (kind ? " (" + kind + ")" : "")};
      }));
      tip = document.createElement("div"); tip.className = "ptip"; tip.hidden = true; box.appendChild(tip);
      ring = document.createElementNS("http://www.w3.org/2000/svg", "circle"); ring.setAttribute("r", 6);
    }
    function hide() { if (tip) { tip.hidden = true; ring.remove(); } }
    function show(ev, reach) {  // reach: 화면에서 몇 px 안의 점까지 잡을지
      const svg = [...box.querySelectorAll("svg.pc")].find((x) => x.getClientRects().length);
      if (!svg) return;
      if (!info) load();
      const r = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / r.width;
      const mx = (ev.clientX - r.left) * k, my = (ev.clientY - r.top) * k, pts = xy(svg);
      let best = null, bd = (reach * k) ** 2;
      info.forEach((g, a) => g.forEach((d, i) => {
        const [x, y] = pts[a][i], q = (x - mx) ** 2 + (y - my) ** 2;
        if (q <= bd) { bd = q; best = {x, y, d}; }
      }));
      if (!best) return hide();
      ring.setAttribute("class", "dt" + best.d.c); ring.setAttribute("cx", best.x); ring.setAttribute("cy", best.y); svg.appendChild(ring);
      tip.textContent = best.d.t; tip.hidden = false;
      const b = box.getBoundingClientRect();
      tip.style.left = Math.max(4, Math.min(b.width - tip.offsetWidth - 4, r.left - b.left + best.x / k - tip.offsetWidth / 2)) + "px";
      tip.style.top = (r.top - b.top + best.y / k - tip.offsetHeight - (reach > 10 ? 16 : 10)) + "px";
    }
    box.style.touchAction = "pan-y pinch-zoom";  // 위아래는 페이지 스크롤, 좌우는 점 훑어보기
    box.addEventListener("pointerdown", (ev) => { down = [ev.clientX, ev.clientY]; });
    box.addEventListener("pointermove", (ev) => {
      if (ev.pointerType === "mouse") return show(ev, 8);
      if (down && Math.abs(ev.clientX - down[0]) > Math.max(6, Math.abs(ev.clientY - down[1]))) show(ev, 40);
    });
    box.addEventListener("click", (ev) => show(ev, 28));
    box.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") hide(); });
    document.addEventListener("pointerdown", (ev) => { if (!box.contains(ev.target)) hide(); });
    // 그래프 아래 설명을 줄로 나눈다: 매매 / 전세(초록선) / 사용 방법. (HTML을 고치면 단지 페이지 1만 개가 다시 배포돼서 여기서 한다)
    const cap = box.querySelector("p"), jl = cap.querySelector(".jl"), last = cap.lastChild;
    const [desc, how] = last.textContent.split(" · 점에 ");
    cap.style.lineHeight = "1.9";
    if (jl) { jl.before(document.createElement("br")); jl.style.marginLeft = 0; }
    if (how) {
      last.textContent = desc;
      cap.append(document.createElement("br"), matchMedia("(hover: none)").matches ? how.replace("마우스를 올리면", "점을 누르면") : "점에 " + how);
    }
  });
})();
// 관심 단지. 단지 페이지(☆ 버튼)와 홈(목록)이 함께 쓴다.
// 담은 목록은 이 브라우저(localStorage)에만 저장하고 어디로도 보내지 않는다.
//   fav     = [[단지 번호, 이름, 평형(전용면적을 반올림한 수)], …]
//   favSeen = {d: 마지막으로 홈을 본 자료 날짜, a: {단지: 그 전에 본 거래}, b: {단지: 이번에 본 거래}}
// 목록 링크는 /#f=단지번호.평형,단지번호.평형 (# 뒤의 글자는 서버로 가지 않는다).
(function () {
  const MAX = 50, SHOW = 10, SEQ = /^\d{5}-\d+$/;
  const box = document.getElementById("fav"), h1 = document.querySelector("main > h1");
  const date = box ? box.dataset.d : typeof UPDATED === "undefined" ? "" : UPDATED;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const list = () => { const v = read("fav", []); return Array.isArray(v) ? v.filter((x) => Array.isArray(x) && SEQ.test(x[0])) : []; };
  const won = (v) => { const a = Math.floor(v / 1e4), b = v % 1e4; return a ? a + "억" + (b ? " " + b.toLocaleString() : "") : b.toLocaleString() + "만"; };
  const keys = (s) => s.match(/.{4}/g) || [];
  const size = (a) => { const n = Math.round(a); return a % 1 === 0.5 && n % 2 ? n - 1 : n; };  // 단지 페이지의 평형 묶음과 같은 반올림(0.5는 짝수 쪽)
  const pick = (v, k) => { const i = v[2].findIndex((g) => size(g[0]) === k); return i < 0 ? v[1] : i; };  // 고른 평형이 없으면 가장 많이 거래된 평형
  const marks = (v) => v[2].map((g) => g[6]).join("");

  const css = document.createElement("style");
  css.textContent = `
.h1r{display:flex;align-items:flex-start;gap:12px}.h1r h1{flex:0 1 auto}
.favb{flex:none;margin-top:10px;border:1.5px solid #d5dae2;background:#fff;border-radius:22px;padding:5px 13px 5px 10px;font:inherit;font-size:14.5px;line-height:1.5;font-weight:700;color:#4b5563;white-space:nowrap;cursor:pointer}
.favb i{font-style:normal;font-size:18px;line-height:1;margin-right:4px;vertical-align:-1px;color:#9ca3af}.favb.on{border-color:#f5b93a;background:#fff8e6;color:#8a5a00}.favb.on i{color:#f5a70a}
@media(max-width:700px){.h1r h1{flex:1}}
.fav{border:1px solid #cfdef7;background:#f5f9ff;border-radius:14px;padding:14px 14px 6px;margin:16px 0}.fav h2{display:flex;align-items:baseline;gap:8px;margin:0 0 4px;font-size:18px}.fav h2 small{font-size:14px;font-weight:500;color:var(--sub)}
.fav ul{list-style:none;margin:0;padding:0}.fav li{display:flex;align-items:center;gap:8px;margin:0;padding:9px 0;border-top:1px solid #e1eafa}.fav li[hidden]{display:none}.fav li a{color:inherit}.fav .w{flex:1;min-width:0;line-height:1.45}
.fav .st{border:0;background:none;color:#f5a70a;font-size:22px;line-height:1;padding:8px 4px;margin:-6px 0;cursor:pointer}
.fav .n{display:flex;align-items:center;gap:2px 6px;flex-wrap:wrap}.fav .n b{font-size:16px;letter-spacing:-.3px}.fav .n i{font-style:normal;font-size:12px;font-weight:700;color:#fff;background:#d9480f;border-radius:20px;padding:1px 8px;white-space:nowrap}.fav .m{display:block;min-height:1.45em;font-size:13.5px;color:var(--sub)}
.fav label{position:relative;display:inline-block;color:#374151;font-weight:600}.fav label::after{content:"";display:inline-block;margin:0 1px 2px 4px;border:4px solid transparent;border-top-color:currentColor;border-bottom:0}.fav select{position:absolute;top:-4px;left:-8px;width:calc(100% + 16px);height:calc(100% + 14px);opacity:0;font-size:16px;cursor:pointer}.fav label:focus-within{outline:2px solid var(--brand);outline-offset:2px;border-radius:4px}
.fav .p{text-align:right;line-height:1.45;white-space:nowrap}.fav .p b{display:block;min-height:1.45em;font-size:16px}.fav .p span{display:block;min-height:1.45em;font-size:13px}.fav .p .ze{color:var(--sub)}
.fav .favl{display:block;width:100%;border:0;border-top:1px solid #e1eafa;background:none;font:inherit;font-size:14.5px;font-weight:600;color:var(--brand);padding:11px 0 9px;cursor:pointer}
.fav.ask{padding:16px}.fav.ask h2{font-size:19px;margin-bottom:8px}.fav.ask p{margin:0 0 12px;font-size:15px;line-height:1.7}.fav.ask p span{display:inline-block}.fav.ask div{display:grid;grid-template-columns:1.6fr 1fr;gap:8px;max-width:420px}
.fav.ask .btn{padding:12px;border-radius:12px}.btn.fg{border-color:#e6ebf3;background:#e6ebf3;color:#374151}
.favt{position:fixed;z-index:60;left:14px;right:14px;bottom:calc(16px + env(safe-area-inset-bottom));max-width:480px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;background:#1f2937;color:#fff;border-radius:12px;padding:12px 16px;font-size:15px;box-shadow:0 6px 20px #0003}
.favt a,.favt button{border:0;background:none;padding:0;font:inherit;font-weight:700;color:#8fc0ff;white-space:nowrap;cursor:pointer}
.favd{position:fixed;z-index:70;inset:0;background:#0f172a80;display:flex;align-items:flex-end;justify-content:center}.favd>div{width:100%;max-width:480px;background:#fff;border-radius:20px 20px 0 0;padding:20px 20px calc(22px + env(safe-area-inset-bottom))}
.favd h3{margin:0 0 6px;font-size:19px}.favd p{margin:0 0 14px;font-size:15px;color:#4b5563;line-height:1.55;word-break:keep-all}.favd .btn{display:block;width:100%;padding:13px;font-size:16px;border-radius:12px;margin-top:8px}
@media(min-width:701px){.favd{align-items:center}.favd>div{border-radius:20px;padding-bottom:22px}}`;
  document.head.append(css);

  let timer;
  function toast(text, label, act) {  // act: 이동할 주소 또는 누르면 할 일
    document.querySelectorAll(".favt").forEach((x) => x.remove());
    const t = document.createElement("div"), b = label && document.createElement(typeof act === "string" ? "a" : "button");
    t.className = "favt";
    t.setAttribute("role", "status");
    t.innerHTML = `<span>${esc(text)}</span>`;
    if (b) {
      b.textContent = label;
      if (typeof act === "string") b.href = act; else b.onclick = () => { t.remove(); act(); };
      t.append(b);
    }
    document.body.append(t);
    clearTimeout(timer);
    timer = setTimeout(() => t.remove(), 5000);
  }

  // 구별 자료: {단지 번호: [이름, 가장 많이 거래된 평형의 순서, [[전용면적, 평, 층, 가격, 계약일, 직전 대비 금액, 최근 거래 표시, 종류], …]] | 합쳐진 단지의 새 번호}
  // 평형 순서는 단지 페이지의 평형 단추(#a0, #a1 …)와 같다.
  const files = {};
  const load = (c) => files[c] = files[c] || fetch(`/data/fav/${c}.json?d=${date}&v=2`).then((r) => r.ok ? r.json() : {}).catch(() => { delete files[c]; return null; });
  async function info(seqs) {  // → {물어본 번호: {s: 지금 번호, v: 자료 | null}}
    const out = {};
    await Promise.all(seqs.map(async (q) => {
      let s = q, d = await load(s.slice(0, 5));
      if (d && typeof d[s] === "string") { s = d[s]; d = await load(s.slice(0, 5)); }
      out[q] = {s, v: d && d[s] || null};
    }));
    return out;
  }

  // ---------------------------------------------------------------- 단지 페이지: ☆ 버튼
  const here = (location.pathname.match(/^\/apt\/(\d{5}-\d+)\//) || [])[1];
  if (here && h1) {
    const name = h1.textContent.replace(/ 실거래가$/, ""), row = document.createElement("div"), b = document.createElement("button");
    const has = () => list().some((x) => x[0] === here);
    const draw = () => {
      const on = has();
      b.className = "favb" + (on ? " on" : "");
      b.innerHTML = `<i>${on ? "★" : "☆"}</i>관심`;
      b.setAttribute("aria-pressed", on);
      b.setAttribute("aria-label", on ? "관심 단지에서 빼기" : "관심 단지에 담기");
    };
    b.type = "button";
    row.className = "h1r";
    h1.before(row);
    row.append(h1, b);
    draw();
    addEventListener("pageshow", draw);
    b.onclick = () => {
      const l = list(), on = has();
      if (!on && l.length >= MAX) return toast(`관심 단지는 ${MAX}곳까지 담을 수 있습니다`, "홈에서 보기", "/");
      const tab = document.querySelector(".atab.on");  // 보고 있던 평형으로 담는다
      if (!save("fav", on ? l.filter((x) => x[0] !== here) : l.concat([[here, name].concat(tab ? size(parseFloat(tab.textContent)) : [])]))) return toast("이 브라우저에서는 저장할 수 없습니다");
      draw();
      toast(on ? "관심 단지에서 뺐습니다" : "관심 단지에 담았습니다" + (tab ? " · " + tab.querySelector("span").textContent.split(" · ")[0] : ""), on ? "" : "홈에서 보기", "/");
      if (!on) info([here]).then((r) => {  // 지금 있는 거래는 이미 본 것으로 적어 둔다
        const v = r[here].v, s = read("favSeen", {});
        if (v) save("favSeen", {d: s.d, a: {...s.a, [here]: marks(v)}, b: {...s.b, [here]: marks(v)}});
      });
    };
  }
  if (!box) return;

  // ---------------------------------------------------------------- 홈: 목록
  let got = {}, seen = {}, open = false;
  const now = (x) => { const v = (got[x[0]] || {}).v; return v ? v[2][pick(v, x[2])] : null; };  // 고른 평형의 자료
  const fresh = (x) => {  // 고른 평형의 새 거래 수
    const g = now(x), was = new Set(keys(seen[x[0]] || ""));
    return g && seen[x[0]] !== undefined ? keys(g[6]).filter((k) => !was.has(k)).length : 0;
  };
  const rowHtml = (x, i) => {
    const v = (got[x[0]] || {}).v, g = now(x), n = fresh(x), href = `/apt/${esc(x[0])}/${g ? "#a" + pick(v, x[2]) : ""}`;
    const diff = !g || g[5] === null ? "<span></span>" : g[5] ? `<span class="${g[5] > 0 ? "up" : "down"}">${g[5] > 0 ? "▲" : "▼"} ${won(Math.abs(g[5]))}</span>` : '<span class="ze">직전과 같음</span>';
    const old = g && g[4] < date.slice(0, 4) - 1 + date.slice(4);  // 1년 넘은 거래는 연도까지 적는다
    const sub = !g ? [] : [g[2] === null ? "" : g[2] + "층", old ? g[4].slice(2).replace(/-/g, ".") : +g[4].slice(5, 7) + "." + +g[4].slice(8), g[7]].filter(Boolean);
    const py = !g ? "" : v[2].length < 2 ? g[1] + "평" : `<label>${g[1]}평<select data-p="${esc(x[0])}" aria-label="${esc(x[1])} 평형 고르기">` +
      v[2].map((y) => `<option value="${size(y[0])}"${y === g ? " selected" : ""}>${y[1]}평 (전용 ${y[0]}㎡)</option>`).join("") + "</select></label>";
    return `<li${!open && i >= SHOW ? " hidden" : ""}><button type="button" class="st" data-s="${esc(x[0])}" aria-label="${esc(x[1])} 관심 단지에서 빼기">★</button>` +
      `<div class="w"><a class="n" href="${href}"><b>${esc(x[1])}</b>${n ? `<i>새 거래 ${n}</i>` : ""}</a><span class="m">${[py].concat(sub.map(esc)).join(" · ")}</span></div>` +
      `<a class="p" href="${href}"><b>${g ? won(g[3]) : ""}</b>${diff}</a></li>`;
  };
  function draw() {
    const l = list(), rest = open ? [] : l.slice(SHOW), n = rest.reduce((a, x) => a + fresh(x), 0);
    box.innerHTML = l.length ? `<section class="fav" aria-label="관심 단지"><h2>⭐ 관심 단지 <small>${l.length}곳</small></h2><ul>${l.map(rowHtml).join("")}</ul>` +
      (rest.length ? `<button type="button" class="favl" data-a="more">나머지 ${rest.length}곳 보기${n ? ` (새 거래 ${n})` : ""}</button>` : "") +
      '<button type="button" class="favl" data-a="keep">🔗 목록 보관·공유하기</button></section>' : "";
  }
  async function update() {
    const r = await info(list().map((x) => x[0]));
    Object.assign(got, r);
    // 이름이 바뀌었거나 다른 단지와 합쳐진 곳은 지금 이름·번호로 고치고, 평형이 없던 곳은 가장 많이 거래된 평형으로 채운다
    const l = [], old = JSON.stringify(list());
    list().forEach((x) => {
      const g = got[x[0]], y = g && g.v ? [g.s, g.v[0], size(g.v[2][pick(g.v, x[2])][0])] : x;
      if (g && g.v) got[y[0]] = {s: g.s, v: g.v};
      if (!l.some((z) => z[0] === y[0])) l.push(y);
    });
    if (JSON.stringify(l) !== old) save("fav", l);
    // 새 거래: 지난번(다른 날짜의 자료)에 본 적 없는 거래. 같은 날 다시 들어오면 표시가 그대로 남는다
    const s = read("favSeen", {}), a = (s.d === date ? s.a : s.b) || {}, na = {}, nb = {};
    l.forEach(([q]) => {
      const v = (got[q] || {}).v;
      if (!v) { if (a[q] !== undefined) na[q] = nb[q] = a[q]; return; }
      nb[q] = marks(v);
      na[q] = a[q] === undefined ? nb[q] : a[q];
    });
    seen = na;
    save("favSeen", {d: date, a: na, b: nb});
    draw();
  }

  const copy = (url) => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
    .then(() => toast("링크를 복사했습니다"), () => prompt("아래 링크를 복사하세요", url));
  function sheet() {
    const url = location.origin + "/#f=" + list().map((x) => x[0] + (x[2] ? "." + x[2] : "")).join(","), d = document.createElement("div");
    const key = (ev) => { if (ev.key === "Escape") close(); }, close = () => { d.remove(); removeEventListener("keydown", key); };
    d.className = "favd";
    d.innerHTML = '<div role="dialog" aria-modal="true" aria-label="관심 단지 목록 보관하기"><h3>관심 단지 목록 보관하기</h3><p>목록이 담긴 링크를 보관해 두면, 휴대폰을 바꾸거나 기록을 지워도 되살릴 수 있습니다.</p>' +
      (navigator.share ? '<button type="button" class="btn" data-a="send">카카오톡 등으로 보내기</button>' : "") + '<button type="button" class="btn fg" data-a="copy">링크 복사</button></div>';
    d.onclick = (ev) => {
      const a = ev.target.dataset.a;
      if (ev.target !== d && !a) return;
      close();
      if (a === "send") navigator.share({title: "매수리 관심 단지", url}).catch(() => {});
      if (a === "copy") copy(url);
    };
    addEventListener("keydown", key);
    document.body.append(d);
    d.querySelector("button").focus();
  }

  box.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.a === "more") { open = true; draw(); }
    if (b.dataset.a === "keep") sheet();
    if (b.dataset.s) {
      const was = list();
      save("fav", was.filter((x) => x[0] !== b.dataset.s));
      draw();
      toast("관심 단지에서 뺐습니다", "되돌리기", () => { save("fav", was); draw(); });
    }
  });

  box.addEventListener("change", (ev) => {
    const q = ev.target.dataset.p;
    if (!q) return;
    save("fav", list().map((x) => x[0] === q ? [q, x[1], +ev.target.value] : x));
    draw();
    if (matchMedia("(hover: hover)").matches) box.querySelector(`[data-p="${q}"]`).focus();  // 키보드로 고를 때 자리를 잃지 않게
  });

  // 목록 링크로 들어왔을 때: 내 목록을 바로 바꾸지 않고 먼저 묻는다
  async function ask(want) {  // want: [[단지 번호, 평형 | NaN], …]
    const seqs = want.map((x) => x[0]), r = await info(seqs), mine = new Set(list().map((x) => x[0])), add = [];
    want.forEach(([q, k]) => {
      const {s, v} = r[q], g = v && v[2][pick(v, k)];
      if (v && !mine.has(s)) { mine.add(s); add.push([s, v[0], size(g[0]), g[1]]); }
    });
    const done = () => { history.replaceState(null, "", "/"); draw(); update(); };
    if (!add.length) {
      done();
      return toast(seqs.some((q) => r[q].v) ? "이미 모두 담겨 있습니다" : "목록을 불러오지 못했습니다");
    }
    box.innerHTML = `<section class="fav ask"><h2>⭐ 관심 단지 ${add.length}곳을 담을까요?</h2><p>${add.map((x) => `<span>${esc(x[1])} ${x[3]}평</span>`).join(" · ")}</p>` +
      '<div><button type="button" class="btn">모두 담기</button><button type="button" class="btn fg">안 담기</button></div></section>';
    const [yes, no] = box.querySelectorAll("button");
    yes.onclick = () => {
      const l = list().concat(add.map((x) => x.slice(0, 3)));
      if (!save("fav", l.slice(0, MAX))) toast("이 브라우저에서는 저장할 수 없습니다");
      else toast(l.length > MAX ? `${MAX}곳까지만 담았습니다` : "관심 단지에 담았습니다");
      done();
    };
    no.onclick = done;
  }

  const m = location.hash.match(/^#f=([\d.,-]+)/), want = new Map();
  (m ? m[1].split(",") : []).forEach((x) => { const [q, k] = x.split("."); if (SEQ.test(q) && want.size < MAX) want.set(q, parseInt(k, 10)); });
  if (want.size) ask([...want]);
  else if (list().length) { draw(); update(); }
})();

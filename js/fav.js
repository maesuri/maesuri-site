// 관심 단지. 단지 페이지(☆ 버튼)와 홈(목록)이 함께 쓴다.
// 담은 목록은 이 브라우저(localStorage)에만 저장하고 어디로도 보내지 않는다.
//   fav     = [[단지 번호, 이름], …]
//   favSeen = {d: 마지막으로 홈을 본 자료 날짜, a: {단지: 그 전에 본 거래}, b: {단지: 이번에 본 거래}}
// 목록 링크는 /#f=단지번호,단지번호 (# 뒤의 글자는 서버로 가지 않는다).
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

  const css = document.createElement("style");
  css.textContent = `
.h1r{display:flex;align-items:flex-start;gap:12px}.h1r h1{flex:0 1 auto}
.favb{flex:none;margin-top:10px;border:1.5px solid #d5dae2;background:#fff;border-radius:22px;padding:5px 13px 5px 10px;font:inherit;font-size:14.5px;line-height:1.5;font-weight:700;color:#4b5563;white-space:nowrap;cursor:pointer}
.favb i{font-style:normal;font-size:18px;line-height:1;margin-right:4px;vertical-align:-1px;color:#9ca3af}.favb.on{border-color:#f5b93a;background:#fff8e6;color:#8a5a00}.favb.on i{color:#f5a70a}
@media(max-width:700px){.h1r h1{flex:1}}
.fav{border:1px solid #cfdef7;background:#f5f9ff;border-radius:14px;padding:14px 14px 6px;margin:16px 0}.fav h2{display:flex;align-items:baseline;gap:8px;margin:0 0 4px;font-size:18px}.fav h2 small{font-size:14px;font-weight:500;color:var(--sub)}
.fav ul{list-style:none;margin:0;padding:0}.fav li{display:flex;align-items:center;gap:8px;margin:0;padding:9px 0;border-top:1px solid #e1eafa}.fav li[hidden]{display:none}.fav li a{flex:1;min-width:0;color:inherit;line-height:1.45}
.fav .st{border:0;background:none;color:#f5a70a;font-size:22px;line-height:1;padding:8px 4px;margin:-6px 0;cursor:pointer}
.fav .n{display:flex;align-items:center;gap:2px 6px;flex-wrap:wrap}.fav .n b{font-size:16px;letter-spacing:-.3px}.fav .n i{font-style:normal;font-size:12px;font-weight:700;color:#fff;background:#d9480f;border-radius:20px;padding:1px 8px;white-space:nowrap}.fav .m{display:block;min-height:1.45em;font-size:13.5px;color:var(--sub)}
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

  // 구별 자료: {단지 번호: [이름, 평, 층, 가격, 계약일, 직전 대비 금액, 최근 거래 표시, 종류] | 합쳐진 단지의 새 번호}
  const files = {};
  const load = (c) => files[c] = files[c] || fetch(`/data/fav/${c}.json?d=${date}`).then((r) => r.ok ? r.json() : {}).catch(() => { delete files[c]; return null; });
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
      if (!save("fav", on ? l.filter((x) => x[0] !== here) : l.concat([[here, name]]))) return toast("이 브라우저에서는 저장할 수 없습니다");
      draw();
      toast(on ? "관심 단지에서 뺐습니다" : "관심 단지에 담았습니다", on ? "" : "홈에서 보기", "/");
      if (!on) info([here]).then((r) => {  // 지금 있는 거래는 이미 본 것으로 적어 둔다
        const v = r[here].v, s = read("favSeen", {});
        if (v) save("favSeen", {d: s.d, a: {...s.a, [here]: v[6]}, b: {...s.b, [here]: v[6]}});
      });
    };
  }
  if (!box) return;

  // ---------------------------------------------------------------- 홈: 목록
  let got = {}, fresh = {}, open = false;
  const rowHtml = (x, i) => {
    const v = (got[x[0]] || {}).v, n = fresh[x[0]];
    const diff = !v || v[5] === null ? "" : v[5] ? `<span class="${v[5] > 0 ? "up" : "down"}">${v[5] > 0 ? "▲" : "▼"} ${won(Math.abs(v[5]))}</span>` : '<span class="ze">직전과 같음</span>';
    const old = v && v[4] < date.slice(0, 4) - 1 + date.slice(4);  // 1년 넘은 거래는 연도까지 적는다
    const sub = !v ? [] : [v[1] + "평", v[2] === null ? "" : v[2] + "층", old ? v[4].slice(2).replace(/-/g, ".") : +v[4].slice(5, 7) + "." + +v[4].slice(8), v[7]].filter(Boolean);
    return `<li${!open && i >= SHOW ? " hidden" : ""}><button type="button" class="st" data-s="${esc(x[0])}" aria-label="${esc(x[1])} 관심 단지에서 빼기">★</button>` +
      `<a href="/apt/${esc(x[0])}/"><span class="n"><b>${esc(x[1])}</b>${n ? `<i>새 거래 ${n}</i>` : ""}</span><span class="m">${esc(sub.join(" · "))}</span></a>` +
      `<span class="p"><b>${v ? won(v[3]) : ""}</b>${diff || "<span></span>"}</span></li>`;
  };
  function draw() {
    const l = list(), rest = open ? [] : l.slice(SHOW), n = rest.reduce((a, x) => a + (fresh[x[0]] || 0), 0);
    box.innerHTML = l.length ? `<section class="fav" aria-label="관심 단지"><h2>⭐ 관심 단지 <small>${l.length}곳</small></h2><ul>${l.map(rowHtml).join("")}</ul>` +
      (rest.length ? `<button type="button" class="favl" data-a="more">나머지 ${rest.length}곳 보기${n ? ` (새 거래 ${n})` : ""}</button>` : "") +
      '<button type="button" class="favl" data-a="keep">🔗 목록 보관·공유하기</button></section>' : "";
  }
  async function update() {
    const r = await info(list().map((x) => x[0]));
    Object.assign(got, r);
    // 이름이 바뀌었거나 다른 단지와 합쳐진 곳은 지금 이름·번호로 고친다
    const l = [], old = JSON.stringify(list());
    list().forEach((x) => {
      const g = got[x[0]], y = g && g.v ? [g.s, g.v[0]] : x;
      if (g && g.v) got[y[0]] = {s: g.s, v: g.v};
      if (!l.some((z) => z[0] === y[0])) l.push(y);
    });
    if (JSON.stringify(l) !== old) save("fav", l);
    // 새 거래: 지난번(다른 날짜의 자료)에 본 적 없는 거래. 같은 날 다시 들어오면 표시가 그대로 남는다
    const s = read("favSeen", {}), a = (s.d === date ? s.a : s.b) || {}, na = {}, nb = {};
    l.forEach(([q]) => {
      const v = (got[q] || {}).v;
      if (!v) { if (a[q] !== undefined) na[q] = nb[q] = a[q]; return; }
      na[q] = a[q] === undefined ? v[6] : a[q];
      nb[q] = v[6];
      const was = new Set(keys(na[q]));
      fresh[q] = keys(v[6]).filter((k) => !was.has(k)).length;
    });
    save("favSeen", {d: date, a: na, b: nb});
    draw();
  }

  const copy = (url) => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
    .then(() => toast("링크를 복사했습니다"), () => prompt("아래 링크를 복사하세요", url));
  function sheet() {
    const url = location.origin + "/#f=" + list().map((x) => x[0]).join(","), d = document.createElement("div");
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

  // 목록 링크로 들어왔을 때: 내 목록을 바로 바꾸지 않고 먼저 묻는다
  async function ask(seqs) {
    const r = await info(seqs), mine = new Set(list().map((x) => x[0])), add = [];
    seqs.forEach((q) => { const g = r[q]; if (g.v && !mine.has(g.s)) { mine.add(g.s); add.push([g.s, g.v[0]]); } });
    const done = () => { history.replaceState(null, "", "/"); draw(); update(); };
    if (!add.length) {
      done();
      return toast(seqs.some((q) => r[q].v) ? "이미 모두 담겨 있습니다" : "목록을 불러오지 못했습니다");
    }
    box.innerHTML = `<section class="fav ask"><h2>⭐ 관심 단지 ${add.length}곳을 담을까요?</h2><p>${add.map((x) => `<span>${esc(x[1])}</span>`).join(" · ")}</p>` +
      '<div><button type="button" class="btn">모두 담기</button><button type="button" class="btn fg">안 담기</button></div></section>';
    const [yes, no] = box.querySelectorAll("button");
    yes.onclick = () => {
      const l = list().concat(add);
      if (!save("fav", l.slice(0, MAX))) toast("이 브라우저에서는 저장할 수 없습니다");
      else toast(l.length > MAX ? `${MAX}곳까지만 담았습니다` : "관심 단지에 담았습니다");
      done();
    };
    no.onclick = done;
  }

  const m = location.hash.match(/^#f=([\d,-]+)/), seqs = m ? [...new Set(m[1].split(",").filter((x) => SEQ.test(x)))].slice(0, MAX) : [];
  if (seqs.length) ask(seqs);
  else if (list().length) { draw(); update(); }
})();

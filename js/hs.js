// 단지명·지역 자동완성 (홈 검색창, 금액대별 찾기의 검색어 칸).
// 색인(/data/apts.json)은 검색창을 처음 누를 때만 받는다.
// 목록에서 고르면 그 단지·지역 페이지로 가고, 고르지 않고 Enter/찾기를 누르면 원래 폼 검색을 한다.
(function () {
  const norm = (s) => String(s).toLowerCase().replace(/\s+|아파트/g, "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  let data = null, regions = [], loading = null;
  const waiting = new Set();
  function load() {
    if (!loading) loading = fetch("/data/apts.json").then((r) => r.json()).then((d) => {
      regions = Object.entries(d.r).map(([c, n]) => ({c, n, nn: norm(n)}));
      data = d.a.map((a) => ({s: a[0], n: a[1], r: d.r[a[2]] || "", u: a[3], y: a[4], c: a[5],
                              nn: norm(a[1]), hay: norm((d.r[a[2]] || "") + a[3] + a[1] + (a[6] ? "|" + a[6] : ""))}));  // a[6]: 실거래 자료의 옛 이름으로도 찾기
      waiting.forEach((f) => f());
    });
    return loading;
  }

  function attach(input) {
    const list = input.parentElement.querySelector(".ac-list");
    let items = [], sel = -1;
    function render() {
      const q = input.value.trim();
      sel = -1;
      if (!q || !data) { list.hidden = true; list.innerHTML = ""; items = []; return; }
      const nq = norm(q), toks = q.split(/\s+/).map(norm).filter(Boolean);
      const regs = regions.filter((r) => r.nn.startsWith(nq)).slice(0, 2)
        .map((r) => ({href: `/region/${r.c}/`, html: `<b>📍 ${esc(r.n)} 실거래</b><span>지역 페이지</span>`}));
      const scored = [];
      for (const a of data) {
        let sc;
        if (a.nn.startsWith(nq)) sc = 0;
        else if (a.nn.includes(nq)) sc = 1;
        else if (toks.every((t) => a.hay.includes(t))) sc = 2;
        else continue;
        scored.push([sc, a]);
      }
      scored.sort((x, y) => x[0] - y[0] || y[1].c - x[1].c);  // 이름 일치 우선, 그다음 거래 많은 순
      const apts = scored.slice(0, 8).map(([, a]) => ({href: `/apt/${esc(a.s)}/`,
        html: `<b>${esc(a.n)}</b><span>${esc(a.r)} ${esc(a.u)}${a.y ? " · " + a.y + "년" : ""} · 거래 ${a.c.toLocaleString()}건</span>`}));
      items = regs.concat(apts);
      list.innerHTML = items.map((it, i) => `<a href="${it.href}" role="option" data-i="${i}">${it.html}</a>`).join("") +
        (items.length
          ? `<div class="ac-more">목록에서 고르지 않고 <b>찾기</b>를 누르면 "${esc(q)}" 거래 목록을 보여줍니다</div>`
          : `<div class="ac-more">"${esc(q)}"에 맞는 단지가 없습니다</div>`);
      list.hidden = false;
    }
    waiting.add(() => { if (document.activeElement === input) render(); });
    function move(d) {
      const links = list.querySelectorAll("a");
      if (!links.length) return;
      sel = (sel + d + links.length) % links.length;
      links.forEach((l, i) => l.classList.toggle("on", i === sel));
    }
    input.addEventListener("focus", () => { load(); render(); });
    input.addEventListener("input", () => (data ? render() : load()));
    input.addEventListener("keydown", (ev) => {
      if (ev.isComposing || ev.keyCode === 229) return;  // 한글 조합 중 Enter·방향키는 무시
      if (ev.key === "ArrowDown") { ev.preventDefault(); move(1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); move(-1); }
      else if (ev.key === "Escape") { list.hidden = true; }
      else if (ev.key === "Enter") {
        if (sel >= 0 && items[sel]) { ev.preventDefault(); location.href = items[sel].href; }
        else list.hidden = true;  // 고른 항목이 없으면 폼 검색
      }
    });
    document.addEventListener("click", (ev) => { if (!input.parentElement.contains(ev.target)) list.hidden = true; });
  }
  document.querySelectorAll("input[data-ac]").forEach(attach);

  // 홈 검색 폼: 예산 칩은 금액을 넣고 바로 검색
  document.querySelectorAll("form.qs [data-p]").forEach((b) => b.addEventListener("click", () => {
    const f = b.closest("form");
    f.price.value = b.dataset.p;
    f.submit();
  }));
  // 메뉴의 '🔍 검색'(/#search): 홈 검색창에 커서
  function focusHome() {
    const q = document.getElementById("home_q");
    if (location.hash === "#search" && q) q.focus({preventScroll: false});
  }
  focusHome();
  window.addEventListener("hashchange", focusHome);
})();

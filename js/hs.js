// 상단 단지 검색 자동완성. 색인(/data/apts.json)은 검색창을 처음 누를 때만 받는다.
(function () {
  const input = document.getElementById("hs_q"), list = document.getElementById("hs_list");
  if (!input) return;
  let data = null, loading = null, items = [], sel = -1;
  const norm = (s) => String(s).toLowerCase().replace(/\s+|아파트/g, "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  function load() {
    if (!loading) loading = fetch("/data/apts.json").then((r) => r.json()).then((d) => {
      data = d.a.map((a) => ({s: a[0], n: a[1], r: d.r[a[2]] || "", u: a[3], y: a[4], c: a[5],
                              nn: norm(a[1]), hay: norm((d.r[a[2]] || "") + a[3] + a[1])}));
      render();
    });
    return loading;
  }
  function render() {
    const q = input.value.trim();
    sel = -1;
    if (!q || !data) { list.hidden = true; list.innerHTML = ""; return; }
    const nq = norm(q), toks = q.split(/\s+/).map(norm).filter(Boolean);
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
    items = scored.slice(0, 10).map((x) => x[1]);
    list.innerHTML = items.length
      ? items.map((a, i) => `<a href="/apt/${esc(a.s)}/" role="option" data-i="${i}"><b>${esc(a.n)}</b>` +
          `<span>${esc(a.r)} ${esc(a.u)}${a.y ? " · " + a.y + "년" : ""} · 거래 ${a.c.toLocaleString()}건</span></a>`).join("") +
        (scored.length > 10 ? `<div class="hs-more">${scored.length.toLocaleString()}곳 중 10곳 · 더 구체적으로 입력해 보세요</div>` : "")
      : `<div class="hs-more">"${esc(q)}"에 맞는 단지가 없습니다</div>`;
    list.hidden = false;
  }
  function move(d) {
    const links = list.querySelectorAll("a");
    if (!links.length) return;
    sel = (sel + d + links.length) % links.length;
    links.forEach((l, i) => l.classList.toggle("on", i === sel));
  }
  input.addEventListener("focus", () => { load(); if (input.value) render(); });
  input.addEventListener("input", () => (data ? render() : load()));
  input.addEventListener("keydown", (ev) => {
    if (ev.isComposing || ev.keyCode === 229) return;  // 한글 조합 중 Enter·방향키는 무시
    if (ev.key === "ArrowDown") { ev.preventDefault(); move(1); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); move(-1); }
    else if (ev.key === "Escape") { list.hidden = true; input.blur(); }
    else if (ev.key === "Enter" && items.length) {
      ev.preventDefault();
      location.href = "/apt/" + items[Math.max(sel, 0)].s + "/";
    }
  });
  document.addEventListener("click", (ev) => { if (!ev.target.closest(".hs")) list.hidden = true; });
})();

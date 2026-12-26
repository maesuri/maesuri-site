const UPDATED = "2026-12-26";
(function () {
  // 지도 칸이 화면 가까이 오면 그때 카카오맵 SDK를 불러온다(페이지 첫 로딩에는 영향 없음).
  const el = document.getElementById("amap");
  if (!el || !("IntersectionObserver" in window)) return;
  function draw() {
    const p = new kakao.maps.LatLng(+el.dataset.lat, +el.dataset.lng);
    const map = new kakao.maps.Map(el, {center: p, level: 4});
    map.setZoomable(false);  // 페이지 스크롤이 지도 확대로 바뀌지 않게
    if (matchMedia("(pointer: coarse)").matches) map.setDraggable(false);  // 터치 화면: 손가락 스크롤이 지도에 갇히지 않게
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
  const h = location.hash.match(/^#a(\d+)$/);
  show(h && document.querySelector('.atab[data-a="' + h[1] + '"]') ? h[1] : document.querySelector(".atab.on").dataset.a);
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

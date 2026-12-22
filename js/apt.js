const UPDATED = "2026-12-22";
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

  // 그래프: 마우스에서 가장 가까운 점의 날짜·층·가격
  const won = (v) => { const eok = Math.floor(v / 10000), man = v % 10000;
    return eok ? eok + "억" + (man ? " " + man.toLocaleString() : "") : man.toLocaleString() + "만"; };
  document.querySelectorAll("svg.pc[data-s]").forEach((svg) => {
    const box = svg.parentElement;
    let dots, tip, ring;
    function load() {
      const [d0, span] = svg.dataset.s.split(","), t0 = Date.parse(d0), W = svg.viewBox.baseVal.width;
      dots = [];
      svg.querySelectorAll(".pt").forEach((p) => {
        const pts = p.getAttribute("points").split(" ");
        p.dataset.v.split(" ").forEach((v, i) => {
          const [x, y] = pts[i].split(",").map(Number), [fl, price] = v.split(",");
          const day = new Date(t0 + Math.round((x - 50) * span / (W - 60)) * 864e5).toISOString().slice(2, 10).replace(/-/g, ".");
          const dj = p.classList.contains("dj");
          dots.push({x, y, dj, t: day + (fl ? " · " + fl + "층" : "") + " · " + won(+price) + (dj ? " (직거래)" : "")});
        });
      });
      tip = document.createElement("div"); tip.className = "ptip"; box.appendChild(tip);
      ring = document.createElementNS("http://www.w3.org/2000/svg", "circle"); ring.setAttribute("r", 6); svg.appendChild(ring);
    }
    function hide() { if (tip) { tip.hidden = true; ring.style.display = "none"; } }
    svg.addEventListener("mousemove", (ev) => {
      if (!dots) load();
      const r = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / r.width;
      const mx = (ev.clientX - r.left) * k, my = (ev.clientY - r.top) * k;
      let best = null, bd = 64;  // 8px 안
      dots.forEach((d) => { const q = (d.x - mx) ** 2 + (d.y - my) ** 2; if (q <= bd) { bd = q; best = d; } });
      if (!best) return hide();
      ring.setAttribute("class", "dt" + (best.dj ? " dj" : "")); ring.setAttribute("cx", best.x); ring.setAttribute("cy", best.y); ring.style.display = "";
      tip.textContent = best.t; tip.hidden = false;
      const b = box.getBoundingClientRect(), px = r.left - b.left + best.x / k;
      tip.style.left = Math.max(4, Math.min(b.width - tip.offsetWidth - 4, px - tip.offsetWidth / 2)) + "px";
      tip.style.top = (r.top - b.top + best.y / k - tip.offsetHeight - 10) + "px";
    });
    svg.addEventListener("mouseleave", hide);
  });
})();

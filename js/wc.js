/* 부동산 월드컵: /worldcup/data.json(대진표·단지 정보)으로 토너먼트를 진행하고, 끝나면 집계 서버(api)에 결과를 보낸다. */
(function () {
  "use strict";
  var intro = document.getElementById("wc-intro"), game = document.getElementById("wc-game");
  if (!intro || !game) return;
  var D = null, S = null;
  var ROUND = { 16: "16강", 8: "8강", 4: "준결승", 2: "결승" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function won(v) {
    v = Math.round(v);
    var e = Math.floor(v / 10000), m = v % 10000;
    return e ? e + "억" + (m ? " " + m.toLocaleString() : "") : m.toLocaleString() + "만";
  }
  function theme(id) { return D.themes.filter(function (t) { return t.id === id; })[0]; }
  function pairKey(a, b) { return a < b ? a + "|" + b : b + "|" + a; }
  function api(path, opt) {
    return fetch(D.api.replace(/\/$/, "") + path, opt).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  // ---------------------------------------------------------------- 카드
  function spark(t, lo, hi) {
    var W = 200, H = 54, px = 10, top = 6, bot = 16, n = t.length, pts = [];
    t.forEach(function (v, i) {
      if (v == null) return;
      var x = px + (W - 2 * px) * i / (n - 1), y = top + (H - top - bot) * (hi === lo ? 0.5 : (hi - v) / (hi - lo));
      pts.push([x, y]);
    });
    var line = pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
    var dots = pts.map(function (p) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.4"/>'; }).join("");
    var y0 = String(D.y0).slice(2), y1 = String(D.y0 + n - 1).slice(2);
    return '<svg class="wc-spark" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><polyline points="' + line + '"/>' + dots +
      '<text x="' + px + '" y="' + (H - 3) + '">’' + y0 + '</text><text x="' + (W - px) + '" y="' + (H - 3) + '" text-anchor="end">’' + y1 + "</text></svg>";
  }
  // 카카오맵: 게임을 처음 시작할 때 한 번만 SDK를 불러오고, 카드마다 작은 지도를 그린다.
  var kakaoReady = null;
  function loadKakao() {
    if (!kakaoReady) kakaoReady = new Promise(function (ok, no) {
      if (!D.kakao) return no();
      var s = document.createElement("script");
      s.src = "https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=" + D.kakao;
      s.onload = function () { kakao.maps.load(ok); };
      s.onerror = no;
      document.head.appendChild(s);
    });
    return kakaoReady;
  }
  function drawMaps() {
    var els = game.querySelectorAll(".wc-kmap");
    if (!els.length) return;
    loadKakao().then(function () {
      els.forEach(function (el) {
        if (!el.isConnected) return;  // 그사이 다음 대결로 넘어간 경우
        var p = new kakao.maps.LatLng(+el.dataset.lat, +el.dataset.lng);
        var map = new kakao.maps.Map(el, { center: p, level: el.offsetWidth < 240 ? 7 : 6 });  // 작은 지도는 한 단계 넓게
        map.setZoomable(false);  // 스크롤·두 손가락이 지도 확대로 바뀌지 않게
        new kakao.maps.Marker({ map: map, position: p });
        if (matchMedia("(pointer: coarse)").matches) {
          // 터치 화면: 처음엔 손가락 스크롤이 지도에 갇히지 않게 고정. 한 번 누르면 끌기·두 손가락 확대가 켜진다.
          map.setDraggable(false);
          var cover = document.createElement("button");
          cover.type = "button";
          cover.className = "wc-kcover";
          cover.innerHTML = "<span>눌러서 지도 움직이기</span>";
          cover.addEventListener("click", function () { map.setDraggable(true); map.setZoomable(true); cover.remove(); });
          el.parentNode.appendChild(cover);
        }
        el.parentNode.querySelectorAll(".wc-zoom button").forEach(function (b) {  // 작은 확대·축소 버튼(기본 컨트롤은 작은 지도에 비해 큼)
          b.addEventListener("click", function () { map.setLevel(map.getLevel() + (+b.dataset.z), { anchor: p }); });
        });
      });
    }).catch(function () { els.forEach(function (el) { el.parentNode.hidden = true; }); });
  }
  function col(id, lo, hi) {
    var g = D.apts[id].g;
    return '<div class="wc-col">' + card(id, lo, hi) +
      (g ? '<div class="wc-kwrap"><div class="wc-kmap" data-lat="' + g[0] + '" data-lng="' + g[1] + '" aria-label="' + esc(D.apts[id].n) + ' 위치 지도"></div>' +
        '<span class="wc-zoom"><button type="button" data-z="-1" aria-label="확대">+</button><button type="button" data-z="1" aria-label="축소">−</button></span></div>' : "") + "</div>";
  }

  function card(id, lo, hi) {
    var a = D.apts[id], first = a.t[0], chg = first ? (a.p / first - 1) * 100 : null;
    var meta = [a.y ? a.y + "년" : "", a.h ? a.h.toLocaleString() + "세대" : ""].filter(Boolean).join(" · ");
    return '<button type="button" class="wc-card" data-id="' + esc(id) + '">' +
      '<span class="wc-name">' + esc(a.n) + "</span>" +
      '<span class="wc-loc">' + esc(a.r) + " · " + esc(a.u) + "</span>" +
      (a.py ? '<span class="wc-size">' + a.py + "평<small>전용 " + Math.round(a.a) + "㎡</small></span>" : "") +
      '<span class="wc-price">' + won(a.p) + "</span>" +
      '<span class="wc-sub">최근 1년 중위가 · ' + a.c + "건</span>" +
      spark(a.t, lo, hi) +
      (chg == null ? (a.py ? '<span class="wc-chg muted">새 아파트라 과거 가격이 없어요</span>' : "") : '<span class="wc-chg ' + (chg >= 0 ? "up" : "down") + '">' + D.y0 + "년 대비 " + (chg >= 0 ? "▲ " : "▼ ") + Math.abs(chg).toFixed(1) + "%</span>") +
      (meta ? '<span class="wc-meta">' + esc(meta) + "</span>" : "") +
      (a.py ? "" : '<span class="wc-meta wc-area">전용 ' + a.a + "㎡</span>") + "</button>";
  }

  // ---------------------------------------------------------------- 진행
  function start(t) {
    S = { t: t, size: 16, matches: t.r1.map(function (p) { return p.slice(); }), i: 0, next: [], log: [] };
    intro.hidden = true;
    game.hidden = false;
    show();
    game.scrollIntoView({ block: "start" });
  }
  // 직접 고른 주제는 "어떤 대결" + "단지 VS 단지" 두 줄. 16강 첫 줄은 정해 둔 말(q), 그다음부터는 두 단지의 공통점·차이로 만든다.
  function question(A, B) {
    if (!S.t.q) return "어느 아파트를 고르시겠어요?";
    var hi = Math.max(A.py, B.py), lo = Math.min(A.py, B.py), x = S.t.x, t;
    function fresh(a) { return !a.rb && a.y >= 2019; }
    function seoul(a) { return a.s.slice(0, 2) === "11"; }
    if (S.size === 16) t = S.t.q[S.i];
    else if (A.u === B.u) t = A.u + " 이웃 대결";
    else if (hi <= (x ? 29 : 26) && lo >= 20) t = "20평대 소형 평수 대결";
    else if (hi - lo >= 15) t = A.py + "평과 " + B.py + "평의 대결";
    else if (A.rb && B.rb) t = "재건축 기다리는 집끼리 대결";
    else if (x && fresh(A) && fresh(B)) t = "새 아파트끼리 대결";
    else if (x && A.rb !== B.rb && (fresh(A) || fresh(B))) t = "재건축과 새 아파트의 대결";
    else if (x && !A.rb && !B.rb && seoul(A) !== seoul(B)) t = "서울과 경기의 대결";
    else if (!A.rb && !B.rb) t = "바로 들어가 사는 집끼리 대결";
    else t = "재건축과 바로 사는 집의 대결";
    return esc(t) + "<br>" + esc(A.n) + " VS " + esc(B.n);
  }
  function show() {
    var m = S.matches[S.i], A = D.apts[m[0]], B = D.apts[m[1]];
    var vals = A.t.concat(B.t).filter(function (v) { return v != null; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);  // 두 카드 그래프는 같은 눈금
    var done = S.log.length;
    game.innerHTML =
      '<div class="wc-head"><a href="#" class="wc-back">← 주제 목록</a>' +
      "<b>" + esc(S.t.label) + " · " + S.t.c + "억 안팎</b>" +
      '<span class="wc-round">' + ROUND[S.size] + (S.size > 2 ? " " + (S.i + 1) + "/" + S.matches.length : "") + "</span></div>" +
      '<div class="wc-bar"><i style="width:' + (done / 15 * 100).toFixed(1) + '%"></i></div>' +
      '<p class="wc-q">' + question(A, B) + "</p>" +
      '<div class="wc-vs">' + col(m[0], lo, hi) + '<span class="wc-x">VS</span>' + col(m[1], lo, hi) + "</div>" +
      '<p class="muted sm wc-help">그래프는 ' + D.y0 + "년부터 해마다의 중위 거래가입니다. 두 카드는 같은 눈금으로 그렸습니다.</p>";
    game.querySelectorAll(".wc-card").forEach(function (b) {
      b.addEventListener("click", function () { pick(b.dataset.id, b); });
    });
    drawMaps();
  }
  function pick(w, btn) {
    if (S.busy) return;
    S.busy = true;
    game.querySelectorAll(".wc-col").forEach(function (c) { c.classList.add(c.contains(btn) ? "on" : "off"); });
    setTimeout(function () {
      S.busy = false;
      var m = S.matches[S.i];
      S.log.push({ a: m[0], b: m[1], w: w, size: S.size });
      S.next.push(w);
      S.i++;
      if (S.i < S.matches.length) return show();
      if (S.next.length === 1) return finish(w);
      var nx = [];
      for (var k = 0; k < S.next.length; k += 2) nx.push([S.next[k], S.next[k + 1]]);
      S.matches = nx; S.next = []; S.i = 0; S.size /= 2;
      show();
    }, 260);
  }

  // ---------------------------------------------------------------- 결과
  function finish(w) {
    var a = D.apts[w];
    game.innerHTML =
      '<div class="wc-head"><a href="#" class="wc-back">← 주제 목록</a><b>' + esc(S.t.label) + " · " + S.t.c + '억 안팎</b><span class="wc-round">결과</span></div>' +
      '<div class="wc-champ"><span class="wc-trophy">🏆</span><span class="muted">나의 우승 아파트</span>' +
      "<b>" + esc(a.n) + "</b><span>" + esc(a.r) + " · " + esc(a.u) + " · " + (a.py ? a.py + "평" : a.a + "㎡") + " · " + won(a.p) + "</span>" +
      '<p id="wc-stat" class="wc-stat">다른 참가자들의 선택을 불러오는 중…</p>' +
      '<div class="wc-btns"><button type="button" class="btn" id="wc-again">다시 하기</button>' +
      '<a class="btn ghost" href="#">다른 주제</a><button type="button" class="btn ghost" id="wc-share">공유하기</button></div>' +
      '<p class="sm"><a href="/apt/' + esc(a.s) + '/">' + esc(a.n) + " 실거래가 자세히 보기 →</a></p></div>" +
      '<div id="wc-more"></div>';
    document.getElementById("wc-again").addEventListener("click", function () { start(S.t); });
    document.getElementById("wc-share").addEventListener("click", share);
    game.scrollIntoView({ block: "start" });
    var log = S.log, t = S.t;
    if (!D.api) return stats(null, w, log, t);
    var key = "wc:" + D.v + ":" + t.id, n = +(localStorage.getItem(key) || 0);
    localStorage.setItem(key, n + 1);
    api("/vote", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ t: t.id, v: D.v, w: log.map(function (x) { return x.w; }) }) })
      .then(function (st) { stats(st, w, log, t); })
      .catch(function () {
        api("/stats?t=" + encodeURIComponent(t.id) + "&v=" + D.v).then(function (st) { stats(st, w, log, t); })
          .catch(function () { stats(null, w, log, t); });
      });
  }
  function pctTxt(m, n) { return n ? Math.round(m / n * 100) + "%" : "-"; }
  function stats(st, w, log, t) {
    var el = document.getElementById("wc-stat"), more = document.getElementById("wc-more");
    if (!el) return;
    if (!st) {
      el.textContent = "아직 다른 참가자 집계를 불러올 수 없습니다. 잠시 후 다시 해 보세요.";
    } else if (!st.plays) {  // 새 주제를 올린 직후 집계 서버가 아직 새 대진표를 읽지 못한 동안
      el.textContent = "아직 참가자 집계가 없습니다. 잠시 후 다시 해 보세요.";
    } else {
      var m = (st.champs && st.champs[w]) || 0;
      el.innerHTML = "참가자 <b>" + st.plays.toLocaleString() + "명</b> 중 <b>" + m.toLocaleString() + "명(" + pctTxt(m, st.plays) + ")</b>이 이 아파트를 우승으로 골랐어요.";
    }
    var html = "";
    if (st && st.plays) {
      var top = Object.keys(st.champs).map(function (k) { return [k, st.champs[k]]; })
        .sort(function (x, y) { return y[1] - x[1]; }).slice(0, 5);
      html += '<h2>다른 참가자들이 고른 우승 아파트</h2><ol class="wc-rank">' + top.map(function (x) {
        var a = D.apts[x[0]] || { n: x[0], r: "" }, p = x[1] / st.plays * 100;
        return '<li class="' + (x[0] === w ? "me" : "") + '"><span class="wc-rn">' + esc(a.n) + ' <small class="muted">' + esc(a.r) + "</small></span>" +
          '<span class="wc-rb"><i style="width:' + p.toFixed(1) + '%"></i></span><span class="wc-rp">' + Math.round(p) + "%</span></li>";
      }).join("") + "</ol>";
    }
    var rows = function (size) {
      return log.filter(function (x) { return x.size === size; }).map(function (x) {
        var o = x.w === x.a ? x.b : x.a, s = st && st.pairs && st.pairs[pairKey(x.a, x.b)], same = 0, tot = 0;
        if (s) { tot = s[0] + s[1]; same = x.w < o ? s[0] : s[1]; }
        return '<li><span><b>' + esc(D.apts[x.w].n) + '</b> <span class="muted">vs ' + esc(D.apts[o].n) + "</span></span>" +
          (tot ? '<span class="wc-agree">같은 선택 ' + pctTxt(same, tot) + ' <small class="muted">(' + tot.toLocaleString() + "명 중 " + same.toLocaleString() + "명)</small></span>" : "") + "</li>";
      }).join("");
    };
    html += '<h2>나의 선택</h2><ul class="wc-log">' +
      [2, 4, 8].map(function (z) { return '<li class="wc-lr">' + ROUND[z] + "</li>" + rows(z); }).join("") + "</ul>" +
      '<details class="wc-16"><summary>16강 선택 보기</summary><ul class="wc-log">' + rows(16) + "</ul></details>";
    more.innerHTML = html;
  }
  function share() {
    var champ = S.log[S.log.length - 1].w, a = D.apts[champ];
    var text = "부동산 월드컵 " + S.t.label + " " + S.t.c + "억 안팎, 나의 우승은 " + a.n + "!";
    var url = location.origin + "/worldcup/#t=" + S.t.id;
    if (navigator.share) return navigator.share({ title: "부동산 월드컵", text: text, url: url }).catch(function () {});
    (navigator.clipboard ? navigator.clipboard.writeText(text + " " + url) : Promise.reject()).then(function () {
      document.getElementById("wc-share").textContent = "링크를 복사했어요";
    }).catch(function () { prompt("아래 링크를 복사하세요", url); });
  }

  // ---------------------------------------------------------------- 화면 전환(#t=주제)
  function route() {
    var m = location.hash.match(/^#t=([\w-]+)/), t = m && theme(m[1]);
    if (t) return start(t);
    S = null;
    game.hidden = true;
    game.innerHTML = "";
    intro.hidden = false;
  }
  game.addEventListener("click", function (ev) {
    var a = ev.target.closest("a[href='#']");
    if (!a) return;
    ev.preventDefault();
    history.pushState(null, "", location.pathname);
    route();
  });
  fetch("/worldcup/data.json").then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    window.addEventListener("hashchange", route);
    route();
    if (D.api) api("/summary?v=" + D.v).then(function (s) {
      document.querySelectorAll(".wc-theme").forEach(function (el) {
        var n = s.plays && s.plays[el.dataset.t];
        if (n) el.querySelector(".wc-plays").textContent = "참가 " + n.toLocaleString() + "명";
      });
    }).catch(function () {});
  });
})();

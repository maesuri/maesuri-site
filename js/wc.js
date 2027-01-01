/* 아파트 월드컵: /worldcup/data.json(대진표·단지 정보)으로 토너먼트를 진행하고, 끝나면 집계 서버(api)에 결과를 보낸다. */
(function () {
  "use strict";
  var intro = document.getElementById("wc-intro"), game = document.getElementById("wc-game");
  if (!intro || !game) return;
  var D = null, S = null, V = document.currentScript.dataset.v;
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
  // 두 단지의 해마다 가격을 한 그래프에 겹쳐 그리고, 바로 아래에 같은 자리로 숫자를 적는다.
  var DOT = ["a", "b"];
  function dot(k) { return '<i class="wc-dot ' + DOT[k] + '"></i>'; }
  function ticks(lo, hi) {
    var ST = [2500, 5000, 10000, 20000, 50000, 100000, 200000], k, s, a, b;
    for (k = 0; k < ST.length; k++) {
      s = ST[k]; a = Math.floor(lo / s) * s; b = Math.ceil(hi / s) * s;
      if ((b - a) / s <= 4) break;
    }
    while ((b - a) / s < 2) b += s;
    return { a: a, b: b, s: s };
  }
  function eok(v) { return (Math.round(v / 1000) / 10).toFixed(1); }
  function chart(A, B) {
    var two = [A, B], n = Math.max(A.t.length, B.t.length), W = Math.max(280, Math.min(game.clientWidth, 760) - 24), PH = W > 500 ? 150 : 118, T = 10, H = T + PH + 26;
    var vals = A.t.concat(B.t).filter(function (v) { return v != null; });
    var k = ticks(Math.min.apply(null, vals), Math.max.apply(null, vals)), g, len = 0, o = "", lab = [];
    for (g = k.a; g <= k.b; g += k.s) { lab.push([g, g / 10000 + "억"]); len = Math.max(len, lab[lab.length - 1][1].length); }
    var L = 44 + Math.max(0, len - 3) * 6, R = W > 500 ? 34 : 20;
    function X(i) { return (L + (W - L - R) * i / (n - 1)).toFixed(1); }
    function Y(v) { return (T + PH * (k.b - v) / (k.b - k.a)).toFixed(1); }
    lab.forEach(function (x) {
      o += '<line x1="' + (L - 14) + '" x2="' + (W - 4) + '" y1="' + Y(x[0]) + '" y2="' + Y(x[0]) + '"/>' +
        '<text x="' + (L - 19) + '" y="' + (+Y(x[0]) + 4) + '" text-anchor="end">' + x[1] + "</text>";
    });
    for (g = 0; g < n; g++) o += '<text x="' + X(g) + '" y="' + (T + PH + 18) + '" text-anchor="middle">’' + String(D.y0 + g).slice(2) + "</text>";
    o += '<line x1="4" x2="' + (W - 4) + '" y1="' + H + '" y2="' + H + '"/>';
    two.forEach(function (a, z) {
      var pts = [], y = H + 19 + z * 21, row = "";
      for (var i = 0; i < n; i++) {
        var v = a.t[i];
        if (v != null) pts.push([X(i), Y(v)]);
        row += '<text class="v" x="' + X(i) + '" y="' + y + '" text-anchor="middle">' + (v == null ? "-" : eok(v)) + "</text>";
      }
      o += '<g class="' + DOT[z] + '"><polyline points="' + pts.map(function (p) { return p.join(","); }).join(" ") + '"/>' +
        pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4"/>'; }).join("") +
        '<circle cx="14" cy="' + (y - 4) + '" r="4.5"/></g>' + row;
    });
    var say = two.map(function (a) {
      return a.n + " " + a.t.map(function (v, i) { return v == null ? "" : (D.y0 + i) + "년 " + eok(v) + "억"; }).filter(Boolean).join(", ");
    }).join(" / ");
    return '<div class="wc-one"><div class="wc-ot"><b>가격 흐름</b><small>해마다 중위 거래가 · 단위 억</small></div>' +
      '<div class="wc-lg">' + two.map(function (a, z) { return "<span>" + dot(z) + esc(a.n) + "</span>"; }).join("") + "</div>" +
      '<svg viewBox="0 0 ' + W + " " + (H + 48) + '" role="img" aria-label="' + esc(say) + '">' + o + "</svg></div>";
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
  function row(cls, a, b) {
    return '<div class="wc-vs ' + cls + '">' + a + '<span class="wc-x">VS</span>' + b + "</div>";
  }
  function col(id, html) { return '<div class="wc-col" data-id="' + esc(id) + '">' + html + "</div>"; }
  function kmap(id) {
    var g = D.apts[id].g;
    return (g ? '<div class="wc-kwrap"><div class="wc-kmap" data-lat="' + g[0] + '" data-lng="' + g[1] + '" aria-label="' + esc(D.apts[id].n) + ' 위치 지도"></div>' +
        '<span class="wc-zoom"><button type="button" data-z="-1" aria-label="확대">+</button><button type="button" data-z="1" aria-label="축소">−</button></span></div>' : "");
  }

  function card(id, z) {
    var a = D.apts[id], ys = [];
    a.t.forEach(function (v, i) { if (v != null) ys.push(i); });
    var y1 = ys[0], chg = ys.length > 1 ? (a.p / a.t[y1] - 1) * 100 : null;  // 2021년 거래가 없으면 가격이 있는 첫해와 비교
    var meta = [a.y ? a.y + "년" : "", a.h ? a.h.toLocaleString() + "세대" : ""].filter(Boolean).join(" · ");
    return '<button type="button" class="wc-card" data-id="' + esc(id) + '">' +
      '<span class="wc-name' + (a.n.length > 10 ? " l xl" : a.n.length > 8 ? " l" : "") + '">' + dot(z) + esc(a.n) + "</span>" +
      '<span class="wc-loc">' + esc(a.r) + " · " + esc(a.u) + "</span>" +
      (a.py ? '<span class="wc-size">' + a.py + "평<small>전용 " + Math.round(a.a) + "㎡</small></span>" : "") +
      '<span class="wc-price">' + won(a.p) + "</span>" +
      '<span class="wc-sub">최근 1년 중위가 · ' + a.c + "건</span>" +
      (chg == null ? (a.py ? '<span class="wc-chg muted">새 아파트라 과거 가격이 없어요</span>' : "") : '<span class="wc-chg ' + (chg >= 0 ? "up" : "down") + '">' + (D.y0 + y1) + "년 대비 " + (chg >= 0 ? "▲ " : "▼ ") + Math.abs(chg).toFixed(1) + "%</span>") +
      (meta ? '<span class="wc-meta">' + esc(meta) + "</span>" : "") +
      (a.py ? "" : '<span class="wc-meta wc-area">전용 ' + a.a + "㎡</span>") + "</button>";
  }

  // ---------------------------------------------------------------- 진행
  function start(t) {
    var me = S = { t: t, size: 16, matches: t.r1.map(function (p) { return p.slice(); }), i: 0, next: [], log: [], said: [] };
    fetch("/worldcup/say/" + t.id + ".json").then(function (r) { return r.json(); }).then(function (d) { me.say = d; }).catch(function () {});  // 8강부터 쓸 멘트
    intro.hidden = true;
    game.hidden = false;
    show();
    game.scrollIntoView({ block: "start" });
  }
  // "어떤 대결" + "단지 VS 단지" 두 줄. 첫 줄은 16강이면 정해 둔 말(q), 8강부터는 say 파일의 후보 중 이번 판에 나온 말과 덜 겹치는 것.
  function gwa(s) { var c = s.charCodeAt(s.length - 1) - 0xAC00; return s + (c >= 0 && c < 11172 && c % 28 ? "과 " : "와 "); }
  function pickSay(list) {  // 후보: [문구, 되풀이하면 심심한 낱말…]. '#'은 "○○ △△와 ○○ △△의 대결" 꼴이라는 표시
    var said = S.said.join("\n"), best = 1e9, out;
    list.forEach(function (c, n) {
      c.forEach(function (w, i) {
        n += (said.split(w).length - 1) * (w === "#" ? .6 : i ? 4 : 30);
      });
      if (n < best) { best = n; out = c; }
    });
    if (out[1] === "#") S.said.push("#");
    return out[0];
  }
  function question(A, B, id) {
    var list = S.size < 16 && S.say && S.say[id], t = S.size === 16 && S.t.q && S.t.q[S.i];
    if (list) t = pickSay(list);
    if (!t) t = A.u === B.u ? A.u + " 이웃 대결" : A.w && B.w ? gwa(A.w) + B.w + "의 대결" : "가격이 비슷한 집끼리 대결";  // 멘트 파일을 못 받았을 때
    S.said.push(t);
    return esc(t) + "<br>" + esc(A.n) + " VS " + esc(B.n);
  }
  function show() {
    var m = S.matches[S.i], A = D.apts[m[0]], B = D.apts[m[1]];
    var gap = A.t.concat(B.t).some(function (v) { return v == null; });
    var done = S.log.length;
    game.innerHTML =
      '<div class="wc-head"><a href="#" class="wc-back">← 주제 목록</a>' +
      "<b>" + esc(S.t.label) + " · " + S.t.c + "억 안팎</b>" +
      '<span class="wc-round">' + ROUND[S.size] + (S.size > 2 ? " " + (S.i + 1) + "/" + S.matches.length : "") + "</span></div>" +
      '<div class="wc-bar"><i style="width:' + (done / 15 * 100).toFixed(1) + '%"></i></div>' +
      '<p class="wc-q">' + question(A, B, pairKey(m[0], m[1])) + "</p>" +
      row("", col(m[0], card(m[0], 0)), col(m[1], card(m[1], 1))) + chart(A, B) +
      (A.g || B.g ? row("wc-maps", col(m[0], kmap(m[0])), col(m[1], kmap(m[1]))) : "") +
      '<p class="muted sm wc-help">' + (gap ? "‘-’는 중개거래가 없던 해입니다.<br>" : "") +
      "카드 가격은 최근 1년 기준이라 올해 숫자와 조금 다를 수 있습니다.</p>";
    game.querySelectorAll(".wc-card").forEach(function (b) {
      b.addEventListener("click", function () { pick(b.dataset.id); });
    });
    drawMaps();
  }
  function pick(w) {
    if (S.busy) return;
    S.busy = true;
    game.querySelectorAll(".wc-col").forEach(function (c) { c.classList.add(c.dataset.id === w ? "on" : "off"); });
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

  // ---------------------------------------------------------------- IPJI 유형(집 고르는 성향)
  // 고른 집과 떨어뜨린 집을 기준마다 견줘, 가장 한쪽으로 쏠린 기준을 유형으로 보여준다. 두 집이 비슷한 대결은 그 기준에서 세지 않는다.
  // 단지의 f: [동네 평당 시세, 역까지 거리, 1km 안 학원 수, 한강까지 거리]
  function ratio(a, b, m) {
    if (a == null || b == null) return 0;
    var r = Math.log(Math.max(a, 1) / Math.max(b, 1));
    return Math.abs(r) < Math.log(m) ? 0 : r;
  }
  function diff(a, b, m) { return a == null || b == null || Math.abs(a - b) < m ? 0 : a - b; }
  function rose(a, b) {  // 어느 집이 더 올랐나(%p). 두 집 다 거래가 있던 첫해부터 견준다(시작한 해가 다르면 내렸던 때부터 센 집이 더 오른 것처럼 나온다)
    for (var i = 0; i < a.t.length - 1; i++) if (a.t[i] != null && b.t[i] != null) return diff(a.p / a.t[i] * 100, b.p / b.t[i] * 100, 3);
    return 0;
  }
  function seoul(a) { return a.s.slice(0, 2) === "11" ? 1 : 0; }
  // 값이 같으면 비싼 동네 집은 대개 오래됐다. 그래서 구축형을 따로 두지 않고, 비싼 동네의 오래된 집과 덜 비싼 동네의 새 아파트가 붙은 대결만 세어 앞이면 상급지형, 뒤면 신축형으로 본다.
  function swap(a, b) { var x = ratio(a.f[0], b.f[0], 1.05); return x * diff(a.y, b.y, 3) < 0 ? x : 0; }
  var AXES = [  // [높은 쪽 유형, 설명, 낮은 쪽 유형, 설명, 비교]
    ["SANG", "새 아파트보다 비싼 동네", "SINC", "비싼 동네보다 새 아파트", swap],
    ["DANJ", "세대수가 더 많은 단지", "ADAM", "세대수가 더 적은 단지", function (a, b) { return a.h && b.h ? ratio(a.h, b.h, 1.2) : 0; }],
    ["TUJA", "그동안 더 많이 오른 집", "JUPJ", "그동안 덜 오른 집", rose],
    ["YEOK", "역이 더 가까운 집", "JOYO", "역에서 더 먼 집", function (a, b) { return -diff(a.f[1], b.f[1], 100); }],
    ["HAKG", "학원이 더 많은 동네", "", "", function (a, b) { return ratio(a.f[2], b.f[2], 1.25); }],
    ["SANG", "한강이 더 가까운 집", "", "", function (a, b) { return Math.min(a.f[3], b.f[3]) > 1500 ? 0 : -diff(a.f[3], b.f[3], 300); }],
    ["SANG", "경기·인천보다 서울", "", "", function (a, b) { return seoul(a) - seoul(b); }],
    ["KEUN", "더 넓은 집", "", "", function (a, b) { return a.py && b.py ? diff(a.a, b.a, 5) : 0; }]
  ];
  function lean(log) {  // [{c: 유형, say: 설명, k: 그쪽을 고른 수, n: 견줄 수 있던 대결 수, z: 쏠린 정도(한 번도 어긋나지 않으면 덤)}] 많이 쏠린 순
    var out = [];
    AXES.forEach(function (x) {
      var n = 0, up = 0, sum = 0, all = 0;
      log.forEach(function (m) {
        var d = x[4](D.apts[m.w], D.apts[m.w === m.a ? m.b : m.a]);
        if (d) { n++; if (d > 0) up++; sum += d; all += Math.abs(d); }
      });
      if (n < 3) return;
      var hi = (2 * up - n || sum) > 0, k = hi ? up : n - up, c = x[hi ? 0 : 2];
      if (c && (n > 3 || k === 3)) out.push({ c: c, say: x[hi ? 1 : 3], k: k, n: n, z: (2 * k - n) / Math.sqrt(n) + (hi ? sum : -sum) / all * 0.3 + (k === n ? 0.8 : 0) });
    });
    return out.sort(function (a, b) { return b.z - a.z; });
  }
  function typeOf(r) {  // 새 화면에 예전 data.json이 잠깐 남아 있으면 없을 수 있다
    var c = r.length && r[0].z >= 1.1 ? r[0].c : "GALD";  // 뚜렷한 기준이 없으면 갈대형
    return (D.types || []).filter(function (t) { return t.c === c; })[0];
  }
  function clan(t) { var g = []; D.types.forEach(function (x) { if (g.indexOf(x.g) < 0) g.push(x.g); }); return "wt" + (g.indexOf(t.g) + 1); }
  function mate(label, c) {
    var t = D.types.filter(function (x) { return x.c === c; })[0];
    return '<div class="' + clan(t) + '"><small>' + label + "</small><b>" + t.c + "</b> <span>" + esc(t.n) + "</span></div>";
  }
  function typeCard(log) {
    var r = lean(log), t = typeOf(r);
    if (!t) return "";
    return '<section class="wt ' + clan(t) + '"><div class="wt-top"><small>당신의 IPJI 유형은</small><div class="wt-c" role="img" aria-label="' + t.c + '">' +
      t.c.split("").map(function (x) { return "<i>" + x + "</i>"; }).join("") + "</div><b>" + esc(t.n) + "입니다</b><p>" + esc(t.s) + '</p><p class="wt-q">“' + esc(t.q) + "”</p></div>" +
      '<div class="wt-in"><h3>이렇게 골랐어요</h3><ul class="wt-bars">' + r.slice(0, 3).map(function (x) {
        return "<li>" + x.say + "<span>" + x.n + "번 중 " + x.k + '번</span><em><i style="width:' + (x.k / x.n * 100).toFixed(1) + '%"></i></em></li>';
      }).join("") + '</ul><p class="muted sm wt-n">견주기 어려운 대결은 빼고 셌어요.</p><h3>같이 집 보러 가면</h3><div class="wt-m">' + mate("찰떡궁합", t.good) + mate("티격태격", t.bad) + '</div><div id="wt-all"></div></div></section>';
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
      '<p class="sm"><a href="/apt/' + esc(a.s) + '/#m' + a.a + '">' + esc(a.n) + " 실거래가 자세히 보기 →</a></p></div>" +
      typeCard(S.log) + '<div id="wc-more"></div>';
    var y = typeOf(lean(S.log));
    if (y) {  // 유형 목록은 첫 화면 것을 그대로 쓰고 내 유형만 진하게
      var all = document.getElementById("wc-types").cloneNode(true);
      all.removeAttribute("id");
      all.querySelector("details").open = false;
      all.querySelector('[data-c="' + y.c + '"]').className = "me";
      document.getElementById("wt-all").appendChild(all);
    }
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
  function num(v) { v = Math.floor(+v); return v > 0 ? v : 0; }  // 집계 서버가 보낸 값은 숫자만 믿는다(글자가 섞여 와도 화면에 코드로 들어가지 않게)
  function pctTxt(m, n) { return n ? Math.round(m / n * 100) + "%" : "-"; }
  function stats(st, w, log, t) {
    var el = document.getElementById("wc-stat"), more = document.getElementById("wc-more");
    if (!el) return;
    var plays = num(st && st.plays);
    if (!st) {
      el.textContent = "아직 다른 참가자 집계를 불러올 수 없습니다. 잠시 후 다시 해 보세요.";
    } else if (!plays) {  // 새 주제를 올린 직후 집계 서버가 아직 새 대진표를 읽지 못한 동안
      el.textContent = "아직 참가자 집계가 없습니다. 잠시 후 다시 해 보세요.";
    } else {
      var m = num(st.champs && st.champs[w]);
      el.innerHTML = "참가자 <b>" + plays.toLocaleString() + "명</b> 중 <b>" + m.toLocaleString() + "명(" + pctTxt(m, plays) + ")</b>이 이 아파트를 우승으로 골랐어요.";
    }
    var html = "";
    if (plays) {
      var top = Object.keys(st.champs || {}).map(function (k) { return [k, num(st.champs[k])]; })
        .sort(function (x, y) { return y[1] - x[1]; }).slice(0, 5);
      html += '<h2>다른 참가자들이 고른 우승 아파트</h2><ol class="wc-rank">' + top.map(function (x) {
        var a = D.apts[x[0]] || { n: x[0], r: "" }, p = x[1] / plays * 100;
        return '<li class="' + (x[0] === w ? "me" : "") + '"><span class="wc-rn">' + esc(a.n) + ' <small class="muted">' + esc(a.r) + "</small></span>" +
          '<span class="wc-rb"><i style="width:' + p.toFixed(1) + '%"></i></span><span class="wc-rp">' + Math.round(p) + "%</span></li>";
      }).join("") + "</ol>";
    }
    var rows = function (size) {
      return log.filter(function (x) { return x.size === size; }).map(function (x) {
        var o = x.w === x.a ? x.b : x.a, s = st && st.pairs && st.pairs[pairKey(x.a, x.b)], same = 0, tot = 0;
        if (s) { tot = num(s[0]) + num(s[1]); same = num(x.w < o ? s[0] : s[1]); }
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
    var y = typeOf(lean(S.log));
    var text = (y ? "나의 IPJI 유형은 " + y.c + "(" + y.n + ")! " : "") + "아파트 월드컵 " + S.t.c + "억 우승은 " + a.n;
    var url = location.origin + "/worldcup/#t=" + S.t.id;
    if (navigator.share) return navigator.share({ title: "아파트 월드컵", text: text, url: url }).catch(function () {});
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
  var lastW = innerWidth;
  window.addEventListener("resize", function () {  // 휴대폰을 돌리거나 창 크기를 바꾸면 그래프만 다시 그린다
    var old = game.querySelector(".wc-one");
    if (!old || innerWidth === lastW) return;
    lastW = innerWidth;
    var m = S.matches[S.i];
    old.outerHTML = chart(D.apts[m[0]], D.apts[m[1]]);
  });
  fetch("/worldcup/data.json" + (V ? "?v=" + V : "")).then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    window.addEventListener("hashchange", route);
    route();
    if (D.api) api("/summary?v=" + D.v).then(function (s) {
      document.querySelectorAll(".wc-theme").forEach(function (el) {
        var n = num(s.plays && s.plays[el.dataset.t]);
        if (n) el.querySelector(".wc-plays").textContent = "참가 " + n.toLocaleString() + "명";
      });
    }).catch(function () {});
  });
})();

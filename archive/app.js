// News Feeder 아카이브. 데이터는 data/all.js 의 window.NF_DATA (tools/export_dashboard.py 가 생성)
(function () {
  "use strict";
  var DATA = window.NF_DATA || { index: { dates: [] }, days: {} };
  var SECTORS = ["반도체", "AI, 소프트웨어", "로봇, 자동화", "인터넷 플랫폼, 게임, 콘텐츠", "전자, 디스플레이",
    "2차전지", "자동차, 모빌리티", "에너지", "화학, 철강, 소재", "조선, 방산, 기계", "바이오, 헬스케어", "금융",
    "소비재, 유통, 식품", "건설, 부동산", "항공, 해운, 물류"];
  var CAT_COLOR = { "산업": "var(--cat-industry)", "증시": "var(--cat-market)",
    "Macro": "var(--cat-macro)" };
  var WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  var dates = DATA.index.dates.slice().sort();          // 오름차순
  var state = { date: dates[dates.length - 1], sector: null, q: "", range: 30 };

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function hl(s) {
    var t = esc(s);
    if (!state.q) return t;
    var q = esc(state.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return t.replace(new RegExp(q, "gi"), function (m) { return "<mark>" + m + "</mark>"; });
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? esc(u) : "#"; }
  function fmtDate(d, long) {
    var p = d.split("-"), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    return long ? "<b>" + (+p[1]) + "월 " + (+p[2]) + "일</b> " + WEEK[dt.getDay()] + "요일"
                : (+p[1]) + "." + (+p[2]) + " " + WEEK[dt.getDay()];
  }
  // v1 분류 "산업(가운뎃점)기업전략"은 산업으로 묶어 색과 집계를 맞춘다
  function isV1Industry(c) { return c.indexOf("기업전략") >= 0; }
  function catLabel(c) { return isV1Industry(c) ? "산업, 기업전략" : c; }
  function catColor(c) { return CAT_COLOR[isV1Industry(c) ? "산업" : c] || "var(--cat-other)"; }

  // ---------- 히트맵 ----------
  function heatWindow() { return dates.slice(-state.range); }
  function countFor(d, sector) {
    var day = DATA.days[d];
    return day ? day.items.filter(function (it) { return it.sector === sector; }).length : 0;
  }
  function renderHeat() {
    var win = heatWindow(), el = $("heat"), html = [], any = false;
    SECTORS.forEach(function (sec) {
      var counts = win.map(function (d) { return countFor(d, sec); });
      var total = counts.reduce(function (a, b) { return a + b; }, 0);
      if (total) any = true;
      html.push('<button type="button" class="name" data-sector="' + esc(sec) + '" aria-pressed="' + (state.sector === sec) +
        '" title="' + esc(sec) + '">' + esc(sec) + "</button>");
      html.push('<div class="cells" style="grid-template-columns:repeat(' + win.length + ',1fr)">' +
        win.map(function (d, i) {
          var n = Math.min(counts[i], 3);
          return '<button type="button" class="cell' + (d === state.date ? " today" : "") + '" data-n="' + n +
            '" data-date="' + d + '" data-sector="' + esc(sec) + '" aria-label="' + esc(fmtDate(d) + " " + sec + " " + counts[i] + "건") + '"></button>';
        }).join("") + "</div>");
      html.push('<div class="total"><span class="bar" style="width:' + Math.min(total * 6, 30) + 'px"></span>' + (total || "") + "</div>");
    });
    html.push('<div class="axis"><span>' + (win.length ? fmtDate(win[0]) : "") + "</span><span>" +
      (win.length ? fmtDate(win[win.length - 1]) : "") + "</span></div>");
    el.innerHTML = any ? html.join("") : '<p class="heat-empty">업종 분류가 있는 브리핑(v2, 2026-12-04 이후)이 쌓이면 여기에 표시됨</p>';
    // 표 보기
    var rows = SECTORS.map(function (sec) {
      var t = win.reduce(function (a, d) { return a + countFor(d, sec); }, 0);
      return "<tr><td>" + esc(sec) + '</td><td class="num">' + t + "</td></tr>";
    });
    $("heat-table").innerHTML = "<table><thead><tr><th>업종</th><th>최근 " + state.range + "일 기사 수</th></tr></thead><tbody>" +
      rows.join("") + "</tbody></table>";
  }

  // ---------- 분류 누적 ----------
  function renderMix() {
    var c = { "산업": 0, "증시": 0, "Macro": 0, "기타": 0 };
    dates.forEach(function (d) {
      DATA.days[d].items.forEach(function (it) {
        var k = isV1Industry(it.category) ? "산업" : (c.hasOwnProperty(it.category) ? it.category : "기타");
        c[k] += 1;
      });
    });
    var keys = [["산업", "var(--cat-industry)"], ["증시", "var(--cat-market)"], ["Macro", "var(--cat-macro)"],
      ["기타", "var(--cat-other)"]];
    var total = keys.reduce(function (a, k) { return a + c[k[0]]; }, 0) || 1;
    $("mix").innerHTML = '<div class="stack" role="img" aria-label="분류별 누적 기사 수">' +
      keys.filter(function (k) { return c[k[0]]; }).map(function (k) {
        return '<span class="seg-fill" style="flex:' + c[k[0]] + ";background:" + k[1] + '" title="' + k[0] + " " + c[k[0]] + '건"></span>';
      }).join("") + "</div><ul>" +
      keys.map(function (k) {
        return '<li><span class="key" style="background:' + k[1] + '"></span>' + (k[0] === "기타" ? "기타 (v1 M&A)" : k[0]) +
          '<span class="val">' + c[k[0]] + "건 " + Math.round(c[k[0]] / total * 100) + "%</span></li>";
      }).join("") + "</ul>";
  }

  // ---------- 기사 목록 ----------
  function entry(it, date) {
    var flags = [];
    if (it.exclusive) flags.push('<span class="flag">단독</span>');
    if (it.relaxed && it.relaxed.indexOf("reaction") >= 0) flags.push('<span class="flag">반응 기준 완화</span>');
    if (it.relaxed && it.relaxed.indexOf("sector_dup") >= 0) flags.push('<span class="flag">업종 중복 허용</span>');
    var label = it.label || catLabel(it.category);
    return '<li class="entry" style="--c:' + catColor(it.category) + '">' +
      '<p class="tag">' + esc(label) + (date ? '<span class="date">' + fmtDate(date) + "</span>" : "") + "</p>" +
      '<h3><a href="' + safeUrl(it.url) + '" target="_blank" rel="noopener">' + hl(it.headline) + "</a></h3>" +
      "<ul>" + it.lines.map(function (l) { return "<li>" + hl(l) + "</li>"; }).join("") + "</ul>" +
      '<div class="meta"><span>' + hl(it.source) + "</span>" +
      (it.coverage > 1 ? "<span>보도 매체 " + it.coverage + "곳</span>" : "") +
      (it.popular ? "<span>많이 본 기사 " + esc(it.popular) + "</span>" : "") + flags.join("") + "</div></li>";
  }

  function renderDay() {
    var day = DATA.days[state.date];
    if (!day) { $("view").innerHTML = '<p class="empty">브리핑이 아직 없음</p>'; return; }
    var cats = {};
    day.items.forEach(function (it) { var k = catLabel(it.category); cats[k] = (cats[k] || 0) + 1; });
    var sub = Object.keys(cats).map(function (k) { return k + " " + cats[k] + "건"; }).join(", ");
    var html = '<h1 class="dateline">' + fmtDate(state.date, true) + "</h1>" +
      '<p class="subline">' + sub + (day.version === 1 ? ", v1 형식(국내외 구분, 세 줄 요약)" : "") + "</p>";
    if (day.shortfall_reason) html += '<p class="notice">5건을 채우지 못한 날: ' + esc(day.shortfall_reason) + "</p>";
    html += '<ol class="entries">' + day.items.map(function (it) { return entry(it); }).join("") + "</ol>";
    html += '<div class="side">';
    if (day.blog_posts && day.blog_posts.length) {
      html += "<h2>메르의 블로그 새 글</h2><ul class=\"blog\">" + day.blog_posts.map(function (p) {
        return '<li><a href="' + safeUrl(p.url) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a><span class="time">' +
          esc((p.published_kst || "").slice(5)) + "</span></li>";
      }).join("") + "</ul>";
    }
    var r = day.weekly_report;
    if (r) {
      html += "<h2>이번 주 리포트</h2>";
      if (r.none_reason) {
        html += '<p class="empty">추천 리포트 없음: ' + esc(r.none_reason) + "</p>";
      } else {
        html += '<article class="report"><p class="who">' + esc(r.broker) + ", " + esc(r.date) + "</p>" +
          '<h3><a href="' + safeUrl(r.pdf_url) + '" target="_blank" rel="noopener">' + esc(r.company) + ": " + esc(r.title) + "</a></h3>" +
          '<p class="why">이번 주 이슈: ' + esc(r.issue) + (r.issue_basis ? " (" + esc(r.issue_basis) + ")" : "") + "</p>" +
          "<ul>" + (r.long_summary || r.lines).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></article>";
      }
    }
    $("view").innerHTML = html + "</div>";
  }

  function renderList(title, sub, pick) {
    var rows = [];
    dates.slice().reverse().forEach(function (d) {
      DATA.days[d].items.forEach(function (it) { if (pick(it)) rows.push(entry(it, d)); });
    });
    $("view").innerHTML = '<h1 class="dateline">' + esc(title) + '</h1><p class="subline">' + esc(sub) + ", " + rows.length +
      "건</p>" + (rows.length ? '<ol class="entries">' + rows.join("") + "</ol>" : '<p class="empty">해당 기사 없음</p>');
  }

  function render() {
    var i = dates.indexOf(state.date);
    $("prev").disabled = i <= 0;
    $("next").disabled = i < 0 || i >= dates.length - 1;
    $("date").value = state.date;
    if (state.q) {
      var q = state.q.toLowerCase();
      renderList("'" + state.q + "' 검색 결과", "헤드라인, 요약, 매체에서 찾음", function (it) {
        return (it.headline + " " + it.lines.join(" ") + " " + it.source).toLowerCase().indexOf(q) >= 0;
      });
    } else if (state.sector) {
      renderList(state.sector, "이 업종 기사 모아 보기, 최신순", function (it) { return it.sector === state.sector; });
    } else {
      renderDay();
    }
    renderHeat();
  }

  // ---------- 이벤트 ----------
  $("date").innerHTML = dates.slice().reverse().map(function (d) {
    return '<option value="' + d + '">' + fmtDate(d) + "</option>";
  }).join("");
  $("date").addEventListener("change", function (e) { state.date = e.target.value; state.sector = null; render(); });
  $("prev").addEventListener("click", function () { state.date = dates[dates.indexOf(state.date) - 1]; state.sector = null; render(); });
  $("next").addEventListener("click", function () { state.date = dates[dates.indexOf(state.date) + 1]; state.sector = null; render(); });
  var timer;
  $("q").addEventListener("input", function (e) {
    clearTimeout(timer);
    timer = setTimeout(function () { state.q = e.target.value.trim(); render(); }, 150);
  });
  document.querySelectorAll(".seg button").forEach(function (b) {
    b.addEventListener("click", function () {
      state.range = +b.dataset.range;
      document.querySelectorAll(".seg button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      renderHeat();
    });
  });
  $("heat").addEventListener("click", function (e) {
    var t = e.target.closest("button");
    if (!t) return;
    if (t.classList.contains("name")) {
      state.sector = state.sector === t.dataset.sector ? null : t.dataset.sector;
    } else {
      state.date = t.dataset.date; state.sector = null;
    }
    state.q = ""; $("q").value = "";
    render();
    $("main").focus({ preventScroll: true });
  });
  var tip = $("tip");
  $("heat").addEventListener("mousemove", function (e) {
    var t = e.target.closest(".cell");
    if (!t) { tip.hidden = true; return; }
    var day = DATA.days[t.dataset.date];
    var its = day ? day.items.filter(function (it) { return it.sector === t.dataset.sector; }) : [];
    tip.innerHTML = "<b>" + esc(fmtDate(t.dataset.date) + ", " + t.dataset.sector) + "</b>" +
      (its.length ? its.map(function (it) { return esc(it.headline); }).join("<br>") : "기사 없음");
    tip.hidden = false;
    var x = Math.min(e.clientX + 14, window.innerWidth - 310);
    tip.style.left = x + "px"; tip.style.top = (e.clientY + 14) + "px";
  });
  $("heat").addEventListener("mouseleave", function () { tip.hidden = true; });

  renderMix();
  render();
})();

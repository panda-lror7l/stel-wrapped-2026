(function () {
  "use strict";

  var D = window.WRAPPED_DATA;
  if (!D) return;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var slides = $$(".slide");
  var N = slides.length;
  var track = $("#track");
  var stage = $("#stage");
  var progress = $("#progress");
  var dots = $("#dots");
  var prevBtn = $("#prevBtn");
  var nextBtn = $("#nextBtn");
  var sidePrev = $("#sidePrev");
  var sideNext = $("#sideNext");
  var overviewBtn = $("#overviewBtn");
  var overview = $("#overview");
  var toastEl = $("#toast");
  var rankList = $("#rankList");
  var monthChart = $("#monthChart");
  var coverChips = $("#coverChips");
  var releaseList = $("#releaseList");
  var memberPicker = $("#memberPicker");
  var memberCard = $("#memberCard");
  var summaryCard = $("#summaryCard");

  var state = { slide: -1, memberId: null, overview: false };
  var toastTimer = null;

  /* ── 숫자·날짜 도구 ───────────────────────────────── */

  function fmt(n, dec) {
    var d = dec || 0;
    return Number(n).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function dateKo(iso) {
    if (!iso) return "";
    var p = iso.split("-");
    return parseInt(p[1], 10) + "월 " + parseInt(p[2], 10) + "일";
  }
  function dateDot(iso) {
    if (!iso) return "";
    return iso.slice(0, 10).replace(/-/g, ".");
  }
  function ymd(iso) {
    if (!iso) return "";
    return iso.replace(/-/g, ".");
  }
  function rangeLabel() {
    var a = D.meta.from.split("-"), b = D.meta.to.split("-");
    return a[0] + ". " + parseInt(a[1], 10) + ". " + parseInt(a[2], 10) + " — " + parseInt(b[1], 10) + ". " + parseInt(b[2], 10);
  }

  /* ── 색 계산 ─────────────────────────────────────── */

  function hexToRgb(hex) {
    var h = String(hex || "").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }
  function lum(hex) {
    var c = hexToRgb(hex);
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  }
  // 어두운 대표색은 글자·막대가 배경에 묻히니 밝게 올려 쓴다
  function tone(hex) {
    var l = lum(hex);
    if (l >= 0.56) return hex;
    var t = Math.min(0.8, (0.58 - l) * 1.35);
    var c = hexToRgb(hex);
    var m = function (v) { return Math.round(v + (255 - v) * t); };
    return "#" + [m(c[0]), m(c[1]), m(c[2])].map(function (v) { return (v < 16 ? "0" : "") + v.toString(16); }).join("");
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  }
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360; s /= 100; l /= 100;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function f(t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var rgb = [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(function (v) { return Math.round(v * 255); });
    return "#" + rgb.map(function (v) { return (v < 16 ? "0" : "") + v.toString(16); }).join("");
  }
  function partner(hex) {
    var c = hexToRgb(hex);
    var h = rgbToHsl(c[0], c[1], c[2]);
    return hslToHex(h[0] + 42, Math.max(55, Math.min(90, h[1] + 10)), Math.max(58, Math.min(74, h[2] + 10)));
  }

  function setTheme(accent, accent2) {
    var root = document.documentElement;
    var a2 = accent2 || partner(accent);
    root.style.setProperty("--accent", accent);
    root.style.setProperty("--accent-ink", tone(accent));
    root.style.setProperty("--accent-soft", rgba(accent, 0.45));
    root.style.setProperty("--accent-2", a2);
    root.style.setProperty("--accent-2-ink", tone(a2));
  }

  /* ── 데이터 채우기 ───────────────────────────────── */

  function setCounter(el, value, dec) {
    if (!el) return;
    el.dataset.count = value;
    el.dataset.decimals = dec || 0;
    el.textContent = fmt(value, dec || 0);
  }

  function sourceLine() {
    return "방송 기록 · 스텔 방송 기록(치지직 공개 다시보기, " + dateDot(D.meta.to) + " 기준) / 노래 · 스텔 노래찾기(" + dateDot(D.meta.songsUpdatedKst) + " 갱신) / 오리지널·멤버 정보 · 스텔 노트";
  }
  function noteLine() {
    return D.meta.note + " 12월은 " + parseInt(D.meta.to.slice(8), 10) + "일까지 집계했어요.";
  }

  function hydrate() {
    var t = D.totals, hl = D.highlights, s = D.songs, meta = D.meta;

    $("#introRange").textContent = rangeLabel();

    setCounter($("#totHours"), t.hours, 1);
    setCounter($("#totCount"), t.count, 0);
    setCounter($("#totSongs"), s.new2026.total, 0);
    setCounter($("#totMembers"), t.members, 0);
    $("#totAvgStream").textContent = "평균 " + fmt(t.avgStreamHours, 1) + "시간";
    $("#totSongsSub").textContent = "커버 " + fmt(s.new2026.cover) + " · 라이브 " + fmt(s.new2026.live);
    $("#totMembersSub").textContent = "4기 어비스 " + hl.gen4.names.length + "명 합류";
    $("#totFoot").innerHTML = "하루 평균 <b>" + fmt(t.avgPerDayHours, 1) + "시간</b> · <b>" + fmt(t.avgPerDayCount, 1) + "회</b> 방송 · 17시간 이상 방송 <b>" + t.long17 + "회</b>";

    $("#hotTitle").textContent = hl.hottestMonth.label;
    $("#insHot").textContent = hl.hottestMonth.label;
    $("#insHotSub").textContent = fmt(hl.hottestMonth.hours, 1) + "시간 · " + fmt(hl.hottestMonth.count) + "회";
    $("#insDay").textContent = dateKo(hl.busiestDay.date);
    $("#insDaySub").textContent = hl.busiestDay.count + "방송 · " + fmt(hl.busiestDay.hours, 1) + "시간";
    $("#insGen4").textContent = dateKo(hl.gen4.debut);
    $("#insGen4Sub").textContent = "데뷔 2개월 만에 " + fmt(Math.round(hl.gen4.hours)) + "시간";

    setCounter($("#songCoverBig"), s.new2026.cover, 0);
    $("#songSide").innerHTML =
      "<span><b>" + fmt(s.new2026.total) + "</b>개 새 노래 영상</span>" +
      "<span><b>" + fmt(s.new2026.live) + "</b>개 라이브 클립</span>" +
      "<span><b>" + fmt(s.new2026.original) + "</b>개 오리지널 영상</span>" +
      "<span><b>" + fmt(s.total) + "</b>개 전체 색인</span>";
    $("#relCount").textContent = s.releases2026.length + "곡";
    $("#songsFoot").textContent = "유튜브 업로드일 기준 · 커버 수는 2026년 새로 올라온 커버 영상(공식 채널 " + s.officialCover2026 + "개 별도) · 오리지널 발매일은 스텔 노트 곡 목록 기준 · 전체 색인은 " + dateDot(meta.songsUpdatedKst) + " 갱신";

    $("#endSources").textContent = sourceLine();
    $("#endNote").textContent = noteLine();
  }

  /* ── 오프닝 꾸밈 ─────────────────────────────────── */

  function buildOrbit() {
    var box = $("#introOrbit");
    var pos = [
      [9, 15, 42], [24, 8, 32], [89, 15, 44], [74, 8, 30],
      [7, 43, 34], [93, 42, 36], [12, 75, 42], [89, 77, 38],
      [26, 91, 32], [73, 92, 34], [50, 6, 26], [8, 60, 24],
      [92, 60, 28], [38, 95, 24], [63, 95, 28]
    ];
    var html = "";
    for (var i = 0; i < D.members.length && i < pos.length; i++) {
      var m = D.members[i], p = pos[i];
      html += '<span class="orb-chip" style="left:' + p[0] + '%;top:' + p[1] + '%;--s:' + p[2] + 'px;' +
        '--dur:' + (5.2 + (i % 5) * 0.55) + 's;--delay:' + ((i * 0.37) % 2.2).toFixed(2) + 's;' +
        '--chip-bg:' + rgba(m.color, 0.2) + ';--chip-line:' + rgba(tone(m.color), 0.42) + '">' + m.emoji + "</span>";
    }
    box.innerHTML = html;
  }

  /* ── 랭킹 ────────────────────────────────────────── */

  function memberById(id) {
    for (var i = 0; i < D.members.length; i++) if (D.members[i].id === id) return D.members[i];
    return null;
  }
  function rankedMembers() {
    return D.ranking.map(function (r) { return memberById(r.id); });
  }

  function buildRanking() {
    var top = rankedMembers();
    var max = top[0].hours;
    rankList.innerHTML = top.map(function (m, i) {
      var w = Math.max(2, m.hours / max * 100);
      return '<li class="rank-item' + (i < 3 ? " top" : "") + '" style="--c:' + m.color + ';--tone:' + tone(m.color) + ';--w:' + w.toFixed(2) + '%;--d:' + (i * 38) + '">' +
        '<div class="rank-top">' +
          '<span class="rank-no">' + (i + 1) + "</span>" +
          '<span class="rank-name"><span class="rank-emoji" aria-hidden="true">' + m.emoji + "</span>" + esc(m.name) + "</span>" +
          '<span class="rank-val">' + fmt(m.hours, 1) + "<small>시간</small><small class=\"rc\">" + m.count + "회</small></span>" +
        "</div>" +
        '<div class="rank-bar"><i></i></div>' +
      "</li>";
    }).join("");
  }

  /* ── 월별 차트 ───────────────────────────────────── */

  function buildMonths() {
    var max = 0;
    D.months.forEach(function (m) { if (m.hours > max) max = m.hours; });
    var hotKey = D.highlights.hottestMonth.key;
    monthChart.innerHTML = D.months.map(function (m, i) {
      var hot = m.key === hotKey;
      var ratio = Math.max(0.03, m.hours / max);
      var label = m.label + (m.partial ? "*" : "");
      return '<div class="m-col' + (hot ? " hot" : "") + (m.partial ? " partial" : "") + '" style="--h:' + ratio.toFixed(3) + ';--d:' + (i * 42) + '" title="' + label + " · " + fmt(m.hours, 1) + "시간 · " + m.count + '회">' +
        '<span class="m-val">' + fmt(m.hours, 1) + "h</span>" +
        '<div class="m-bar-wrap"><div class="m-bar"></div></div>' +
        '<span class="m-label">' + label + "</span>" +
      "</div>";
    }).join("");
  }

  /* ── 노래 & 커버 ─────────────────────────────────── */

  function artistLabel(a) {
    return a === "STELLIVE" ? "스텔라이브" : a;
  }

  function buildSongs() {
    coverChips.innerHTML = D.songs.coverRank2026.slice(0, 6).map(function (c) {
      return '<span class="cover-chip" style="--tone:' + tone(c.color) + '"><span aria-hidden="true">' + c.emoji + "</span>" + esc(c.name) + " <b>" + c.count + "곡</b></span>";
    }).join("");

    releaseList.innerHTML = D.songs.releases2026.map(function (r) {
      var d = r.date.slice(5).replace("-", ".");
      return '<li class="rel-item" title="' + esc(r.orig) + '">' +
        '<span class="rel-date">' + d + "</span>" +
        '<span class="rel-title">' + esc(r.title) + "</span>" +
        '<span class="rel-artist">' + esc(artistLabel(r.artist)) + "</span>" +
      "</li>";
    }).join("");
  }

  /* ── 멤버 카드 ───────────────────────────────────── */

  function buildPicker() {
    memberPicker.innerHTML = D.members.map(function (m) {
      return '<button type="button" class="m-chip" role="tab" data-id="' + m.id + '" style="--chip:' + m.color + ";--chip-ink:" + tone(m.color) + ";--chip-soft:" + rgba(m.color, 0.3) + '">' +
        '<span class="e" aria-hidden="true">' + m.emoji + "</span>" + esc(m.short) + "</button>";
    }).join("");
    memberPicker.addEventListener("click", function (e) {
      var b = e.target.closest(".m-chip");
      if (!b) return;
      selectMember(b.dataset.id, true);
    });
  }

  function renderMemberCard(m) {
    var tags = '<span class="mc-tag">' + esc(m.gen + " · " + m.unit) + "</span>" +
      '<span class="mc-tag rank">방송 시간 ' + m.rank + "위</span>";
    if (m.gen === "4기") tags += '<span class="mc-tag new">2026 데뷔</span>';

    var meta = [];
    if (m.debut) meta.push("데뷔 " + ymd(m.debut));
    if (m.birthday) meta.push("생일 " + m.birthday.replace("-", "."));
    if (m.fan) meta.push("팬덤 " + m.fan);
    if (m.songs2026.cover > 0) meta.push("커버 " + m.songs2026.cover + "곡");
    if (m.songs2026.original > 0) meta.push("오리지널 " + m.songs2026.original + "곡");
    if (m.songs2026.total > 0) meta.push("노래 영상 " + m.songs2026.total + "개");

    var longest = "";
    if (m.longest) {
      longest = '<p class="mc-longest"><span class="lc-tag">최장 방송</span> <b>' + fmt(m.longest.hours, 1) + "시간</b> · " +
        dateKo(m.longest.date) + " · " + esc(m.longest.title) + "</p>";
    }

    memberCard.style.setProperty("--mc", m.color);
    memberCard.style.setProperty("--mc-ink", tone(m.color));
    memberCard.innerHTML =
      '<div class="mc-inner">' +
        '<div class="mc-top">' +
          '<div class="mc-id">' +
            '<div class="mc-tags">' + tags + "</div>" +
            '<h3 class="mc-name">' + esc(m.name) + "</h3>" +
            (m.nameEn ? '<span class="mc-en">' + esc(m.nameEn) + "</span>" : "") +
            '<div class="mc-hours"><strong>' + fmt(m.hours, 1) + "</strong><span>시간</span><small>2026년 방송 시간</small></div>" +
          "</div>" +
          '<div class="mc-art">' +
            '<span class="mc-emoji" aria-hidden="true">' + m.emoji + "</span>" +
            '<img src="' + m.img + '" alt="' + esc(m.name) + '" decoding="async">' +
          "</div>" +
        "</div>" +
        '<div class="mc-stats">' +
          "<div><b>" + m.count + "회</b><span>방송 횟수</span></div>" +
          "<div><b>" + fmt(m.avgHours, 1) + "시간</b><span>평균 방송</span></div>" +
          "<div><b>" + fmt(m.share, 1) + "%</b><span>전체 비중</span></div>" +
          "<div><b>" + fmt(m.longest.hours, 1) + "시간</b><span>최장 방송</span></div>" +
        "</div>" +
        longest +
        (meta.length ? '<div class="mc-meta">' + meta.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>" : "") +
      "</div>";

    memberCard.classList.remove("swap");
    void memberCard.offsetWidth;
    memberCard.classList.add("swap");
  }

  function updateSummary() {
    var m = memberById(state.memberId);
    var t = D.totals;
    summaryCard.innerHTML =
      '<div class="sc-head"><span>2026 STELLIVE WRAPPED</span><span class="badge tiny">비공식 팬 제작</span></div>' +
      '<div class="sc-year">2026</div>' +
      '<div class="sc-totals">' +
        "<span><b>" + fmt(t.hours, 1) + "</b>시간 방송</span>" +
        "<span><b>" + fmt(t.count) + "</b>회</span>" +
        "<span><b>" + fmt(D.songs.new2026.total) + "</b>개 새 노래 영상</span>" +
      "</div>" +
      '<div class="sc-member" style="--mc:' + m.color + ";--mc-ink:" + tone(m.color) + ";--mc-soft:" + rgba(m.color, 0.28) + '">' +
        '<span class="sc-ava" aria-hidden="true">' + m.emoji + "</span>" +
        '<div class="sc-mid">' +
          '<div class="sc-mname">' + esc(m.name) + "</div>" +
          '<div class="sc-mstat">방송 시간 ' + m.rank + "위 · " + m.count + "회 · 최장 " + fmt(m.longest.hours, 1) + "시간</div>" +
        "</div>" +
        '<span class="sc-mhours">' + fmt(m.hours, 1) + "시간</span>" +
      "</div>" +
      '<div class="sc-emojis" aria-hidden="true">' + D.members.map(function (x) { return '<span title="' + esc(x.name) + '">' + x.emoji + "</span>"; }).join("") + "</div>" +
      '<div class="sc-url">panda-lror7l.github.io/stel-wrapped-2026</div>';
  }

  function selectMember(id, fromUser) {
    var m = memberById(id);
    if (!m) return;
    state.memberId = id;
    $$(".m-chip").forEach(function (b) {
      var on = b.dataset.id === id;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    renderMemberCard(m);
    updateSummary();
    if (state.slide === 5) setTheme(m.color, partner(m.color));
    if (fromUser) {
      try { history.replaceState(null, "", shareUrl()); } catch (e) {}
    }
  }

  /* ── 전체 요약 ───────────────────────────────────── */

  function buildOverview() {
    var t = D.totals, hl = D.highlights, s = D.songs;
    var top = rankedMembers();
    var max = top[0].hours;

    var rankHTML = top.map(function (m, i) {
      var w = Math.max(2, m.hours / max * 100).toFixed(1);
      return '<div class="ov-rank-row" style="--c:' + m.color + ";--tone:" + tone(m.color) + ";--w:" + w + '%">' +
        '<span class="ov-rank-no">' + (i + 1) + "</span>" +
        '<span class="ov-rank-emoji" aria-hidden="true">' + m.emoji + "</span>" +
        '<span class="ov-rank-name">' + esc(m.name) + "</span>" +
        '<span class="ov-rank-bar"><i></i></span>' +
        '<span class="ov-rank-val">' + fmt(m.hours, 1) + "시간<small>" + m.count + "회</small></span>" +
      "</div>";
    }).join("");

    var monthsHTML = D.months.map(function (m) {
      var hot = m.key === hl.hottestMonth.key;
      return '<div class="ov-month' + (hot ? " hot" : "") + '">' +
        "<b>" + m.label + (m.partial ? " *" : "") + "</b>" +
        "<strong>" + fmt(m.hours, 1) + "h</strong>" +
        "<span>" + fmt(m.count) + "회</span>" +
      "</div>";
    }).join("");

    var coversHTML = s.coverRank2026.slice(0, 14).map(function (c) {
      return '<span class="cover-chip" style="--tone:' + tone(c.color) + '"><span aria-hidden="true">' + c.emoji + "</span>" + esc(c.name) + " <b>" + c.count + "곡</b></span>";
    }).join("");

    var releasesHTML = s.releases2026.map(function (r) {
      return '<li class="rel-item" title="' + esc(r.orig) + '"><span class="rel-date">' + r.date.slice(5).replace("-", ".") + '</span><span class="rel-title">' + esc(r.title) + '</span><span class="rel-artist">' + esc(artistLabel(r.artist)) + "</span></li>";
    }).join("");

    var membersHTML = top.map(function (m) {
      return '<button type="button" class="ov-member" data-member="' + m.id + '" style="--mc:' + m.color + ";--mc-ink:" + tone(m.color) + ";--mc-soft:" + rgba(m.color, 0.28) + '" aria-label="' + esc(m.name) + ' 멤버 결산 보기">' +
        '<span class="ov-ava"><img src="' + m.img + '" alt="" loading="lazy"></span>' +
        '<span class="ov-m-name">' + esc(m.name) + " <small>" + esc(m.gen) + "</small></span>" +
        '<span class="ov-m-stat"><b>' + fmt(m.hours, 1) + "시간</b></span>" +
        '<span class="ov-m-sub">' + m.count + "회 방송 · " + m.rank + "위</span>" +
      "</button>";
    }).join("");

    $("#ovWrap").innerHTML =
      '<div class="ov-hero">' +
        '<p class="eyebrow">2026 STELLIVE WRAPPED</p>' +
        "<h1>2026년 스텔라이브<br>연말 결산 전체 요약</h1>" +
        '<p class="ov-lead">' + rangeLabel() + " · 스텔라이브 15명의 방송과 노래를 한 장씩 접은 스토리를 여기서 한눈에 볼 수 있어요. 비공식 팬 제작 페이지입니다.</p>" +
        '<div class="ov-hero-actions"><button type="button" class="btn primary" data-close="1">스토리로 보기</button></div>' +
      "</div>" +

      '<section class="ov-sec">' +
        '<div class="ov-head"><div><h2>한 해 총합</h2></div><button type="button" class="ov-jump" data-slide="1">스토리로 보기 →</button></div>' +
        '<div class="ov-stats">' +
          '<div class="ov-stat"><small>총 방송 시간</small><strong>' + fmt(t.hours, 1) + '시간</strong><span>하루 평균 ' + fmt(t.avgPerDayHours, 1) + "시간</span></div>" +
          '<div class="ov-stat"><small>방송 횟수</small><strong>' + fmt(t.count) + '회</strong><span>평균 ' + fmt(t.avgStreamHours, 1) + "시간 · 하루 " + fmt(t.avgPerDayCount, 1) + "회</span></div>" +
          '<div class="ov-stat"><small>2026 새 노래 영상</small><strong>' + fmt(s.new2026.total) + '개</strong><span>커버 ' + s.new2026.cover + " · 라이브 " + fmt(s.new2026.live) + " · 오리지널 " + s.new2026.original + "</span></div>" +
          '<div class="ov-stat"><small>함께한 멤버</small><strong>' + t.members + '명</strong><span>4기 어비스 ' + hl.gen4.names.length + "명 합류</span></div>" +
        "</div>" +
        '<p class="ov-note">' + esc(noteLine()) + "</p>" +
      "</section>" +

      '<section class="ov-sec">' +
        '<div class="ov-head"><div><h2>방송 시간 랭킹 TOP 15</h2><p>2026년 방송 시간 합계 기준</p></div><button type="button" class="ov-jump" data-slide="2">스토리로 보기 →</button></div>' +
        '<div class="ov-rank">' + rankHTML + "</div>" +
      "</section>" +

      '<section class="ov-sec">' +
        '<div class="ov-head"><div><h2>월별 방송 열기</h2><p>가장 뜨거웠던 달은 ' + hl.hottestMonth.label + " · " + fmt(hl.hottestMonth.hours, 1) + "시간 · " + hl.hottestMonth.count + "회</p></div><button type=\"button\" class=\"ov-jump\" data-slide=\"3\">스토리로 보기 →</button></div>" +
        '<div class="ov-months">' + monthsHTML + "</div>" +
        '<p class="ov-note">* 12월은 ' + parseInt(D.meta.to.slice(8), 10) + "일까지 집계 · 하루 방송 시간이 가장 길었던 날은 " + dateKo(hl.busiestDay.date) + "(" + hl.busiestDay.count + "방송 · " + fmt(hl.busiestDay.hours, 1) + "시간)</p>" +
      "</section>" +

      '<section class="ov-sec">' +
        '<div class="ov-head"><div><h2>노래 &amp; 커버</h2><p>스텔 노래찾기 색인 · 유튜브 업로드일 기준</p></div><button type="button" class="ov-jump" data-slide="4">스토리로 보기 →</button></div>' +
        '<div class="ov-songs">' +
          '<div class="ov-song-card"><h3>2026년 새 커버 영상 ' + s.new2026.cover + "개 · 전체 색인 " + fmt(s.total) + "개</h3><div class=\"cover-chips\">" + coversHTML + "</div></div>" +
          '<div class="ov-song-card"><h3>2026 오리지널 발매 ' + s.releases2026.length + '곡</h3><ul class="release-list">' + releasesHTML + "</ul></div>" +
        "</div>" +
      "</section>" +

      '<section class="ov-sec">' +
        '<div class="ov-head"><div><h2>15명 멤버별 결산</h2><p>멤버를 누르면 그 멤버 카드로 스토리를 이어서 볼 수 있어요</p></div><button type="button" class="ov-jump" data-slide="5">스토리로 보기 →</button></div>' +
        '<div class="ov-members">' + membersHTML + "</div>" +
      "</section>" +

      '<div class="ov-foot">' +
        '<p class="unofficial">비공식 팬 제작 페이지 · 스텔라이브 및 치지직과 관계없는 팬 결산입니다.</p>' +
        '<p class="source">' + esc(sourceLine()) + "</p>" +
        '<p class="source">' + esc(noteLine()) + "</p>" +
      "</div>";
  }

  /* ── 슬라이드 이동 ───────────────────────────────── */

  function applyThemeForSlide(i) {
    if (i === 5) {
      var m = memberById(state.memberId);
      if (m) { setTheme(m.color, partner(m.color)); return; }
    }
    setTheme(slides[i].dataset.accent, slides[i].dataset.accent2);
  }

  function animateCount(el) {
    var target = parseFloat(el.dataset.count);
    var dec = parseInt(el.dataset.decimals || "0", 10);
    if (!isFinite(target)) return;
    if (reduced) { el.textContent = fmt(target, dec); return; }
    var t0 = performance.now(), dur = 1000;
    if (el._raf) cancelAnimationFrame(el._raf);
    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * e, dec);
      if (p < 1) el._raf = requestAnimationFrame(step);
      else el.textContent = fmt(target, dec);
    }
    el.textContent = fmt(0, dec);
    el._raf = requestAnimationFrame(step);
  }

  function goTo(i, opts) {
    var force = opts && opts.force;
    i = Math.max(0, Math.min(N - 1, i));
    if (i === state.slide && !force) return;
    var prev = state.slide;
    state.slide = i;

    track.style.transform = "translate3d(-" + (i * 100) + "%,0,0)";
    slides.forEach(function (s, k) {
      var on = k === i;
      s.classList.toggle("active", on);
      s.setAttribute("aria-hidden", on ? "false" : "true");
      if (on) s.removeAttribute("inert"); else s.setAttribute("inert", "");
    });
    $$(".prog", progress).forEach(function (b, k) {
      b.classList.toggle("on", k === i);
      b.classList.toggle("done", k < i);
      b.setAttribute("aria-selected", k === i ? "true" : "false");
    });
    $$(".dot", dots).forEach(function (b, k) { b.classList.toggle("on", k === i); });

    prevBtn.disabled = i === 0;
    sidePrev.disabled = i === 0;
    nextBtn.setAttribute("aria-label", i === N - 1 ? "처음으로" : "다음 슬라이드");
    sideNext.setAttribute("aria-label", i === N - 1 ? "처음으로" : "다음 슬라이드");

    applyThemeForSlide(i);

    var counters = $$("[data-count]", slides[i]);
    counters.forEach(function (el) {
      if (reduced) el.textContent = fmt(parseFloat(el.dataset.count), parseInt(el.dataset.decimals || "0", 10));
      else animateCount(el);
    });

    if (prev !== i && slides[i]) slides[i].scrollTop = 0;
  }

  function step(dir) {
    if (dir > 0 && state.slide === N - 1) { goTo(0); return; }
    goTo(state.slide + dir);
  }

  /* ── 공유·복사·이미지 저장 ────────────────────────── */

  function shareUrl() {
    var url = new URL(window.location.href);
    if (state.memberId) url.searchParams.set("m", state.memberId);
    return url.toString();
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 2200);
  }

  function copyLink() {
    var url = shareUrl();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = url; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      toast(ok ? "링크를 복사했어요" : "링크를 복사하지 못했어요");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast("링크를 복사했어요"); }, fallback);
    } else fallback();
  }

  function share() {
    var m = memberById(state.memberId);
    var url = shareUrl();
    var text = "2026 스텔라이브 연말 결산 — " + m.name + " " + fmt(m.hours, 1) + "시간 · 비공식 팬 제작";
    if (navigator.share) {
      navigator.share({ title: "2026 STELLIVE WRAPPED", text: text, url: url }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyLink();
      });
      return;
    }
    copyLink();
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function circle(g, x, y, r) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath();
  }

  function makeShareCanvas() {
    var m = memberById(state.memberId), t = D.totals;
    var c = document.createElement("canvas");
    c.width = 1080; c.height = 1350;
    var g = c.getContext("2d");
    var F = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", sans-serif';
    var accent = m.color, accentInk = tone(m.color), accent2 = partner(m.color);

    var bg = g.createLinearGradient(0, 0, 1080, 1350);
    bg.addColorStop(0, "#12122a"); bg.addColorStop(.5, "#0a0a14"); bg.addColorStop(1, "#07070c");
    g.fillStyle = bg; g.fillRect(0, 0, 1080, 1350);

    function blob(x, y, r, color, alpha) {
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, rgba(color, alpha)); rg.addColorStop(1, rgba(color, 0));
      g.fillStyle = rg; g.fillRect(0, 0, 1080, 1350);
    }
    blob(160, 120, 640, accent, .6);
    blob(950, 1130, 620, accent2, .42);

    g.strokeStyle = "rgba(255,255,255,.14)"; g.lineWidth = 2;
    roundRect(g, 44, 44, 992, 1262, 44); g.stroke();

    // 상단 라벨·배지
    g.fillStyle = "rgba(255,255,255,.78)";
    g.font = "800 28px " + F;
    g.fillText("2026 STELLIVE WRAPPED", 90, 140);

    g.font = "700 24px " + F;
    var badge = "비공식 팬 제작";
    var bw = g.measureText(badge).width + 40;
    roundRect(g, 990 - bw, 104, bw, 48, 24);
    g.fillStyle = "rgba(255,255,255,.09)"; g.fill();
    g.strokeStyle = "rgba(255,255,255,.26)"; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = "#fff"; g.textAlign = "center";
    g.fillText(badge, 990 - bw / 2, 137);
    g.textAlign = "left";

    // 큰 해
    g.fillStyle = "#ffffff";
    g.font = "900 206px " + F;
    g.fillText("2026", 82, 362);
    g.font = "900 52px " + F;
    g.fillStyle = rgba(tone(accentInk), .95);
    g.textAlign = "right";
    g.fillText("WRAPPED", 988, 338);
    g.textAlign = "left";

    g.fillStyle = accentInk;
    roundRect(g, 90, 392, 104, 9, 5); g.fill();

    g.fillStyle = "rgba(255,255,255,.94)";
    g.font = "800 50px " + F;
    g.fillText("2026년, 이만큼 함께했어요", 88, 486);
    g.fillStyle = "rgba(255,255,255,.58)";
    g.font = "500 27px " + F;
    g.fillText(rangeLabel() + " · 치지직 공개 다시보기 기준", 90, 540);

    // 총합 카드
    roundRect(g, 84, 590, 912, 220, 32);
    g.fillStyle = "rgba(255,255,255,.065)"; g.fill();
    g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = "600 25px " + F;
    g.fillText("2026년 총 방송 시간", 122, 646);
    g.fillStyle = "#fff"; g.font = "900 90px " + F;
    g.fillText(fmt(t.hours, 1) + "시간", 118, 752);
    g.textAlign = "right";
    g.fillStyle = "rgba(255,255,255,.86)"; g.font = "800 33px " + F;
    g.fillText(fmt(t.count) + "회 방송", 956, 692);
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = "600 26px " + F;
    g.fillText("하루 평균 " + fmt(t.avgPerDayHours, 1) + "시간", 956, 742);
    g.textAlign = "left";

    // 멤버 카드
    roundRect(g, 84, 838, 912, 250, 32);
    g.fillStyle = rgba(accent, .2); g.fill();
    g.strokeStyle = rgba(accentInk, .9); g.lineWidth = 3; g.stroke();

    circle(g, 180, 963, 58);
    g.fillStyle = rgba(accent, .4); g.fill();
    g.strokeStyle = accentInk; g.lineWidth = 3; g.stroke();
    g.textAlign = "center";
    g.font = "500 56px " + F; g.fillStyle = "#fff";
    g.fillText(m.emoji, 180, 984);
    g.textAlign = "left";

    g.fillStyle = "#fff"; g.font = "900 43px " + F;
    g.fillText(m.name, 266, 940);
    g.fillStyle = "rgba(255,255,255,.72)"; g.font = "600 25px " + F;
    g.fillText("방송 시간 " + m.rank + "위 · " + m.count + "회 · 최장 " + fmt(m.longest.hours, 1) + "시간", 266, 986);
    g.fillStyle = accentInk; g.font = "900 58px " + F;
    g.fillText(fmt(m.hours, 1) + "시간", 264, 1062);

    // 멤버 칩
    g.font = "700 23px " + F;
    var cx = 90, cy = 1118, gap = 8, ch = 42;
    D.members.forEach(function (mm) {
      var label = mm.short;
      var tw = g.measureText(label).width;
      var w = tw + 34;
      if (cx + w > 990) { cx = 90; cy += ch + gap; }
      roundRect(g, cx, cy, w, ch, 21);
      g.fillStyle = rgba(mm.color, .32); g.fill();
      g.strokeStyle = rgba(tone(mm.color), .5); g.lineWidth = 1.5; g.stroke();
      g.fillStyle = "#fff";
      g.fillText(label, cx + 17, cy + 29);
      cx += w + gap;
    });

    // 하단
    g.fillStyle = "rgba(255,255,255,.52)"; g.font = "600 24px " + F;
    g.fillText("panda-lror7l.github.io/stel-wrapped-2026", 90, 1280);
    g.textAlign = "right";
    g.fillStyle = "rgba(255,255,255,.4)"; g.font = "500 21px " + F;
    g.fillText("비공식 팬 결산 · 스텔라이브 공식 아님", 990, 1280);
    g.textAlign = "left";
    return c;
  }

  function saveImage() {
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { renderAndSave(); });
    } else {
      renderAndSave();
    }
  }

  function renderAndSave() {
    try {
      var canvas = makeShareCanvas();
      var name = "stel-wrapped-2026.png";
      function download(url, revoke) {
        var a = document.createElement("a");
        a.href = url; a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        if (revoke) setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        toast("요약 카드 이미지를 저장했어요");
      }
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) { download(canvas.toDataURL("image/png"), false); return; }
          download(URL.createObjectURL(blob), true);
        }, "image/png");
      } else {
        download(canvas.toDataURL("image/png"), false);
      }
    } catch (e) {
      toast("이미지를 만들지 못했어요");
    }
  }

  /* ── 전체 요약 열고 닫기 ─────────────────────────── */

  function openOverview() {
    overview.hidden = false;
    overview.classList.add("open");
    document.body.classList.add("ov-open");
    overviewBtn.setAttribute("aria-pressed", "true");
    overviewBtn.querySelector("span").textContent = "스토리로 보기";
    overview.scrollTop = 0;
    state.overview = true;
  }
  function closeOverview(slideIdx) {
    overview.classList.remove("open");
    overview.hidden = true;
    document.body.classList.remove("ov-open");
    overviewBtn.setAttribute("aria-pressed", "false");
    overviewBtn.querySelector("span").textContent = "전체 요약";
    state.overview = false;
    if (typeof slideIdx === "number") goTo(slideIdx, { force: true });
    else goTo(state.slide, { force: true });
  }

  /* ── 이벤트 연결 ─────────────────────────────────── */

  function buildNav() {
    var ph = "", dh = "";
    for (var i = 0; i < N; i++) {
      ph += '<button type="button" class="prog" role="tab" aria-label="' + (i + 1) + '번째 슬라이드" aria-selected="false" data-i="' + i + '"><i></i></button>';
      dh += '<button type="button" class="dot" role="tab" aria-label="' + (i + 1) + '번째 슬라이드" aria-selected="false" data-i="' + i + '"></button>';
    }
    progress.innerHTML = ph;
    dots.innerHTML = dh;
    progress.addEventListener("click", function (e) {
      var b = e.target.closest(".prog");
      if (b) goTo(parseInt(b.dataset.i, 10));
    });
    dots.addEventListener("click", function (e) {
      var b = e.target.closest(".dot");
      if (b) goTo(parseInt(b.dataset.i, 10));
    });

    prevBtn.addEventListener("click", function () { goTo(state.slide - 1); });
    sidePrev.addEventListener("click", function () { goTo(state.slide - 1); });
    nextBtn.addEventListener("click", function () { step(1); });
    sideNext.addEventListener("click", function () { step(1); });

    overviewBtn.addEventListener("click", function () {
      if (state.overview) closeOverview(); else openOverview();
    });
    $("#ovCloseBtn").addEventListener("click", function () { closeOverview(); });
    overview.addEventListener("click", function (e) {
      var close = e.target.closest("[data-close]");
      if (close) { closeOverview(); return; }
      var jump = e.target.closest(".ov-jump");
      if (jump) { closeOverview(parseInt(jump.dataset.slide, 10)); return; }
      var mem = e.target.closest(".ov-member");
      if (mem) {
        selectMember(mem.dataset.member, true);
        closeOverview(5);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.target && e.target.closest && e.target.closest("input,textarea,select")) return;
      if (state.overview) {
        if (e.key === "Escape") closeOverview();
        return;
      }
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); step(1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goTo(state.slide - 1); }
      else if (e.key === "Home") { goTo(0); }
      else if (e.key === "End") { goTo(N - 1); }
    });

    // 손가락으로 넘기기
    var tX = null, tY = null;
    stage.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { tX = null; return; }
      if (e.target.closest("button,a,input,select,textarea")) { tX = null; return; }
      tX = e.touches[0].clientX;
      tY = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (tX == null) return;
      var dx = e.changedTouches[0].clientX - tX;
      var dy = e.changedTouches[0].clientY - tY;
      tX = null;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.35) step(dx < 0 ? 1 : -1);
    }, { passive: true });

    $("#replayBtn").addEventListener("click", function () { goTo(0); });
    $("#shareBtn").addEventListener("click", share);
    $("#copyBtn").addEventListener("click", copyLink);
    $("#saveBtn").addEventListener("click", saveImage);
  }

  /* ── 시작 ─────────────────────────────────────────── */

  function init() {
    hydrate();
    buildOrbit();
    buildRanking();
    buildMonths();
    buildSongs();
    buildPicker();
    buildOverview();
    buildNav();

    var top = rankedMembers();
    var param = null;
    try { param = new URLSearchParams(window.location.search).get("m"); } catch (e) {}
    var initial = param && memberById(param) ? param : top[0].id;
    selectMember(initial, false);

    requestAnimationFrame(function () {
      goTo(0, { force: true });
    });
  }

  init();
})();

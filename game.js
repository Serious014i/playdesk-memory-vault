(function () {
  "use strict";
  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");
  var stageVal = document.getElementById("stageVal");
  var movesVal = document.getElementById("movesVal");
  var scoreVal = document.getElementById("scoreVal");
  var resetBtn = document.getElementById("resetBtn");
  var muteBtn = document.getElementById("muteBtn");
  var winOverlay = document.getElementById("winOverlay");
  var winTitle = document.getElementById("winTitle");
  var winSub = document.getElementById("winSub");
  var nextBtn = document.getElementById("nextBtn");
  var THUMB_MODE = window.location.search.indexOf("thumb=1") !== -1;

  var GRIDS = [{ c: 4, r: 3 }, { c: 4, r: 4 }, { c: 6, r: 4 }, { c: 6, r: 5 }];
  var SYMS = ["★","◆","▲","●","✦","❖","⚡","❄","☀","☾","♠","♥","♣","♦","⚑"];
  var COLS = ["#22d3ee","#f43f5e","#facc15","#a855f7","#34d399","#fb923c","#3b82f6","#ec4899","#84cc16","#e879f9","#fde047","#38bdf8","#fb7185","#2dd4bf","#c084fc"];

  var audioCtx = null, muted = false;
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    if (!audioCtx) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
    var t = audioCtx.currentTime, o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  muteBtn.addEventListener("click", function () { muted = !muted; muteBtn.textContent = muted ? "SFX OFF" : "SFX ON"; });

  var stg = 0, cards = [], first = -1, second = -1, lock = false, moves = 0, score = 0, streak = 1, geom = { bx: 0, by: 0, cw: 60, ch: 60, gap: 10, cols: 4 };

  function loadStage(idx) {
    stg = idx % GRIDS.length;
    var g = GRIDS[stg], pairs = (g.c * g.r) / 2, deck = [];
    for (var i = 0; i < pairs; i++) { deck.push(i); deck.push(i); }
    for (var j = deck.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1)); var t = deck[j]; deck[j] = deck[k]; deck[k] = t;
    }
    cards = deck.map(function (id) { return { id: id, open: false, matched: false }; });
    first = -1; second = -1; lock = false; moves = 0; streak = 1;
    winOverlay.classList.add("hidden");
    updateHud();
  }

  function updateHud() {
    stageVal.textContent = (stg + 1) + " / " + GRIDS.length;
    movesVal.textContent = String(moves);
    scoreVal.textContent = String(score);
  }

  resetBtn.addEventListener("click", function () { loadStage(stg); });
  nextBtn.addEventListener("click", function () {
    if ((stg + 1) % 2 === 0 && window.PlayDeskAds) window.PlayDeskAds.request("interstitial", "next_stage", function () { loadStage(stg + 1); });
    else loadStage(stg + 1);
  });

  var viewW = 1280, viewH = 580;
  function resize() {
    var rect = canvas.parentElement.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(200, rect.width); viewH = Math.max(200, rect.height);
    canvas.width = Math.floor(viewW * dpr); canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  canvas.addEventListener("pointerdown", function (e) {
    if (lock) return;
    var r = canvas.getBoundingClientRect();
    var mx = e.clientX - r.left, my = e.clientY - r.top;
    var col = Math.floor((mx - geom.bx) / (geom.cw + geom.gap));
    var row = Math.floor((my - geom.by) / (geom.ch + geom.gap));
    var g = GRIDS[stg];
    if (col < 0 || row < 0 || col >= g.c || row >= g.r) return;
    var idx = row * g.c + col;
    if (cards[idx].open || cards[idx].matched) return;
    cards[idx].open = true;
    tone(420, 0.06, "triangle", 0.07, 540);
    if (first === -1) { first = idx; return; }
    second = idx; moves += 1;
    if (cards[first].id === cards[second].id) {
      cards[first].matched = true; cards[second].matched = true;
      score += 100 * streak; streak = Math.min(6, streak + 1);
      first = -1; second = -1;
      tone(620, 0.12, "sine", 0.1, 960);
      updateHud();
      if (cards.every(function (c) { return c.matched; })) {
        winTitle.textContent = stg === GRIDS.length - 1 ? "ALL VAULTS CLEARED!" : "STAGE " + (stg + 1) + " CLEARED!";
        winSub.textContent = "Solved in " + moves + " moves · Score " + score;
        setTimeout(function () { winOverlay.classList.remove("hidden"); }, 260);
      }
    } else {
      lock = true; streak = 1; updateHud();
      setTimeout(function () {
        cards[first].open = false; cards[second].open = false;
        first = -1; second = -1; lock = false;
      }, 650);
    }
  });

  function render() {
    ctx.clearRect(0, 0, viewW, viewH);
    var g = GRIDS[stg], gap = 10;
    var cw = Math.floor(Math.min((viewW - 40 - (g.c - 1) * gap) / g.c, (viewH - 36 - (g.r - 1) * gap) / g.r));
    var ch = cw;
    var bw = g.c * cw + (g.c - 1) * gap, bh = g.r * ch + (g.r - 1) * gap;
    var bx = Math.floor((viewW - bw) * 0.5), by = Math.floor((viewH - bh) * 0.5);
    geom = { bx: bx, by: by, cw: cw, ch: ch, gap: gap, cols: g.c };

    for (var i = 0; i < cards.length; i++) {
      var c = cards[i], col = i % g.c, row = Math.floor(i / g.c);
      var x = bx + col * (cw + gap), y = by + row * (ch + gap);
      if (c.open || c.matched) {
        ctx.fillStyle = c.matched ? "rgba(52, 211, 153, 0.2)" : "#17254a";
        ctx.strokeStyle = c.matched ? "#34d399" : COLS[c.id % COLS.length];
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = COLS[c.id % COLS.length];
        ctx.font = "900 " + Math.floor(cw * 0.48) + "px system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(SYMS[c.id % SYMS.length], x + cw * 0.5, y + ch * 0.52);
      } else {
        ctx.fillStyle = "#121b36";
        ctx.strokeStyle = "rgba(129, 140, 248, 0.35)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(129, 140, 248, 0.28)";
        ctx.beginPath(); ctx.arc(x + cw * 0.5, y + ch * 0.5, cw * 0.14, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function loop() { render(); requestAnimationFrame(loop); }
  loadStage(0);
  if (THUMB_MODE) {
    resize(); loadStage(1);
    for (var i = 0; i < cards.length; i++) if (i % 3 !== 0) cards[i].matched = true;
    cards[0].open = true; cards[3].open = true;
    score = 1800; moves = 9; updateHud();
    requestAnimationFrame(loop);
  } else { requestAnimationFrame(loop); }
})();

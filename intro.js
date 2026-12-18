/* =========================================================
   MI CLUB - PUZZLE LOGO INTRO

   1. Soft light-blue screen, small empty centre
   2. MI CLUB logo splits into jigsaw pieces that fly in
      from different directions and join one by one
   3. Complete logo -> light shine + soft glow
   4. Intro fades out, existing homepage fades in

   Plays once per browser tab session (open index.html?intro
   to force it again). Click / tap skips it.
========================================================= */

(function () {
  "use strict";

  var root = document.documentElement;

  // The <head> script only adds this class when the intro should play
  if (!root.classList.contains("intro-active")) return;

  var LOGO =
    "https://ik.imagekit.io/b8x4oexr9/college-website/images/logo3.png";
  var COLS = 4; // puzzle columns (rows follow the logo's shape)

  /* ---------- small helpers ---------- */

  function el(tag, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () {
        resolve(im);
      };
      im.onerror = function () {
        resolve(null);
      };
      im.src = src;
    });
  }

  function timeout(ms) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve(null);
      }, ms);
    });
  }

  function markPlayed() {
    try {
      sessionStorage.setItem("miIntroPlayed", "1");
    } catch (e) {}
  }

  /* Show the homepage without playing anything */
  function revealHome() {
    root.classList.remove("intro-active");
    root.classList.add("intro-reveal");
    setTimeout(function () {
      root.classList.remove("intro-reveal");
    }, 1200);
  }

  /* ---------- jigsaw outline ---------- */

  // One edge of a piece. f = 0 flat, +1 tab sticks out, -1 notch goes in.
  // The tab is symmetric, so a neighbour's notch matches it exactly.
  function edge(p0, p1, o, f) {
    if (!f) return "L" + p1.x.toFixed(2) + " " + p1.y.toFixed(2) + " ";

    var dx = p1.x - p0.x;
    var dy = p1.y - p0.y;
    var len = Math.hypot(dx, dy);

    function p(u, v) {
      return (
        (p0.x + dx * u + o.x * f * len * v).toFixed(2) +
        " " +
        (p0.y + dy * u + o.y * f * len * v).toFixed(2)
      );
    }

    return (
      "L" + p(0.36, 0) + " " +
      "C" + p(0.36, 0.06) + " " + p(0.3, 0.1) + " " + p(0.3, 0.18) + " " +
      "C" + p(0.3, 0.28) + " " + p(0.7, 0.28) + " " + p(0.7, 0.18) + " " +
      "C" + p(0.7, 0.1) + " " + p(0.64, 0.06) + " " + p(0.64, 0) + " " +
      "L" + p(1, 0) + " "
    );
  }

  function piecePath(pad, cw, ch, fTop, fRight, fBottom, fLeft) {
    var x0 = pad;
    var y0 = pad;
    var x1 = pad + cw;
    var y1 = pad + ch;

    return (
      "M" + x0 + " " + y0 + " " +
      edge({ x: x0, y: y0 }, { x: x1, y: y0 }, { x: 0, y: -1 }, fTop) +
      edge({ x: x1, y: y0 }, { x: x1, y: y1 }, { x: 1, y: 0 }, fRight) +
      edge({ x: x1, y: y1 }, { x: x0, y: y1 }, { x: 0, y: 1 }, fBottom) +
      edge({ x: x0, y: y1 }, { x: x0, y: y0 }, { x: -1, y: 0 }, fLeft) +
      "Z"
    );
  }

  function rnd() {
    return Math.random() < 0.5 ? -1 : 1;
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  /* ---------- shine sweep (alpha-aware, no CORS needed) ---------- */

  function runShine(canvas, logo, W, H, dur) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    var ctx = canvas.getContext("2d");
    var t0 = performance.now();
    var band = W * 0.55;

    function frame(now) {
      var t = Math.min(1, (now - t0) / dur);
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      var x = -band + e * (W + band * 2);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var g = ctx.createLinearGradient(
        x - band / 2,
        0,
        x + band / 2,
        band * 0.7,
      );
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // keep the band only where the logo has pixels
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(logo, 0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    requestAnimationFrame(frame);
  }

  /* ---------- the intro ---------- */

  function start(logo) {
    var supportsClip =
      window.CSS &&
      CSS.supports &&
      CSS.supports("clip-path", 'path("M0 0 L1 1 Z")');

    if (!supportsClip || !Element.prototype.animate) {
      revealHome();
      return;
    }

    /* size: small + centred */
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var base = Math.round(Math.min(210, Math.max(130, Math.min(vw, vh) * 0.3)));
    var nw = logo.naturalWidth;
    var nh = logo.naturalHeight;
    var W, H;

    if (nw >= nh) {
      W = base;
      H = Math.round((base * nh) / nw);
    } else {
      H = base;
      W = Math.round((base * nw) / nh);
    }

    var cols = COLS;
    var rows = Math.max(2, Math.round(H / (W / cols)));
    var cw = W / cols;
    var ch = H / rows;
    var pad = 0.28 * Math.max(cw, ch);

    /* DOM */
    var overlay = el("div", "intro-overlay");
    overlay.setAttribute("aria-hidden", "true");

    var stage = el("div", "intro-stage");
    stage.style.width = W + "px";
    stage.style.height = H + "px";

    var glow = el("div", "intro-glow");
    var piecesWrap = el("div", "intro-pieces");

    var full = new Image();
    full.className = "intro-full";
    full.alt = "";
    full.draggable = false;
    full.src = LOGO;

    var canvas = el("canvas", "intro-shine");

    glow.appendChild(piecesWrap);
    glow.appendChild(full);
    glow.appendChild(canvas);
    stage.appendChild(glow);
    overlay.appendChild(stage);
    document.body.appendChild(overlay);

    /* matching tabs / notches between neighbours */
    var h = [];
    var v = [];
    var r, c;

    for (r = 0; r <= rows; r++) {
      h[r] = [];
      for (c = 0; c < cols; c++) h[r][c] = r === 0 || r === rows ? 0 : rnd();
    }
    for (r = 0; r < rows; r++) {
      v[r] = [];
      for (c = 0; c <= cols; c++) v[r][c] = c === 0 || c === cols ? 0 : rnd();
    }

    /* build the pieces */
    var pieces = [];
    var farAway = Math.max(vw, vh);

    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        var left = c * cw - pad;
        var top = r * ch - pad;

        var p = el("div", "intro-piece");
        p.style.left = left + "px";
        p.style.top = top + "px";
        p.style.width = cw + 2 * pad + "px";
        p.style.height = ch + 2 * pad + "px";
        p.style.backgroundImage = 'url("' + LOGO + '")';
        p.style.backgroundSize = W + "px " + H + "px";
        p.style.backgroundPosition = -left + "px " + -top + "px";
        p.style.clipPath =
          'path("' +
          piecePath(pad, cw, ch, h[r][c], -v[r][c + 1], -h[r + 1][c], v[r][c]) +
          '")';

        piecesWrap.appendChild(p);

        /* each piece comes from a different direction */
        var baseAng = Math.atan2(r + 0.5 - rows / 2, c + 0.5 - cols / 2);
        var ang = baseAng + (Math.random() - 0.5) * 1.5;
        var dist = farAway * (0.35 + Math.random() * 0.3);

        pieces.push({
          node: p,
          dx: Math.cos(ang) * dist,
          dy: Math.sin(ang) * dist,
          rot: (Math.random() - 0.5) * 420,
        });
      }
    }

    /* skip on click / tap */
    var skipped = false;
    var waiters = [];
    var animations = [];

    function wait(ms) {
      return new Promise(function (resolve) {
        var id = setTimeout(done, ms);
        function done() {
          clearTimeout(id);
          resolve();
        }
        waiters.push(done);
      });
    }

    overlay.addEventListener("click", function () {
      if (skipped) return;
      skipped = true;
      animations.forEach(function (a) {
        try {
          a.finish();
        } catch (e) {}
      });
      waiters.slice().forEach(function (fn) {
        fn();
      });
    });

    /* fade out intro, fade in homepage */
    function leave() {
      overlay.classList.add("is-leaving");
      revealHome();
      setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 1100);
    }

    /* timeline */
    (async function () {
      await wait(250);
      if (skipped) return leave();

      /* 2. puzzle assembly - pieces join one by one */
      var order = shuffle(
        pieces.map(function (_, i) {
          return i;
        }),
      );

      order.forEach(function (idx, k) {
        var pc = pieces[idx];
        var anim = pc.node.animate(
          [
            {
              transform:
                "translate(" + pc.dx + "px," + pc.dy + "px) rotate(" + pc.rot + "deg) scale(0.5)",
              opacity: 0,
              offset: 0,
            },
            { opacity: 1, offset: 0.25 },
            {
              transform: "translate(0px,0px) rotate(0deg) scale(1)",
              opacity: 1,
              offset: 1,
            },
          ],
          {
            duration: 1050,
            delay: k * 85,
            easing: "cubic-bezier(0.22, 0.85, 0.3, 1)",
            fill: "both",
          },
        );
        animations.push(anim);
      });

      await Promise.all(
        animations.map(function (a) {
          return a.finished.catch(function () {});
        }),
      );
      if (skipped) return leave();

      /* 3. complete logo, shine + glow */
      stage.classList.add("is-whole");
      await wait(450);
      piecesWrap.style.visibility = "hidden";
      if (skipped) return leave();

      stage.classList.add("is-glowing");
      runShine(canvas, logo, W, H, 1300);
      await wait(1500);
      if (skipped) return leave();

      await wait(500);

      /* 4. reveal the homepage */
      leave();
    })();
  }

  /* ---------- boot: wait for logo + background, then play ---------- */

  markPlayed();

  var bgImg = document.querySelector(".image-background img");
  var bgSrc = bgImg ? bgImg.currentSrc || bgImg.src : "";

  Promise.all([
    Promise.race([loadImage(LOGO), timeout(5000)]),
    bgSrc
      ? Promise.race([loadImage(bgSrc), timeout(3000)])
      : Promise.resolve(null),
  ]).then(function (res) {
    var logo = res[0];
    if (!logo || !logo.naturalWidth) {
      revealHome(); // logo missing: never block the website
      return;
    }
    start(logo);
  });
})();

/* Quantum Network and Sensing Lab — site script
   1. Menu and header
   2. Entangled photon pairs: pairs fly from a crystal to two crossing rings of light.
      Click (or tap) the cover for a burst of pairs.
   3. Publications: topic filter and search
   4. Team: profile dialog
   5. Small helpers */

(function () {
	"use strict";

	var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	/* ---------- 1. Menu and header ---------- */
	var header = document.querySelector("[data-header]");
	var toggle = document.querySelector(".nav-toggle");
	var nav = document.getElementById("site-nav");
	if (toggle && nav) {
		toggle.addEventListener("click", function () {
			var open = toggle.getAttribute("aria-expanded") === "true";
			toggle.setAttribute("aria-expanded", String(!open));
			nav.classList.toggle("is-open", !open);
			header.classList.toggle("menu-open", !open);
		});
		document.addEventListener("keydown", function (e) {
			if (e.key === "Escape" && nav.classList.contains("is-open")) { toggle.click(); toggle.focus(); }
		});
	}
	if (header) {
		var onScroll = function () { header.classList.toggle("is-stuck", window.scrollY > 24); };
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
	}

	/* ---------- 2. Entangled photon pairs: two glowing light cones seen head-on ----------
	   A pump beam enters a crystal (centre). Photon pairs fly out to two rings, always on
	   opposite sides of the centre: blue photons to one ring, yellow to the other. Where the
	   rings cross, the pairs are polarisation-entangled; those two points sparkle.
	   Click or tap anywhere in the cover for a burst of pairs. */
	var CYAN = [118, 214, 255], SKY = [170, 210, 255], LEMON = [244, 236, 110], WHITE = [255, 255, 255];

	function rgba(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a < 0 ? 0 : a) + ")"; }
	function easeOut(t) { return 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3); }

	function Rings(canvas) {
		var live = canvas.getAttribute("data-pair") === "live";
		var animate = live && !reduceMotion;
		var host = canvas.parentElement;
		var ctx = canvas.getContext("2d");
		var W = 0, H = 0, dpr = 1, narrow = false;
		var C = { x: 0, y: 0 }, R = 100, D = 50, rot = 0, tilt = 0, tiltTarget = 0;
		var pairs = [], specks = [], flashes = [], boost = 0;
		var raf = 0, visible = true, t0 = performance.now(), last = 0, nextEmit = 0, count = 0, emitted = 0;

		function place() {
			var r = canvas.getBoundingClientRect();
			W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			narrow = W < 760;
			if (live) {
				if (narrow) { C.x = W * 0.5; C.y = 188; R = Math.min(W * 0.27, 118); }
				else { C.x = W * 0.745; C.y = H * 0.46; R = Math.min(W * 0.14, H * 0.27, 220); }
			} else {
				if (narrow) { C.x = W * 0.8; C.y = H * 0.34; R = Math.min(W * 0.13, 52); }
				else { C.x = W * 0.8; C.y = H * 0.56; R = Math.min(W * 0.085, H * 0.27, 108); }
			}
			D = R * 0.55;
			specks = [];
			var n = live ? (narrow ? 30 : 60) : 16;
			for (var i = 0; i < n; i++) {
				var a = Math.random() * 6.283, rr = R * (0.4 + Math.random() * 1.9);
				specks.push({ a: a, r: rr, w: (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.05), s: 0.7 + Math.random() * 1.9,
					c: [CYAN, LEMON, WHITE, SKY][i % 4], p: Math.random() * 6.283 });
			}
			if (!animate) draw(1.2);
		}

		// centres of the two rings, the crossing points, and the point on ring A at angle th
		function geo() {
			var ang = rot + tilt, cx = Math.cos(ang), sy = Math.sin(ang);
			var A = { x: C.x - D * cx, y: C.y - D * sy }, B = { x: C.x + D * cx, y: C.y + D * sy };
			var h = Math.sqrt(R * R - D * D);
			var I1 = { x: C.x - h * sy, y: C.y + h * cx }, I2 = { x: C.x + h * sy, y: C.y - h * cx };
			return { A: A, B: B, I1: I1, I2: I2, ang: ang };
		}

		function emit(t, special) {
			var g = geo(), th;
			if (special) {
				var I = (count++ % 2) ? g.I1 : g.I2;
				th = Math.atan2(I.y - g.A.y, I.x - g.A.x) - g.ang;     // stored relative to the ring orientation
			} else {
				th = Math.random() * 6.283;
			}
			pairs.push({ th: th, born: t, dur: 1.25 + Math.random() * 0.5, special: special, done: false });
		}

		function ringStroke(cx, cy, col, t, phase) {
			var glowW = Math.max(R * 0.09, 7);
			ctx.lineWidth = glowW * 2.2; ctx.strokeStyle = rgba(col, 0.07 + boost * 0.06);
			ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
			ctx.lineWidth = glowW; ctx.strokeStyle = rgba(col, 0.16 + boost * 0.12);
			ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
			// a bright thin line whose brightness travels around the ring
			var seg = 48;
			ctx.lineWidth = Math.max(1.3, R * 0.012);
			for (var i = 0; i < seg; i++) {
				var a0 = i / seg * 6.283, a1 = (i + 1.15) / seg * 6.283;
				var k = 0.55 + 0.45 * Math.sin(a0 * 2 + t * 0.9 + phase);
				ctx.strokeStyle = rgba(col, 0.55 + 0.45 * k);
				ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
			}
		}

		function glow(x, y, r, col, a) {
			var g = ctx.createRadialGradient(x, y, 0, x, y, r);
			g.addColorStop(0, rgba(col, a)); g.addColorStop(0.4, rgba(col, a * 0.35)); g.addColorStop(1, rgba(col, 0));
			ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
		}

		function sparkle(x, y, s, a, spin) {
			ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
			ctx.fillStyle = rgba(WHITE, a);
			ctx.beginPath();
			for (var i = 0; i < 4; i++) {
				var q = i * Math.PI / 2;
				ctx.lineTo(Math.cos(q) * s, Math.sin(q) * s);
				ctx.lineTo(Math.cos(q + Math.PI / 4) * s * 0.22, Math.sin(q + Math.PI / 4) * s * 0.22);
			}
			ctx.closePath(); ctx.fill(); ctx.restore();
		}

		function draw(t) {
			ctx.clearRect(0, 0, W, H);
			var g = geo(), sc = R / 200;

			// soft light behind the source, a little blue on one side and yellow on the other
			glow(C.x, C.y, R * 2.3, WHITE, 0.10);
			glow(g.A.x, g.A.y, R * 1.6, CYAN, 0.18);
			glow(g.B.x, g.B.y, R * 1.6, LEMON, 0.13);

			// drifting specks of light
			for (var i = 0; i < specks.length; i++) {
				var sp = specks[i], a = sp.a + (animate ? t * sp.w : 0);
				var tw = animate ? 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 1.6 + sp.p)) : 0.6;
				ctx.fillStyle = rgba(sp.c, 0.7 * tw);
				ctx.beginPath(); ctx.arc(C.x + Math.cos(a) * sp.r * 1.25, C.y + Math.sin(a) * sp.r * 0.85, sp.s * Math.max(sc, 0.55), 0, 6.283); ctx.fill();
			}

			ctx.globalCompositeOperation = "lighter";
			ringStroke(g.A.x, g.A.y, CYAN, t, 0);
			ringStroke(g.B.x, g.B.y, LEMON, t, 2.1);

			// photon pairs flying out from the crystal
			for (var k = pairs.length - 1; k >= 0; k--) {
				var p = pairs[k], age = t - p.born, u = easeOut(age / p.dur);
				var th = p.th + g.ang;
				var Pa = { x: g.A.x + R * Math.cos(th), y: g.A.y + R * Math.sin(th) };
				var Pb = { x: 2 * C.x - Pa.x, y: 2 * C.y - Pa.y };
				if (age > p.dur && !p.done) {
					p.done = true;
					flashes.push({ x: Pa.x, y: Pa.y, c: p.special ? WHITE : CYAN, t: t, big: p.special });
					flashes.push({ x: Pb.x, y: Pb.y, c: p.special ? WHITE : LEMON, t: t, big: p.special });
				}
				if (age > p.dur + 0.05) { pairs.splice(k, 1); continue; }
				var uT = easeOut((age - 0.16) / p.dur);
				[[Pa, p.special ? WHITE : CYAN], [Pb, p.special ? WHITE : LEMON]].forEach(function (o) {
					var hx = C.x + (o[0].x - C.x) * u, hy = C.y + (o[0].y - C.y) * u;
					var tx = C.x + (o[0].x - C.x) * uT, ty = C.y + (o[0].y - C.y) * uT;
					var lg = ctx.createLinearGradient(tx, ty, hx, hy);
					lg.addColorStop(0, rgba(o[1], 0)); lg.addColorStop(1, rgba(o[1], 0.85));
					ctx.strokeStyle = lg; ctx.lineWidth = Math.max(2, 3.2 * sc); ctx.lineCap = "round";
					ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
					glow(hx, hy, Math.max(9, 15 * sc) * (p.special ? 1.5 : 1), o[1], 0.9);
				});
				if (p.special) {   // the entangled pair: a faint thread joins the two photons in flight
					var hx1 = C.x + (Pa.x - C.x) * u, hy1 = C.y + (Pa.y - C.y) * u;
					ctx.strokeStyle = rgba(WHITE, 0.22 * (1 - u * 0.6)); ctx.lineWidth = 1;
					ctx.beginPath(); ctx.moveTo(hx1, hy1); ctx.lineTo(2 * C.x - hx1, 2 * C.y - hy1); ctx.stroke();
				}
			}

			// small flashes where photons reach the rings
			for (var f = flashes.length - 1; f >= 0; f--) {
				var fl = flashes[f], fa = (t - fl.t) / (fl.big ? 0.9 : 0.55);
				if (fa > 1) { flashes.splice(f, 1); continue; }
				glow(fl.x, fl.y, Math.max(12, 26 * sc) * (fl.big ? 2 : 1) * (0.6 + fa), fl.c, 0.7 * (1 - fa));
			}

			// the two crossing points: entangled photons are found here
			var pulse = animate ? 0.5 + 0.5 * Math.sin(t * 2.4) : 0.7;
			[g.I1, g.I2].forEach(function (I, j) {
				glow(I.x, I.y, Math.max(18, 34 * sc) * (1 + 0.25 * pulse + boost * 0.5), WHITE, 0.55);
				glow(I.x, I.y, Math.max(26, 52 * sc), j ? LEMON : CYAN, 0.25);
				sparkle(I.x, I.y, Math.max(9, 17 * sc) * (0.85 + 0.3 * pulse), 0.95, (animate ? t * 0.5 : 0.3) + j);
			});

			// the crystal and the pump beam (seen end-on)
			glow(C.x, C.y, Math.max(16, 30 * sc) * (1 + 0.12 * pulse + boost), WHITE, 0.75);
			ctx.globalCompositeOperation = "source-over";
			var cs = Math.max(6, 11 * sc);
			ctx.save(); ctx.translate(C.x, C.y); ctx.rotate(Math.PI / 4 + (animate ? t * 0.4 : 0));
			var cg = ctx.createLinearGradient(-cs, -cs, cs, cs);
			cg.addColorStop(0, rgba(CYAN, 1)); cg.addColorStop(0.5, rgba(WHITE, 1)); cg.addColorStop(1, rgba(LEMON, 1));
			ctx.fillStyle = cg; ctx.fillRect(-cs, -cs, cs * 2, cs * 2);
			ctx.restore();
		}

		function frame(now) {
			raf = 0;
			var t = (now - t0) / 1000, dt = Math.min(t - last, 0.05); last = t;
			rot = -0.12 + 0.1 * Math.sin(t * 0.18);
			tilt += (tiltTarget - tilt) * Math.min(1, dt * 3);
			boost = Math.max(0, boost - dt * 1.2);
			if (t > nextEmit) {
				emit(t, ++emitted % 4 === 0);
				nextEmit = t + (narrow ? 0.26 : 0.17);
			}
			draw(t);
			if (visible && !document.hidden) raf = requestAnimationFrame(frame);
		}
		function start() { if (!raf && animate) raf = requestAnimationFrame(frame); }
		function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

		if (live && animate) {
			host.addEventListener("click", function (e) {
				if (e.target.closest("a, button")) return;
				var t = (performance.now() - t0) / 1000;
				emit(t, true); emit(t, true);
				for (var i = 0; i < 12; i++) emit(t + i * 0.02, false);
				boost = 1;
			});
			host.addEventListener("pointermove", function (e) {
				var r = host.getBoundingClientRect();
				tiltTarget = ((e.clientX - r.left) / r.width - 0.5) * 0.35;
			});
			host.addEventListener("pointerleave", function () { tiltTarget = 0; });
		}

		place();
		var rt = 0;
		window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(place, 120); });
		if (animate) {
			if ("IntersectionObserver" in window) {
				new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); else stop(); }).observe(canvas);
			}
			document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
			// start with a few pairs already in flight
			for (var i = 0; i < 6; i++) pairs.push({ th: Math.random() * 6.283, born: -i * 0.22, dur: 1.4, special: i === 2, done: false });
			start();
		}
	}

	document.querySelectorAll("canvas[data-pair]").forEach(function (c) { if (c.getContext) Rings(c); });

	/* ---------- 3. Publications: topic filter and search ---------- */
	var pubList = document.querySelector("[data-pubs]");
	if (pubList) {
		var cards = Array.prototype.slice.call(pubList.children);
		var chips = document.querySelectorAll("[data-filter]");
		var search = document.querySelector("[data-pub-search]");
		var empty = document.querySelector("[data-pub-empty]");
		var status = document.querySelector("[data-pub-status]");
		var topic = "all";
		var apply = function () {
			var q = (search && search.value || "").trim().toLowerCase();
			var shown = 0;
			cards.forEach(function (c) {
				var ok = (topic === "all" || c.getAttribute("data-topic") === topic) && (!q || c.textContent.toLowerCase().indexOf(q) !== -1);
				c.hidden = !ok;
				if (ok) shown++;
			});
			if (empty) empty.hidden = shown !== 0;
			if (status) status.textContent = shown === cards.length ? "" : "Showing " + shown + " of " + cards.length + " articles";
		};
		chips.forEach(function (chip) {
			chip.addEventListener("click", function () {
				topic = chip.getAttribute("data-filter");
				chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
				apply();
			});
		});
		if (search) search.addEventListener("input", apply);
		var clear = document.querySelector("[data-pub-clear]");
		if (clear) clear.addEventListener("click", function () {
			if (search) search.value = "";
			topic = "all";
			chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.getAttribute("data-filter") === "all")); });
			apply();
		});
	}

	/* ---------- 4. Profile dialog ---------- */
	document.querySelectorAll("[data-open-dialog]").forEach(function (btn) {
		var dlg = document.getElementById(btn.getAttribute("data-open-dialog"));
		if (!dlg || typeof dlg.showModal !== "function") return;
		btn.addEventListener("click", function () { dlg.showModal(); });
		dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
		var close = dlg.querySelector("[data-close-dialog]");
		if (close) close.addEventListener("click", function () { dlg.close(); });
	});

	/* ---------- 5. Helpers ---------- */
	if (reduceMotion) {   // stop the moving photons on the research map
		document.querySelectorAll(".netmap animateMotion").forEach(function (a) { a.parentNode.removeChild(a); });
	}
	var year = document.querySelector("[data-year]");
	if (year) year.textContent = new Date().getFullYear();
})();

/* Quantum Network and Sensing Lab — site script
   1. Menu and header
   2. Entangled light: soft coloured glows in mirrored pairs, joined by faint threads.
      Click (or tap) the cover and every pair exchanges colours.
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

	/* ---------- 2. Entangled light: soft pairs of coloured light, always mirrored ----------
	   Each glow has a twin on the opposite side of a shared centre. The twins drift together,
	   are joined by a faint thread, and now and then exchange colours at the same moment.
	   Click or tap the cover and every pair exchanges colours. */
	var PALETTE = [
		[140, 200, 255],   // sky
		[150, 236, 206],   // mint
		[194, 174, 255],   // lavender
		[255, 192, 164],   // peach
		[248, 236, 140],   // soft lemon
		[255, 172, 212],   // blush
		[120, 226, 240]    // aqua
	];
	var WHITE = [255, 255, 255];

	function rgba(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a < 0 ? 0 : a) + ")"; }
	function mix(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
	function smooth(u) { u = Math.min(Math.max(u, 0), 1); return u * u * (3 - 2 * u); }

	function Twins(canvas) {
		var live = canvas.getAttribute("data-pair") === "live";
		var animate = live && !reduceMotion;
		var host = canvas.parentElement;
		var ctx = canvas.getContext("2d");
		var W = 0, H = 0, dpr = 1, narrow = false;
		var C = { x: 0, y: 0 }, S = 100, sx = 1, sy = 0.75;
		var pairs = [], specks = [], ripples = [];
		var raf = 0, visible = true, t0 = performance.now(), nextSwap = 4, shiftX = 0, shiftTarget = 0;

		function place() {
			var r = canvas.getBoundingClientRect();
			W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			narrow = W < 760;
			if (live) {
				if (narrow) { C.x = W * 0.5; C.y = 190; S = Math.min(W * 0.42, 170); sx = 1; sy = 0.62; }
				else { C.x = W * 0.71; C.y = H * 0.46; S = Math.min(W * 0.26, H * 0.5, 380); sx = 1; sy = 0.78; }
			} else {
				if (narrow) { C.x = W * 0.8; C.y = H * 0.34; S = Math.min(W * 0.2, 80); sx = 1; sy = 0.6; }
				else { C.x = W * 0.78; C.y = H * 0.52; S = Math.min(W * 0.16, H * 0.4, 200); sx = 1; sy = 0.62; }
			}
			var n = live ? (narrow ? 6 : 9) : 6;
			pairs = [];
			for (var i = 0; i < n; i++) {
				var a = PALETTE[i % PALETTE.length], b = PALETTE[(i * 3 + 2) % PALETTE.length];
				pairs.push({
					th: i / n * 6.283 + Math.random() * 0.5, w: (i % 2 ? 1 : -1) * (0.025 + Math.random() * 0.035),
					r: 0.25 + 0.75 * ((i * 0.618) % 1), rw: 0.2 + Math.random() * 0.3, rp: Math.random() * 6.283,
					size: 0.07 + Math.random() * 0.09, ca: a, cb: b, from: [a, b], swapAt: -9
				});
			}
			specks = [];
			for (var k = 0; k < (live ? (narrow ? 26 : 50) : 14); k++) {
				specks.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 1.4, p: Math.random() * 6.283,
					c: PALETTE[k % PALETTE.length], v: 0.004 + Math.random() * 0.01 });
			}
			if (!animate) draw(2);
		}

		function colours(p, t) {
			var u = smooth((t - p.swapAt) / 1.6);
			return [mix(p.from[0], p.ca, u), mix(p.from[1], p.cb, u)];
		}
		function swap(p, t) {
			var now = colours(p, t);
			p.from = now; var tmp = p.ca; p.ca = p.cb; p.cb = tmp; p.swapAt = t;
		}

		function blob(x, y, r, c, a) {
			var g = ctx.createRadialGradient(x, y, 0, x, y, r);
			g.addColorStop(0, rgba(c, a)); g.addColorStop(0.45, rgba(c, a * 0.45)); g.addColorStop(1, rgba(c, 0));
			ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
		}

		function draw(t) {
			ctx.clearRect(0, 0, W, H);
			var cx = C.x + shiftX;

			// faint specks of light, slowly rising
			for (var k = 0; k < specks.length; k++) {
				var sp = specks[k], yy = ((sp.y - (animate ? t * sp.v : 0)) % 1 + 1) % 1;
				var tw = animate ? 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + sp.p)) : 0.5;
				ctx.fillStyle = rgba(sp.c, tw);
				ctx.beginPath(); ctx.arc(sp.x * W, yy * H, sp.s, 0, 6.283); ctx.fill();
			}

			var pos = [];
			for (var i = 0; i < pairs.length; i++) {
				var p = pairs[i];
				var th = p.th + (animate ? t * p.w : 0);
				var rr = S * p.r * (1 + p.rw * 0.35 * Math.sin((animate ? t * 0.35 : 0) + p.rp));
				var dx = Math.cos(th) * rr * sx, dy = Math.sin(th) * rr * sy;
				var cols = colours(p, t);
				pos.push({ ax: cx + dx, ay: C.y + dy, bx: cx - dx, by: C.y - dy, ca: cols[0], cb: cols[1], p: p, th: th });
			}

			// threads between twins: a gentle curve that bends past the centre
			for (var j = 0; j < pos.length; j++) {
				var q = pos[j], br = 0.5 + 0.5 * Math.sin((animate ? t * 0.5 : 0.8) + j * 1.7);
				var lg = ctx.createLinearGradient(q.ax, q.ay, q.bx, q.by);
				lg.addColorStop(0, rgba(q.ca, 0.05 + 0.2 * br)); lg.addColorStop(0.5, rgba(WHITE, 0.04 + 0.1 * br)); lg.addColorStop(1, rgba(q.cb, 0.05 + 0.2 * br));
				ctx.strokeStyle = lg; ctx.lineWidth = 1.1;
				var bend = S * 0.18 * (j % 2 ? 1 : -1);
				var mx = cx - Math.sin(q.th) * bend, my = C.y + Math.cos(q.th) * bend * sy;
				ctx.beginPath(); ctx.moveTo(q.ax, q.ay); ctx.quadraticCurveTo(mx, my, q.bx, q.by); ctx.stroke();
			}

			// the twins themselves: soft, overlapping glows
			for (var m = 0; m < pos.length; m++) {
				var o = pos[m], rad = S * o.p.size * (live ? 1 : 1.1);
				var breathe = animate ? 1 + 0.08 * Math.sin(t * 0.9 + m) : 1;
				blob(o.ax, o.ay, rad * 2.2 * breathe, o.ca, 0.55);
				blob(o.bx, o.by, rad * 2.2 * breathe, o.cb, 0.55);
				blob(o.ax, o.ay, rad * 0.5, WHITE, 0.3);
				blob(o.bx, o.by, rad * 0.5, WHITE, 0.3);
			}

			// soft rings spreading out after a click
			for (var r = ripples.length - 1; r >= 0; r--) {
				var f = (t - ripples[r]) / 2.2;
				if (f > 1) { ripples.splice(r, 1); continue; }
				ctx.strokeStyle = rgba(WHITE, 0.25 * (1 - f)); ctx.lineWidth = 1.5;
				ctx.beginPath(); ctx.ellipse(cx, C.y, S * (0.15 + f * 1.1), S * (0.15 + f * 1.1) * sy, 0, 0, 6.283); ctx.stroke();
			}

			blob(cx, C.y, S * 0.18, WHITE, 0.14);
		}

		function frame(now) {
			raf = 0;
			var t = (now - t0) / 1000;
			shiftX += (shiftTarget - shiftX) * 0.04;
			if (t > nextSwap) {                       // one pair exchanges colours now and then
				swap(pairs[Math.floor(Math.random() * pairs.length)], t);
				nextSwap = t + 3 + Math.random() * 2.5;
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
				pairs.forEach(function (p) { swap(p, t); });
				ripples.push(t);
			});
			host.addEventListener("pointermove", function (e) {
				var r = host.getBoundingClientRect();
				shiftTarget = ((e.clientX - r.left) / r.width - 0.5) * S * 0.12;
			});
			host.addEventListener("pointerleave", function () { shiftTarget = 0; });
		}

		place();
		var rt = 0;
		window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(place, 120); });
		if (animate) {
			if ("IntersectionObserver" in window) {
				new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); else stop(); }).observe(canvas);
			}
			document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
			start();
		}
	}

	document.querySelectorAll("canvas[data-pair]").forEach(function (c) { if (c.getContext) Twins(c); });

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

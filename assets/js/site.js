/* Quantum Network and Sensing Lab — site script
   1. Menu and header
   2. Entangled light: soft coloured glows spread over the cover, in mirrored pairs.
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

	/* ---------- 2. Entangled light: soft glows in mild colours, spread over the whole cover ----------
	   Each glow has a twin at the mirror position across the centre of the cover. Twins drift
	   together and now and then swap colours at the same moment; while they swap, a faint thread
	   of light joins them. Click or tap the cover and every pair swaps. */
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
		var W = 0, H = 0, dpr = 1, U = 100;
		var pairs = [], specks = [];
		var raf = 0, visible = true, t0 = performance.now(), nextSwap = 3;

		function place() {
			var r = canvas.getBoundingClientRect();
			W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			U = Math.min(W, H);
			var narrow = W < 760;
			var n = live ? (narrow ? 7 : 12) : (narrow ? 4 : 7);
			pairs = [];
			// spread the glows evenly: one per cell of a loose grid over the half of the cover
			// above the centre line; each twin then lands in the mirrored cell below it
			var cols = Math.ceil(Math.sqrt(n * 2)), rows = Math.ceil(n / cols);
			for (var i = 0; i < n; i++) {
				var cx = (i % cols + 0.2 + Math.random() * 0.6) / cols;
				var cy = (Math.floor(i / cols) + 0.2 + Math.random() * 0.6) / rows * 0.5;
				var a = PALETTE[i % PALETTE.length], b = PALETTE[(i * 3 + 2) % PALETTE.length];
				pairs.push({
					x: 0.03 + cx * 0.94, y: 0.05 + cy * 0.9, p: Math.random() * 6.283, w: 0.05 + Math.random() * 0.06,
					size: (live ? 0.05 : 0.08) + Math.random() * (live ? 0.06 : 0.07), ca: a, cb: b, from: [a, b], swapAt: -9
				});
			}
			specks = [];
			for (var k = 0; k < (live ? (narrow ? 26 : 50) : 18); k++) {
				specks.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 1.3, p: Math.random() * 6.283,
					c: PALETTE[k % PALETTE.length], v: 0.004 + Math.random() * 0.01 });
			}
			if (!animate) draw(2);
		}

		function colours(p, t) {
			var u = smooth((t - p.swapAt) / 1.8);
			return [mix(p.from[0], p.ca, u), mix(p.from[1], p.cb, u)];
		}
		function swap(p, t) {
			p.from = colours(p, t); var tmp = p.ca; p.ca = p.cb; p.cb = tmp; p.swapAt = t;
		}

		function blob(x, y, r, c, a) {
			var g = ctx.createRadialGradient(x, y, 0, x, y, r);
			g.addColorStop(0, rgba(c, a)); g.addColorStop(0.45, rgba(c, a * 0.42)); g.addColorStop(1, rgba(c, 0));
			ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
		}

		function draw(t) {
			ctx.clearRect(0, 0, W, H);

			for (var k = 0; k < specks.length; k++) {
				var sp = specks[k], yy = ((sp.y - (animate ? t * sp.v : 0)) % 1 + 1) % 1;
				var tw = animate ? 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.3 + sp.p)) : 0.45;
				ctx.fillStyle = rgba(sp.c, tw);
				ctx.beginPath(); ctx.arc(sp.x * W, yy * H, sp.s, 0, 6.283); ctx.fill();
			}

			for (var i = 0; i < pairs.length; i++) {
				var p = pairs[i];
				var dx = animate ? 0.025 * Math.sin(t * p.w + p.p) : 0;
				var dy = animate ? 0.03 * Math.cos(t * p.w * 0.8 + p.p) : 0;
				var ax = (p.x + dx) * W, ay = (p.y + dy) * H;
				var bx = W - ax, by = H - ay;                       // the twin, mirrored across the centre
				var cols = colours(p, t), rad = U * p.size;
				var breathe = animate ? 1 + 0.08 * Math.sin(t * 0.7 + i) : 1;

				// while a pair swaps colours, a faint thread of light joins the twins
				var th = (t - p.swapAt) / 2.6;
				if (th >= 0 && th < 1) {
					var al = Math.sin(th * Math.PI) * 0.22;
					var lg = ctx.createLinearGradient(ax, ay, bx, by);
					lg.addColorStop(0, rgba(cols[0], al)); lg.addColorStop(0.5, rgba(WHITE, al * 0.5)); lg.addColorStop(1, rgba(cols[1], al));
					ctx.strokeStyle = lg; ctx.lineWidth = 1;
					ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
				}

				blob(ax, ay, rad * 2.2 * breathe, cols[0], 0.42);
				blob(bx, by, rad * 2.2 * breathe, cols[1], 0.42);
				blob(ax, ay, rad * 0.45, WHITE, 0.22);
				blob(bx, by, rad * 0.45, WHITE, 0.22);
			}
		}

		function frame(now) {
			raf = 0;
			var t = (now - t0) / 1000;
			if (t > nextSwap) {
				swap(pairs[Math.floor(Math.random() * pairs.length)], t);
				nextSwap = t + 2.5 + Math.random() * 2.5;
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
			});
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
	if (reduceMotion) {   // keep the threads and dots behind the publisher logos still
		document.querySelectorAll(".pubr-art animate, .pubr-art animateTransform, .about-art animate, .about-art animateTransform").forEach(function (a) { a.parentNode.removeChild(a); });
	}
	var year = document.querySelector("[data-year]");
	if (year) year.textContent = new Date().getFullYear();
})();

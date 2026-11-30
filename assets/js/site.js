/* Quantum Network and Sensing Lab — site script
   1. Menu and header
   2. Entangled pair: two photons joined by a twisting double ribbon.
      Click (or tap) to measure: both settle at once into opposite colours, then a new pair forms.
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

	/* ---------- 2. Entangled pair ---------- */
	var ICE = [234, 244, 255], SKY = [156, 201, 255], LEMON = [241, 234, 95], WHITE = [255, 255, 255];

	function rgba(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a + ")"; }
	function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
	function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t); }

	function Pair(canvas) {
		var live = canvas.getAttribute("data-pair") === "live";
		var animate = live && !reduceMotion;
		var ctx = canvas.getContext("2d");
		var host = canvas.parentElement;
		var W = 0, H = 0, dpr = 1;
		var C = { x: 0, y: 0 }, L = 0, baseAng = -0.48, tilt = 0, tiltGoal = 0;
		var t = 0, last = 0, running = false, visible = true;
		// state: "linked" (entangled), "measured" (just measured), "forming" (new pair growing)
		var state = "linked", stateAt = 0, result = 0, idleTimer = 0;
		var ripples = [], sparks = [], motes = [], flashAt = -9, popAt = -9;

		function place() {
			var r = canvas.getBoundingClientRect();
			dpr = Math.min(window.devicePixelRatio || 1, 2);
			W = r.width; H = r.height;
			canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
			var narrow = W < 760;
			if (live) {
				C.x = W * (narrow ? 0.5 : 0.72);
				C.y = narrow ? 165 : H * 0.42;
				L = narrow ? Math.min(W * 0.4, 190) : Math.min(W * 0.2, H * 0.33, 320);
				baseAng = narrow ? -0.36 : -0.8;
			} else {
				C.x = W * (narrow ? 0.78 : 0.8);
				C.y = H * (narrow ? 0.33 : 0.55);
				L = narrow ? Math.min(W * 0.2, 90) : Math.min(W * 0.13, H * 0.36, 190);
				baseAng = -0.45;
			}
			motes = [];
			var nM = live ? 34 : 12;
			for (var m = 0; m < nM; m++) {
				motes.push({ a: Math.random() * 6.283, r: L * (0.35 + Math.random() * 1.25), w: (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.06),
					s: 1.2 + Math.random() * 2.2, c: Math.random() < 0.55 ? SKY : LEMON, p: Math.random() * 6.283 });
			}
		}

		function measure() {
			if (state !== "linked") return;
			state = "measured"; stateAt = t; idleTimer = 0;
			result = Math.random() < 0.5 ? 0 : 1;
			var e = ends();
			ripples.push({ x: e.ax, y: e.ay, c: result ? LEMON : SKY, t: t });
			ripples.push({ x: e.bx, y: e.by, c: result ? SKY : LEMON, t: t });
			ripples.push({ x: e.ax, y: e.ay, c: WHITE, t: t + 0.12 });
			ripples.push({ x: e.bx, y: e.by, c: WHITE, t: t + 0.12 });
			flashAt = t;
			if (animate) {
				[[e.ax, e.ay, result ? LEMON : SKY], [e.bx, e.by, result ? SKY : LEMON]].forEach(function (o) {
					for (var k = 0; k < 16; k++) {
						var ang = Math.random() * 6.283, sp = L * (0.5 + Math.random() * 0.9);
						sparks.push({ x: o[0], y: o[1], vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, c: Math.random() < 0.3 ? WHITE : o[2], t: t, r: 2.5 + Math.random() * 3.5 });
					}
				});
			}
			if (!animate) { draw(); }
		}

		function ends() {
			var a = baseAng + tilt + (animate ? Math.sin(t * 0.35) * 0.05 : 0);
			var ux = Math.cos(a), uy = Math.sin(a);
			var grow = state === "forming" ? ease((t - stateAt) / 1.1) : 1;
			var l = L * (0.25 + 0.75 * grow);
			return { ux: ux, uy: uy, ax: C.x - ux * l, ay: C.y - uy * l, bx: C.x + ux * l, by: C.y + uy * l, l: l };
		}

		function ribbonStrength() {
			if (state === "linked") return 1;
			if (state === "measured") return 1 - ease((t - stateAt) / 0.55);
			return ease((t - stateAt - 0.2) / 1.0);
		}

		function glow(x, y, r, c, a) {
			var g = ctx.createRadialGradient(x, y, 0, x, y, r);
			g.addColorStop(0, rgba(c, a)); g.addColorStop(0.35, rgba(c, a * 0.45)); g.addColorStop(1, rgba(c, 0));
			ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
		}

		function draw() {
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, W, H);
			var e = ends();
			var nx = -e.uy, ny = e.ux;
			var s = ribbonStrength();
			var scale = e.l / 300;

			// soft colour light around the two photons
			var breathe = animate ? 1 + 0.12 * Math.sin(t * 2.2) : 1;
			var g1 = ctx.createRadialGradient(e.ax, e.ay, 0, e.ax, e.ay, L * 0.95 * breathe);
			g1.addColorStop(0, rgba(SKY, 0.4)); g1.addColorStop(1, rgba(SKY, 0));
			ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
			var g2 = ctx.createRadialGradient(e.bx, e.by, 0, e.bx, e.by, L * 0.95 * (2 - breathe));
			g2.addColorStop(0, rgba(LEMON, 0.3)); g2.addColorStop(1, rgba(LEMON, 0));
			ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

			// drifting specks of light around the pair
			for (var mi = 0; mi < motes.length; mi++) {
				var mo = motes[mi];
				var ma = mo.a + (animate ? t * mo.w : 0);
				var mx = C.x + Math.cos(ma) * mo.r, my = C.y + Math.sin(ma) * mo.r * 0.62;
				var tw = animate ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.7 + mo.p)) : 0.6;
				ctx.fillStyle = rgba(mo.c, 0.75 * tw);
				ctx.beginPath(); ctx.arc(mx, my, mo.s * Math.max(scale, 0.6), 0, 6.283); ctx.fill();
			}

			// source rings at the centre
			ctx.strokeStyle = rgba(WHITE, 0.16); ctx.lineWidth = 1;
			for (var k = 1; k <= 3; k++) {
				var rr = (L * 0.22 * k + (animate ? (t * 18) % (L * 0.22) : 0));
				ctx.globalAlpha = Math.max(0, 1 - rr / (L * 0.8));
				ctx.beginPath(); ctx.arc(C.x, C.y, rr, 0, 6.283); ctx.stroke();
			}
			ctx.globalAlpha = 1;

			// the double ribbon: two strands twisting around each other
			if (s > 0.01) {
				var N = 170, turns = 3.5, amp = e.l * 0.22 * s, phase = t * 1.6;
				var segs = [];
				for (var i = 0; i < N; i++) {
					var u0 = i / N, u1 = (i + 1) / N, um = (u0 + u1) / 2;
					var env0 = Math.pow(Math.sin(Math.PI * u0), 0.85), env1 = Math.pow(Math.sin(Math.PI * u1), 0.85);
					for (var strand = 0; strand < 2; strand++) {
						var ph = strand * Math.PI;
						var a0 = 2 * Math.PI * turns * u0 - phase + ph, a1 = 2 * Math.PI * turns * u1 - phase + ph;
						var x0 = e.ax + (e.bx - e.ax) * u0 + nx * amp * env0 * Math.sin(a0);
						var y0 = e.ay + (e.by - e.ay) * u0 + ny * amp * env0 * Math.sin(a0);
						var x1 = e.ax + (e.bx - e.ax) * u1 + nx * amp * env1 * Math.sin(a1);
						var y1 = e.ay + (e.by - e.ay) * u1 + ny * amp * env1 * Math.sin(a1);
						var depth = (Math.cos((a0 + a1) / 2) + 1) / 2;   // 0 back, 1 front
						var col = strand === 0 ? mix(WHITE, SKY, um) : mix(LEMON, WHITE, um * 0.35);
						segs.push({ x0: x0, y0: y0, x1: x1, y1: y1, d: depth, c: col });
					}
					// rungs between the strands, every few steps
					if (i % 6 === 3) {
						var ar = 2 * Math.PI * turns * um - phase;
						var envm = Math.pow(Math.sin(Math.PI * um), 0.85);
						var px = e.ax + (e.bx - e.ax) * um, py = e.ay + (e.by - e.ay) * um;
						segs.push({ rung: true, x0: px + nx * amp * envm * Math.sin(ar), y0: py + ny * amp * envm * Math.sin(ar),
							x1: px - nx * amp * envm * Math.sin(ar), y1: py - ny * amp * envm * Math.sin(ar), d: 0.5 });
					}
				}
				segs.sort(function (p, q) { return p.d - q.d; });
				ctx.lineCap = "round";
				ctx.globalCompositeOperation = "lighter";
				for (var gi = 0; gi < segs.length; gi++) {
					var gs = segs[gi];
					if (gs.rung || gs.d < 0.55) continue;
					ctx.strokeStyle = rgba(gs.c, 0.1 * s); ctx.lineWidth = (10 + 14 * gs.d) * Math.max(scale, 0.55);
					ctx.beginPath(); ctx.moveTo(gs.x0, gs.y0); ctx.lineTo(gs.x1, gs.y1); ctx.stroke();
				}
				ctx.globalCompositeOperation = "source-over";
				for (var j = 0; j < segs.length; j++) {
					var sg = segs[j];
					if (sg.rung) {
						ctx.strokeStyle = rgba(WHITE, 0.18 * s); ctx.lineWidth = 1.2 * Math.max(scale, 0.6);
					} else {
						ctx.strokeStyle = rgba(sg.c, (0.28 + 0.72 * sg.d) * s);
						ctx.lineWidth = (2 + 7 * sg.d) * Math.max(scale, 0.55);
					}
					ctx.beginPath(); ctx.moveTo(sg.x0, sg.y0); ctx.lineTo(sg.x1, sg.y1); ctx.stroke();
				}
			}

			// pulses of light running out from the crystal towards each photon
			if (animate && s > 0.2) {
				ctx.globalCompositeOperation = "lighter";
				var ampP = e.l * 0.22 * s, phaseP = t * 1.6;
				for (var pk = 0; pk < 3; pk++) {
					var prog = ((t * 0.55 + pk / 3) % 1);
					var pa = 1 - Math.abs(prog - 0.5) * 2;           // fade in and out
					for (var side = 0; side < 2; side++) for (var tr = 0; tr < 5; tr++) {
						var pr2 = Math.max(0, prog - tr * 0.022), ta = tr === 0 ? 1 : 0.45 * (1 - tr / 5);
						var uu = side === 0 ? 0.5 - pr2 * 0.5 : 0.5 + pr2 * 0.5;
						var stn = side;                               // left pulse on the first strand, right on the second
						var an = 2 * Math.PI * 3.5 * uu - phaseP + stn * Math.PI;
						var en = Math.pow(Math.sin(Math.PI * uu), 0.85);
						var qx = e.ax + (e.bx - e.ax) * uu + nx * ampP * en * Math.sin(an);
						var qy = e.ay + (e.by - e.ay) * uu + ny * ampP * en * Math.sin(an);
						var pc = side === 0 ? SKY : LEMON;
						if (tr === 0) glow(qx, qy, (24 + 14 * pa) * Math.max(scale, 0.6), pc, 0.85 * pa * s);
						glow(qx, qy, (tr === 0 ? 8 : 5) * Math.max(scale, 0.6), WHITE, pa * s * ta);
					}
				}
				ctx.globalCompositeOperation = "source-over";
			}

			// the flash that joins the two photons at the moment of measurement
			var fl = animate ? (t - flashAt) / 0.45 : 9;
			if (fl >= 0 && fl < 1) {
				ctx.globalCompositeOperation = "lighter";
				ctx.strokeStyle = rgba(WHITE, 0.85 * (1 - fl)); ctx.lineWidth = 2 + 6 * (1 - fl);
				ctx.beginPath(); ctx.moveTo(e.ax, e.ay); ctx.lineTo(e.bx, e.by); ctx.stroke();
				ctx.globalCompositeOperation = "source-over";
			}

			// the crystal (photon source)
			var pop = animate ? (t - popAt) / 0.7 : 9;
			if (pop >= 0 && pop < 1) glow(C.x, C.y, L * 0.5 * (0.4 + pop), WHITE, 0.6 * (1 - pop));
			glow(C.x, C.y, Math.max(18, 30 * scale) * (animate ? 1 + 0.15 * Math.sin(t * 3) : 1), WHITE, 0.55);
			ctx.save(); ctx.translate(C.x, C.y); ctx.rotate(Math.PI / 4 + (animate ? t * 0.6 : 0));
			var cs = Math.max(6, 9 * scale);
			ctx.fillStyle = rgba(WHITE, 0.95); ctx.fillRect(-cs, -cs, cs * 2, cs * 2);
			ctx.restore();

			// the two photons
			var R = Math.max(14, 34 * scale);
			drawPhoton(e.ax, e.ay, R, 0);
			drawPhoton(e.bx, e.by, R, 1);

			// measurement ripples
			for (var q = ripples.length - 1; q >= 0; q--) {
				var rp = ripples[q], age = t - rp.t;
				if (age > 1.1 && animate) { ripples.splice(q, 1); continue; }
				var f = animate ? age / 1.1 : 0.4;
				ctx.strokeStyle = rgba(rp.c, 0.9 * (1 - f)); ctx.lineWidth = 2.5;
				if (f < 0) continue;
				ctx.beginPath(); ctx.arc(rp.x, rp.y, R + f * R * 2.6, 0, 6.283); ctx.stroke();
			}
			for (var si = sparks.length - 1; si >= 0; si--) {
				var sp = sparks[si], sa = t - sp.t;
				if (sa > 1.5) { sparks.splice(si, 1); continue; }
				var damp = (1 - Math.exp(-2.6 * sa)) / 2.6;
				var sx = sp.x + sp.vx * damp, sy = sp.y + sp.vy * damp + 18 * sa * sa;
				var sf = 1 - sa / 1.5;
				ctx.fillStyle = rgba(sp.c, sf);
				ctx.beginPath(); ctx.arc(sx, sy, sp.r * (0.5 + 0.5 * sf), 0, 6.283); ctx.fill();
			}
		}

		function drawPhoton(x, y, R, which) {
			// shadow-like halo
			var hr = R * 2.4 * (animate ? 1 + 0.1 * Math.sin(t * 2.2 + which * Math.PI) : 1);
			var halo = ctx.createRadialGradient(x, y, R * 0.6, x, y, hr);
			halo.addColorStop(0, rgba(WHITE, 0.4)); halo.addColorStop(0.4, rgba(which ? LEMON : SKY, 0.22)); halo.addColorStop(1, rgba(WHITE, 0));
			ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, hr, 0, 6.283); ctx.fill();

			var settled = state === "measured" || (state === "forming" && t - stateAt < 0.5);
			if (settled) {
				var mine = (which === 0) === (result === 0) ? SKY : LEMON;
				ctx.fillStyle = rgba(mine, 1);
				ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill();
				ctx.fillStyle = rgba(WHITE, 0.55);
				ctx.beginPath(); ctx.arc(x - R * 0.32, y - R * 0.32, R * 0.28, 0, 6.283); ctx.fill();
				return;
			}
			// undecided: a sphere split into blue and yellow halves, turning;
			// the partner turns the opposite way, so the two are always opposite
			var spin = (animate ? t * 1.4 : 0.6) * (which === 0 ? 1 : -1) + (which ? Math.PI : 0);
			ctx.save();
			ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.clip();
			ctx.translate(x, y); ctx.rotate(spin);
			ctx.fillStyle = rgba(SKY, 1); ctx.fillRect(-R, -R, R * 2, R);
			ctx.fillStyle = rgba(LEMON, 1); ctx.fillRect(-R, 0, R * 2, R);
			ctx.restore();
			ctx.strokeStyle = rgba(WHITE, 0.95); ctx.lineWidth = 2;
			ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.stroke();
			ctx.fillStyle = rgba(WHITE, 0.6);
			ctx.beginPath(); ctx.arc(x - R * 0.32, y - R * 0.32, R * 0.24, 0, 6.283); ctx.fill();
		}

		function frame(ts) {
			if (!running) return;
			var dt = Math.min(0.05, (ts - last) / 1000); last = ts; t += dt;
			tilt += (tiltGoal - tilt) * 0.05;
			idleTimer += dt;
			if (state === "linked" && idleTimer > 6.5) measure();
			if (state === "measured" && t - stateAt > 2.1) { state = "forming"; stateAt = t; popAt = t; }
			if (state === "forming" && t - stateAt > 1.3) { state = "linked"; stateAt = t; idleTimer = 0; }
			draw();
			requestAnimationFrame(frame);
		}
		function start() {
			if (running || !animate || !visible || document.hidden) return;
			running = true; last = performance.now(); requestAnimationFrame(frame);
		}
		function stop() { running = false; }

		place();
		t = 0.9;
		draw();

		var rt;
		window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { place(); draw(); }, 120); });

		if (live) {
			host.addEventListener("click", function (e) {
				if (e.target.closest("a, button")) return;
				if (!animate) {               // reduced motion: toggle between linked and measured
					if (state === "linked") measure(); else { state = "linked"; ripples = []; draw(); }
					return;
				}
				measure();
			});
			host.addEventListener("pointermove", function (e) {
				if (e.pointerType === "touch") return;
				var r = canvas.getBoundingClientRect();
				tiltGoal = ((e.clientY - r.top) / r.height - 0.5) * -0.25;
			});
			if (animate) {
				if ("IntersectionObserver" in window) {
					new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); else stop(); }).observe(canvas);
				}
				document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
				start();
			}
		}
	}

	document.querySelectorAll("canvas[data-pair]").forEach(function (c) { if (c.getContext) Pair(c); });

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

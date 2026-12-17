/* Флагманська взаємодія з мишкою:
   - Двошаровий GSAP-курсор (серце/приціл + інерційне орбітальне кільце + контекстний бейдж)
   - Магнітне притягання кнопок, логотипу й перемикачів (elastic spring)
   - Локальне світіння рамок і поверхонь карток під курсором (--mx, --my)
   - Біолюмінесцентний шлейф частинок та ЕКГ-хвиля при кліку на полотні */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  var root = document.documentElement;
  var gsap = window.gsap;
  var TAU = Math.PI * 2;

  function isLight() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'light' : matchMedia('(prefers-color-scheme: light)').matches;
  }
  function cols() {
    return isLight()
      ? ['10,118,168', '90,79,214', '217,47,61']
      : ['111,220,255', '154,143,255', '255,90,100'];
  }

  /* ---------- DOM-елементи курсора та аури ---------- */
  var aura = document.createElement('div');
  aura.id = 'fx-aura';
  aura.setAttribute('aria-hidden', 'true');
  document.body.appendChild(aura);

  var fxCanvas = document.createElement('canvas');
  fxCanvas.id = 'fx-canvas';
  fxCanvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(fxCanvas);

  var outer = document.createElement('div');
  outer.className = 'hc-outer';
  outer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(outer);

  var el = document.createElement('div');
  el.className = 'hc';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg class="hc-heart" viewBox="0 0 32 32"><path d="M16 28.5C5 20.5 2 14.5 2 9.8A6.8 6.8 0 0 1 8.8 3c3 0 5.4 1.5 7.2 4.1C17.8 4.5 20.2 3 23.2 3A6.8 6.8 0 0 1 30 9.8c0 4.7-3 10.7-14 18.7z"/></svg>'
               + '<svg class="hc-plus" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13"/><path d="M16 9v14M9 16h14"/></svg>';
  document.body.appendChild(el);

  var pill = document.createElement('div');
  pill.className = 'hc-pill';
  pill.setAttribute('aria-hidden', 'true');
  document.body.appendChild(pill);

  /* ---------- Рух курсора (GSAP quickTo або rAF fallback) ---------- */
  var on = false, tx = -100, ty = -100, px = -100, py = -100, ox = -100, oy = -100;
  var qCoreX, qCoreY, qOutX, qOutY, qAuraX, qAuraY, qPillX, qPillY;
  if (gsap) {
    qCoreX = gsap.quickTo(el, 'x', { duration: 0.14, ease: 'power3.out' });
    qCoreY = gsap.quickTo(el, 'y', { duration: 0.14, ease: 'power3.out' });
    qOutX = gsap.quickTo(outer, 'x', { duration: 0.36, ease: 'power3.out' });
    qOutY = gsap.quickTo(outer, 'y', { duration: 0.36, ease: 'power3.out' });
    qAuraX = gsap.quickTo(aura, 'x', { duration: 0.7, ease: 'power2.out' });
    qAuraY = gsap.quickTo(aura, 'y', { duration: 0.7, ease: 'power2.out' });
    qPillX = gsap.quickTo(pill, 'x', { duration: 0.28, ease: 'power3.out' });
    qPillY = gsap.quickTo(pill, 'y', { duration: 0.28, ease: 'power3.out' });
  } else {
    (function fallbackLoop() {
      px += (tx - px) * 0.35; py += (ty - py) * 0.35;
      ox += (tx - ox) * 0.16; oy += (ty - oy) * 0.16;
      el.style.transform = 'translate(' + px + 'px,' + py + 'px)';
      outer.style.transform = 'translate(' + ox + 'px,' + oy + 'px)';
      aura.style.transform = 'translate(' + ox + 'px,' + oy + 'px)';
      pill.style.transform = 'translate(' + (ox + 22) + 'px,' + (oy + 22) + 'px)';
      requestAnimationFrame(fallbackLoop);
    })();
  }

  /* ---------- Полотно біо-частинок та клік-хвиль ---------- */
  var ctx = fxCanvas.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
  var CW = 0, CH = 0, parts = [], rings = [], fxRaf = 0;
  function resizeFX() {
    CW = innerWidth; CH = innerHeight;
    fxCanvas.width = CW * dpr; fxCanvas.height = CH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeFX();
  addEventListener('resize', resizeFX);

  function spawnParticle(x, y, vx, vy, plus, size, life, colIdx) {
    if (parts.length > 140) parts.shift();
    var c = cols();
    parts.push({
      x: x, y: y, vx: vx, vy: vy,
      plus: plus, size: size,
      life: life, maxLife: life,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.12,
      col: c[colIdx != null ? colIdx : Math.floor(Math.random() * c.length)]
    });
    startFX();
  }

  function spawnRing(x, y, maxR, colIdx, lw) {
    var c = cols();
    rings.push({ x: x, y: y, r: 6, maxR: maxR, life: 1, col: c[colIdx], lw: lw || 2 });
    startFX();
  }

  function drawFX() {
    fxRaf = 0;
    ctx.clearRect(0, 0, CW, CH);
    for (var i = rings.length - 1; i >= 0; i--) {
      var rg = rings[i];
      rg.r += (rg.maxR - rg.r) * 0.13;
      rg.life -= 0.032;
      if (rg.life <= 0) { rings.splice(i, 1); continue; }
      ctx.strokeStyle = 'rgba(' + rg.col + ',' + (rg.life * 0.78) + ')';
      ctx.lineWidth = rg.lw * rg.life;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, TAU); ctx.stroke();
    }
    for (var j = parts.length - 1; j >= 0; j--) {
      var p = parts[j];
      p.x += p.vx; p.y += p.vy;
      p.vx *= 0.94; p.vy *= 0.94;
      p.rot += p.vr;
      p.life -= 0.026;
      if (p.life <= 0) { parts.splice(j, 1); continue; }
      var al = p.life / p.maxLife;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.plus) {
        ctx.strokeStyle = 'rgba(' + p.col + ',' + al + ')';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        var s = p.size * (0.5 + 0.5 * al);
        ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(' + p.col + ',' + (al * 0.85) + ')';
        ctx.beginPath(); ctx.arc(0, 0, p.size * al, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (parts.length || rings.length) fxRaf = requestAnimationFrame(drawFX);
  }
  function startFX() { if (!fxRaf) fxRaf = requestAnimationFrame(drawFX); }

  /* ---------- Логіка pointermove, прожектора карток і шлейфу ---------- */
  var lastTrailX = -999, lastTrailY = -999, velTimer = 0;
  var spotSel = '.pcard, .card, .src, .acc details, .links a, .chip';

  addEventListener('pointermove', function (e) {
    tx = e.clientX; ty = e.clientY;
    if (!on) {
      on = true; px = tx; py = ty; ox = tx; oy = ty;
      root.classList.add('hc-on');
      if (gsap) gsap.set([el, outer, aura, pill], { x: tx, y: ty });
    }
    if (gsap) {
      qCoreX(tx); qCoreY(ty);
      qOutX(tx); qOutY(ty);
      qAuraX(tx); qAuraY(ty);
      qPillX(tx); qPillY(ty);

      // Динамічна деформація зовнішнього кільця при швидкому русі
      var vx = tx - lastTrailX, vy = ty - lastTrailY;
      var spd = Math.hypot(vx, vy);
      if (lastTrailX > -500 && spd > 5) {
        var stretch = Math.min(0.32, spd * 0.008);
        var ang = Math.atan2(vy, vx) * 180 / Math.PI;
        gsap.to(outer, { scaleX: 1 + stretch, scaleY: 1 - stretch * 0.55, rotation: ang, duration: 0.18, overwrite: 'auto' });
        clearTimeout(velTimer);
        velTimer = setTimeout(function () {
          gsap.to(outer, { scaleX: 1, scaleY: 1, duration: 0.35, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
        }, 70);
      }
    }

    // Спавн біо-частинок уздовж швидкого руху мишки
    var dist = Math.hypot(tx - lastTrailX, ty - lastTrailY);
    if (dist > 22) {
      lastTrailX = tx; lastTrailY = ty;
      spawnParticle(
        tx + (Math.random() - 0.5) * 8,
        ty + (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 0.9,
        (Math.random() - 0.5) * 0.9 - 0.25,
        Math.random() < 0.28,
        Math.random() < 0.28 ? 4.2 : 2.3,
        0.95
      );
    }

    // Прожектор всередині карток (--mx, --my)
    var target = e.target && e.target.closest ? e.target.closest(spotSel) : null;
    if (target) {
      var rect = target.getBoundingClientRect();
      target.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
      target.style.setProperty('--my', (e.clientY - rect.top) + 'px');
    }
  }, { passive: true });

  /* ---------- Контекстні стани курсора при наведенні ---------- */
  function getLabel(t) {
    if (!t || !t.closest) return '';
    if (t.closest('.monitor')) return 'Імпульс ♥';
    if (t.closest('#srch')) return 'Пошук';
    if (t.closest('#thm')) return 'Тема';
    if (t.closest('.totop')) return 'Нагору ↑';
    if (t.closest('.stage') || t.closest('a[href*="youtube"]')) return 'Відео ▶';
    if (t.closest('.src, .chip, .links a')) return 'Джерело ↗';
    if (t.closest('.card')) return 'Відкрити →';
    if (t.closest('summary')) return 'Деталі';
    if (t.closest('.btn')) return 'Перейти →';
    return '';
  }

  document.addEventListener('pointerover', function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var inp = t.closest('input, textarea, iframe');
    var lnk = t.closest('a, button, summary, label, [role=button], .monitor');
    var crd = t.closest('.card, .src, .links a');

    el.classList.toggle('hide', !!inp);
    outer.classList.toggle('hide', !!inp);
    el.classList.toggle('link', !!(lnk || crd) && !inp);
    outer.classList.toggle('link', !!(lnk && !crd) && !inp);
    outer.classList.toggle('card-hover', !!crd && !inp);

    var lbl = inp ? '' : getLabel(t);
    if (lbl) {
      pill.textContent = lbl;
      pill.classList.add('show');
    } else {
      pill.classList.remove('show');
    }
  });

  document.documentElement.addEventListener('mouseleave', function () {
    root.classList.remove('hc-on');
    pill.classList.remove('show');
  });
  document.documentElement.addEventListener('mouseenter', function () {
    if (on) root.classList.add('hc-on');
  });

  /* ---------- Магнітні кнопки та іконки ---------- */
  if (gsap) {
    document.querySelectorAll('.btn, .tbtn, .logo, .totop, .filters button').forEach(function (mag) {
      var strength = mag.classList.contains('btn') ? 0.28 : 0.34;
      mag.addEventListener('pointermove', function (e) {
        var r = mag.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * strength;
        var dy = (e.clientY - (r.top + r.height / 2)) * strength;
        gsap.to(mag, { x: dx, y: dy, duration: 0.3, ease: 'power3.out', overwrite: 'auto' });
      });
      mag.addEventListener('pointerleave', function () {
        gsap.to(mag, { x: 0, y: 0, duration: 0.55, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
      });
    });
  }

  /* ---------- Клік: подвійна ЕКГ-хвиля + розліт частинок ---------- */
  document.addEventListener('pointerdown', function (e) {
    el.classList.add('down');
    outer.classList.add('down');
    spawnRing(e.clientX, e.clientY, 72, 2, 2.6);
    spawnRing(e.clientX, e.clientY, 44, 0, 1.8);
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * TAU + Math.random() * 0.4;
      var sp = 2.4 + Math.random() * 4.2;
      spawnParticle(
        e.clientX, e.clientY,
        Math.cos(a) * sp, Math.sin(a) * sp,
        i % 2 === 0,
        i % 2 === 0 ? 5.2 : 2.8,
        1.1,
        i % 3
      );
    }
  });
  document.addEventListener('pointerup', function () {
    el.classList.remove('down');
    outer.classList.remove('down');
  });
})();

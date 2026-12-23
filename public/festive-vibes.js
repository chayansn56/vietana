(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // Switch at 27 Dec 2026 06:00:00 +07:00 (Vietnam morning)
  var SWITCH_TS = Date.parse('2026-12-27T06:00:00+07:00');
  var params = new URLSearchParams(window.location.search);
  var preview = params.get('festive');
  var isNewYear = preview === 'ny2027' ? true : preview === 'xmas' ? false : Date.now() >= SWITCH_TS;

  var BRAND = {
    xmas: {
      badge: 'MERRY CHRISTMAS',
      title: 'Season’s Greetings from VIETANA',
      message: 'Wishing you joyful holidays, warm memories, and unforgettable journeys across Vietnam.',
      gold: '#D4AF37',
      icon: '🎄'
    },
    ny2027: {
      badge: 'HAPPY NEW YEAR 2027',
      title: 'Welcome to 2027 with VIETANA!',
      message: 'Wishing you a brilliant 2027 filled with new adventures, discovery, and seamless travels.',
      gold: '#FDE047',
      icon: '✨'
    }
  };

  var cfg = isNewYear ? BRAND.ny2027 : BRAND.xmas;
  var storageKey = 'vietana_festive_dismissed_' + (isNewYear ? 'ny2027' : 'xmas');
  var dismissed = false;
  try {
    dismissed = !preview && sessionStorage.getItem(storageKey) === '1';
  } catch (e) {}

  var prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!prefersReducedMotion) {
    var canvas = document.createElement('canvas');
    canvas.id = 'festive-vibes-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9998;';
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    var w = (canvas.width = window.innerWidth);
    var h = (canvas.height = window.innerHeight);

    window.addEventListener('resize', function () {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });

    var count = isNewYear ? 55 : 48;
    var particles = [];
    var nyColors = ['#FDE047', '#F59E0B', '#FFFBEB', '#38BDF8', '#F472B6'];

    for (var i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: isNewYear ? Math.random() * 4 + 2 : Math.random() * 3 + 1.5,
        vx: (Math.random() - 0.5) * (isNewYear ? 1.2 : 0.6),
        vy: Math.random() * (isNewYear ? 1.6 : 1.1) + 0.5,
        alpha: Math.random() * 0.6 + 0.35,
        color: isNewYear ? nyColors[i % nyColors.length] : '#FFFFFF',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.06
      });
    }

    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        if (p.y > h + 10) {
          p.y = -10;
          p.x = Math.random() * w;
        }
        if (p.x > w + 10) p.x = -10;
        if (p.x < -10) p.x = w + 10;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (isNewYear) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if (!dismissed) {
    var card = document.createElement('div');
    card.id = 'festive-vibes-card';
    card.setAttribute('role', 'status');
    card.style.cssText = [
      'position:fixed',
      'bottom:20px',
      'right:20px',
      'max-width:340px',
      'width:calc(100vw - 40px)',
      'z-index:9999',
      'border-radius:16px',
      'padding:16px 18px',
      'color:#FFFFFF',
      'font-family:system-ui,-apple-system,sans-serif',
      'box-shadow:0 20px 40px rgba(0,0,0,0.35)',
      'backdrop-filter:blur(12px)',
      '-webkit-backdrop-filter:blur(12px)',
      'border:1px solid ' + (isNewYear ? 'rgba(253,224,71,0.45)' : 'rgba(255,255,255,0.22)'),
      'background:' + (isNewYear
        ? 'linear-gradient(135deg, rgba(15,23,42,0.94), rgba(30,41,59,0.92))'
        : 'linear-gradient(135deg, rgba(127,29,29,0.94), rgba(20,83,45,0.92))'),
      'transition:opacity 0.3s ease, transform 0.3s ease'
    ].join(';');

    card.innerHTML =
      '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<span style="font-size:20px;line-height:1;">' + cfg.icon + '</span>' +
          '<span style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:' + cfg.gold + ';">' + cfg.badge + '</span>' +
        '</div>' +
        '<button id="festive-vibes-close" aria-label="Close holiday greeting" style="background:rgba(255,255,255,0.14);border:none;color:#fff;width:24px;height:24px;border-radius:999px;cursor:pointer;font-size:14px;line-height:1;display:flex;align-items:center;justify-content:center;">×</button>' +
      '</div>' +
      '<div style="margin-top:8px;font-size:15px;font-weight:700;line-height:1.3;">' + cfg.title + '</div>' +
      '<p style="margin:6px 0 0;font-size:12.5px;line-height:1.5;color:rgba(255,255,255,0.88);">' + cfg.message + '</p>';

    document.body.appendChild(card);

    var closeBtn = document.getElementById('festive-vibes-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        card.style.opacity = '0';
        card.style.transform = 'translateY(10px)';
        setTimeout(function () {
          if (card.parentNode) card.parentNode.removeChild(card);
        }, 300);
        try {
          sessionStorage.setItem(storageKey, '1');
        } catch (e) {}
      });
    }
  }
})();

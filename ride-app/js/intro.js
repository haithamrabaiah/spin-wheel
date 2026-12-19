/* ===== شاشة الدخول المتحركة: خريطة ومسار مضيء ودبوس ===== */
const Intro = {
  svg() {
    let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const W = 420, H = 860, xs = [-40, 30, 115, 175, 262, 330, 410, 470], ys = [-40, 60, 150, 235, 330, 420, 500, 590, 680, 760, 860, 920];
    let blocks = '';
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const x0 = xs[i] + 9, x1 = xs[i + 1] - 9, y0 = ys[j] + 9, y1 = ys[j + 1] - 9;
      blocks += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="3" class="ib"/>`;
      for (let k = 0; k < 4; k++) {
        const w = 14 + rnd() * 26, h = 12 + rnd() * 24, x = x0 + 4 + rnd() * Math.max(1, x1 - x0 - w - 8), y = y0 + 4 + rnd() * Math.max(1, y1 - y0 - h - 8);
        blocks += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2" class="ih"/>`;
      }
    }
    const route = 'M30 60 L115 60 L115 420 L262 420 L262 330';
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><filter id="iglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
      <radialGradient id="ivig" cx="50%" cy="45%" r="70%"><stop offset="55%" stop-color="#ffffff" stop-opacity="0"/><stop offset="100%" stop-color="#e9f2ed" stop-opacity=".9"/></radialGradient></defs>
      <g transform="rotate(-9 210 430)">
        <rect x="-200" y="-200" width="820" height="1260" class="ist"/>
        ${blocks}
        <path d="${route}" class="irg" pathLength="1" filter="url(#iglow)"/>
        <path d="${route}" class="irt" pathLength="1"/>
        <circle cx="30" cy="60" r="9" class="idot"/>
        <circle cx="262" cy="330" r="9" class="idot iend"/>
        <g class="ibadge" transform="translate(115 230)"><rect x="-17" y="-17" width="34" height="34" rx="6"/><text y="7" text-anchor="middle">B</text></g>
      </g>
      <rect width="${W}" height="${H}" fill="url(#ivig)"/>
      <g transform="translate(246 323)"><ellipse rx="16" ry="5" class="ish"/><circle r="10" class="iring"/>
        <g class="ipin"><path d="M0 -4C-11 -16 -20 -26 -20 -40a20 20 0 0 1 40 0c0 14 -9 24 -20 36z" class="ipm"/><circle cy="-40" r="7.5" class="iph"/></g>
        <text x="0" y="-112" text-anchor="middle" direction="rtl" class="ipt">مشوارك</text><text x="0" y="-86" text-anchor="middle" direction="rtl" class="ipt">يبدأ من هون!</text></g>
    </svg>`;
  },
  show() {
    if (APP === 'admin' || navigator.webdriver && !/[?&]intro/.test(location.search)) return;
    const el = document.createElement('div'); el.id = 'intro'; el.setAttribute('role', 'presentation');
    el.innerHTML = `${this.svg()}
      <div class="ibrand"><img src="icons/qcar-mark-black.png" alt="Q CAR"><span>${APP === 'captain' ? 'تطبيق الكابتن' : 'اطلب رحلتك بسهولة'}</span></div>`;
    document.body.appendChild(el);
    const end = () => { if (!el.isConnected || el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 450); };
    el.addEventListener('click', end); setTimeout(end, 3400);
  },
};

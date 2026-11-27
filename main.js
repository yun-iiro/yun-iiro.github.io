/* =========================================================
   スマホ用メニューの開閉
   ========================================================= */
const toggle = document.querySelector('.header__toggle');
const nav = document.getElementById('global-nav');

const setOpen = (open) => {
  document.body.classList.toggle('is-menu-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
};

toggle.addEventListener('click', () => {
  setOpen(!document.body.classList.contains('is-menu-open'));
});

nav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setOpen(false));
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') setOpen(false);
});

/* =========================================================
   ファーストビュー：ロゴを線で描いてから塗る
   Outfit の読み込みを待ってから再生する（別のフォントで描かれるのを防ぐ）
   2.5 秒たっても読み込めなければ、そのまま再生する
   ========================================================= */
(() => {
  const fv = document.querySelector('.fv');
  if (!fv) return;

  const fontReady = document.fonts ? document.fonts.load('600 1em Outfit') : Promise.resolve();
  const timeout = new Promise((resolve) => setTimeout(resolve, 2500));

  Promise.race([fontReady, timeout])
    .catch(() => {})
    .then(() => fv.classList.add('is-play'));
})();

/* =========================================================
   FV → About：縦線の先の丸が広がって切り替わる
   - FV と About を重ねた舞台が sticky で画面に留まり、
     .intro__spacer の分スクロールするあいだに丸が広がる
   - 丸ははじめキャラメル色（落ちてくる丸）で、広がりながら About の背景色に変わる
   - 丸の広がりと同時に、About の文字と背景の丸が浮かび上がる
   ========================================================= */
(() => {
  const intro = document.querySelector('.intro');
  const fv = intro && intro.querySelector('.fv');
  const circle = intro && intro.querySelector('.fv__circle');
  const spacer = intro && intro.querySelector('.intro__spacer');
  const about = intro && intro.querySelector('.about');
  // 丸の大きさは、FV の丸と About 背景の切り抜きの両方で使うので舞台に持たせる
  const stage = intro && intro.querySelector('.intro__stage');
  if (!circle || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const CARAMEL = [188, 129, 81];
  const WHITE = [255, 254, 250]; // --color-white

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  let ticking = false;

  // 画面下の中央から、上の両角まで届く大きさにする
  const setSize = () => {
    const size = Math.hypot(fv.clientWidth / 2, fv.clientHeight) * 2 + 4;
    stage.style.setProperty('--circle-size', `${size}px`);
  };

  const update = () => {
    ticking = false;
    const distance = spacer.offsetHeight;
    if (!distance) return;

    const p = clamp(-intro.getBoundingClientRect().top / distance);
    const m = clamp(p / 0.25);
    const color = CARAMEL.map((c, i) => Math.round(c + (WHITE[i] - c) * m));

    stage.style.setProperty('--circle-scale', easeInOut(p).toFixed(4));
    fv.style.setProperty('--fv-fade', clamp(1 - p * 1.4).toFixed(3));
    fv.style.setProperty('--fv-zoom', (1 + 0.15 * p).toFixed(3));
    circle.style.backgroundColor = `rgb(${color.join(', ')})`;

    // 丸が広がりはじめたら About を浮かび上がらせる（30%〜90% のあいだ）
    const reveal = clamp((p - 0.3) / 0.6);
    about.style.setProperty('--about-reveal', reveal.toFixed(3));

    // 文字は、白い丸が文字のあたりまで広がってから一度に再生する（スクロールで戻ったら隠し直す）
    if (reveal >= 0.5) about.classList.add('is-shown');
    else if (reveal === 0) about.classList.remove('is-shown');

    // 背景の丸は、白い丸がキャラメル色から白になりきってから現れる
    about.style.setProperty('--about-bg-reveal', clamp((p - 0.25) / 0.15).toFixed(3));
  };

  // メニューの「iiroについて」は、About が浮かび上がりきった位置へ移動する
  document.querySelectorAll('a[href="#about"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (!spacer.offsetHeight) return;
      e.preventDefault();
      window.scrollTo({ top: intro.offsetTop + spacer.offsetHeight, behavior: 'smooth' });
    });
  });

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  setSize();
  update();
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', () => {
    setSize();
    requestUpdate();
  });
})();

/* =========================================================
   セクション見出し：画面に入ったら、文字が下からせり上がる（一度だけ）
   ========================================================= */
(() => {
  const targets = document.querySelectorAll('[data-reveal]');
  if (!targets.length) return;

  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-shown'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-shown');
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -15% 0px' }
  );

  targets.forEach((el) => observer.observe(el));
})();

/* =========================================================
   About iiro 背景：奥行きのある丸
   - z（0 = 奥 / 1 = 手前）で大きさ・濃さ・動く量を変えて立体感を出す
   - マウスとスクロールに合わせて、手前の丸ほど大きくずれる（視差）
   ========================================================= */
(() => {
  const section = document.querySelector('.about');
  const canvas = section && section.querySelector('.about__bg');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  // 配色（style.css の --color-olive / --color-caramel / クリームの濃いめ）
  const COLORS = [
    [79, 96, 69],
    [188, 129, 81],
    [214, 205, 168],
  ];

  let width = 0;
  let height = 0;
  let circles = [];
  let running = false;

  // マウス位置（-0.5〜0.5）。ease でなめらかに追従させる
  const mouse = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };

  const rand = (min, max) => min + Math.random() * (max - min);

  // 手前の大きな丸は、中央の文字の上を避けて配置する
  const createCircle = (i) => {
    const z = Math.random();
    let x;
    let y;
    do {
      x = Math.random();
      y = Math.random();
    } while (z > 0.55 && Math.abs(x - 0.5) < 0.28 && Math.abs(y - 0.5) < 0.26);

    return {
      x,
      y,
      z,
      color: COLORS[i % COLORS.length],
      filled: Math.random() > 0.45,
      phase: rand(0, Math.PI * 2),
      speed: rand(0.6, 1.2),
    };
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = section.clientWidth;
    height = section.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 画面が小さいほど丸を減らす
    const count = width < 768 ? 9 : 16;
    if (circles.length !== count) {
      circles = Array.from({ length: count }, (_, i) => createCircle(i)).sort((a, b) => a.z - b.z);
    }
  };

  const draw = (time) => {
    ctx.clearRect(0, 0, width, height);

    eased.x += (mouse.x - eased.x) * 0.05;
    eased.y += (mouse.y - eased.y) * 0.05;

    // セクションが画面中央からどれだけずれているか（スクロール視差用）
    const rect = section.getBoundingClientRect();
    const scroll = (rect.top + rect.height / 2 - window.innerHeight / 2) / window.innerHeight;

    const base = Math.min(width, height);

    circles.forEach((c) => {
      const depth = 0.3 + c.z * 0.7;
      const t = time * 0.0002 * c.speed * (1 + c.z);
      const radius = base * (0.012 + depth * 0.055);

      const px = (c.x + Math.sin(t + c.phase) * 0.035) * width - eased.x * 70 * depth;
      const py = (c.y + Math.cos(t * 1.2 + c.phase) * 0.045) * height - eased.y * 45 * depth + scroll * 90 * depth;
      const alpha = 0.12 + c.z * 0.38;
      const [r, g, b] = c.color;

      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      if (c.filled) {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha + 0.1})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
  };

  const loop = (time) => {
    if (!running) return;
    // FV の白い丸がまだ広がっていない（背景の丸が見えない）あいだは描かない
    if (section.style.getPropertyValue('--about-bg-reveal') !== '0.000') draw(time);
    requestAnimationFrame(loop);
  };

  const start = () => {
    if (running || reduceMotion) return;
    running = true;
    requestAnimationFrame(loop);
  };

  const stop = () => {
    running = false;
  };

  resize();
  draw(0);

  window.addEventListener('resize', () => {
    resize();
    if (!running) draw(0);
  });

  // 視差効果を減らす設定の人には、止まった状態で表示する
  if (reduceMotion) return;

  if (finePointer) {
    section.addEventListener('mousemove', (e) => {
      const rect = section.getBoundingClientRect();
      mouse.x = (e.clientX - rect.left) / rect.width - 0.5;
      mouse.y = (e.clientY - rect.top) / rect.height - 0.5;
    });
    section.addEventListener('mouseleave', () => {
      mouse.x = 0;
      mouse.y = 0;
    });
  }

  // 画面に見えているときだけ動かす
  new IntersectionObserver((entries) => {
    entries[0].isIntersecting ? start() : stop();
  }).observe(section);
})();

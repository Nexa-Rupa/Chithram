// Chithram landing page. Works without JS (content shows); with JS + GSAP it animates.
const SAMPLES = [
  { slug: 'whiteboard', name: 'Whiteboard Lecture', tagline: 'Teacher-style board: one idea per line, circles and highlights as you speak.', title: 'What is an API?', format: '16:9', voice: 'Michael (free)', captions: 'Classic', prompt: 'Make a 30-second whiteboard lesson explaining what an API is, with a restaurant example.' },
  { slug: 'cartoon', name: 'Cartoon Short', tagline: 'Two characters act out the idea with a friendly robot. Great for kids.', title: 'Why is the sky blue?', format: '9:16', voice: 'Heart (free)', captions: 'Bold', prompt: 'Make a cartoon short for kids about why the sky is blue.' },
  { slug: 'tutorial', name: 'Motion Tutorial', tagline: 'Course-style slides: motion graphics, bullet builds and real code typed on screen.', title: 'Python lists in 30 seconds', format: '16:9', voice: 'George (free)', captions: 'Minimal', prompt: 'Make a 30-second motion tutorial on Python lists with real code.' },
  { slug: 'collage', name: 'Paper Collage Explainer', tagline: 'Cut-out paper, tape, grain and slamming headlines. Documentary feel.', title: 'Why do cats land on their feet?', format: '16:9', voice: 'Emma (free)', captions: 'Classic', prompt: 'Make a paper collage explainer: why do cats always land on their feet?' },
  { slug: 'vintage', name: 'Vintage 2D', tagline: '1930s cartoon: black-and-white ink, film grain, title cards and bouncing characters.', title: 'The Case of the Stale Bread', format: '16:9', voice: 'Bella (free)', captions: 'Classic', prompt: 'Make a 1930s vintage cartoon about why bread goes stale.' },
  { slug: 'stickman', name: 'Stickman Story', tagline: 'Hand-drawn stick figures on notebook paper act it out, with doodles and bubbles.', title: 'Why do we yawn?', format: '16:9', voice: 'Heart (free)', captions: 'Classic', prompt: 'Make a stickman story about why we yawn.' },
  { slug: 'stats', name: 'Stats & Top-10 Short', tagline: 'Bold colour cards, numbers that count up and ranked lists. Built for Shorts.', title: 'Water on Earth', format: '9:16', voice: 'Bella (free)', captions: 'Karaoke', prompt: 'Make a stats short about water on Earth, with a donut chart.' },
  { slug: 'story3d', name: '3D Story Short', tagline: 'Blocky 3D toy world with a moving camera. Meera, Arjun and Bot in 3D.', title: 'How do rockets fly?', format: '9:16', voice: 'Heart (free)', captions: 'Bold', prompt: 'Make a 3D story short about how rockets fly.' },
  { slug: 'charts', name: 'Data & Charts Explainer', tagline: 'Animated bar, line, donut, ring, versus and timeline charts with kinetic headlines.', title: 'How the internet grew', format: '16:9', voice: 'George (free)', captions: 'Minimal', prompt: 'Make a data and charts explainer on how the internet grew.' },
  { slug: 'ugc', name: 'UGC Reel', tagline: 'A creator talks to camera in their room: hook text, stickers, comment replies.', title: 'The 24-hour rule', format: '9:16', voice: 'Heart (free)', captions: 'Karaoke', prompt: 'Make a UGC reel with a money-saving tip: the 24-hour rule.' },
  { slug: 'news', name: 'Regional News Reel', tagline: 'Fast vertical news: breaking headlines, key facts and a ticker. Works in Indian languages.', title: 'Free AI video studio', format: '9:16', voice: 'Michael (free)', captions: 'Bold', prompt: 'Make a news reel about a free AI video studio that runs on your PC.' },
  { slug: 'logo', name: 'Logo Reveal', tagline: 'Your logo assembles, glitches, shines, bursts or inks in, with a sound sting. 8 reveals.', title: 'Chithram', format: '16:9', voice: 'Sound effects only', captions: 'None', prompt: 'Make a logo reveal for my channel with my logo file, brand colour #7B2FF7.' },
  { slug: 'intro', name: 'Channel Intro & Outro', tagline: 'Channel opener, episode title card, subscribe reminder and an end screen.', title: 'Chithram Studio', format: '16:9', voice: 'Sound effects only', captions: 'None', prompt: 'Make a channel intro, an episode title card and an end screen for my channel.' },
  { slug: 'kinetic', name: 'Kinetic Typography', tagline: 'The words fill the screen exactly as they are spoken: stack, slam, rise, scramble, type.', title: 'Why small habits win', format: '9:16', voice: 'Heart (free)', captions: 'Built in', prompt: 'Make a kinetic typography reel about why small habits win.' },
  { slug: 'trailer', name: 'Cinematic Trailer', tagline: 'Letterbox, light leaks, flares, deep booms and big metallic titles.', title: 'The Last Lesson', format: '16:9', voice: 'Sound design only', captions: 'None', prompt: 'Make a cinematic trailer for my course launch.' },
  { slug: 'promo', name: 'Product Promo', tagline: 'Launch video with a laptop or phone mock-up, cursor clicks, feature cards and a call to action.', title: 'Meet Chithram', format: '16:9', voice: 'Heart (free)', captions: 'Classic', prompt: 'Make a product promo for my app, using this screenshot.' },
  { slug: 'overlay', name: 'Overlay Pack', tagline: 'Lower thirds, callouts, subscribe button, ticker and titles as transparent clips for any editor.', title: 'Chithram overlays', format: '16:9', voice: 'Sound effects only', captions: 'None', prompt: 'Make an overlay pack for my channel: lower third with my name, subscribe button and a ticker.' },
  { slug: 'isometric', name: 'Isometric Pastel', tagline: 'Pictures stand on 3D tiles over a pastel isometric floor. Great for processes and tech.', title: 'How does a parcel find you?', format: '16:9', voice: 'Michael (free)', captions: 'Minimal', prompt: 'Make an isometric video on how a parcel finds your door.' },
  { slug: 'flatscience', name: 'Flat-Vector Science', tagline: 'Deep space gradients, planets and round flat pictures with crescent shadows.', title: 'Why does the Moon change shape?', format: '16:9', voice: 'Heart (free)', captions: 'Classic', prompt: 'Make a flat-vector science video on why the Moon changes shape.' },
  { slug: 'chalkboard', name: 'Chalkboard Lesson', tagline: 'Chalk pictures and handwriting draw themselves on a dusty green board.', title: 'Why does ice float?', format: '16:9', voice: 'Emma (free)', captions: 'Classic', prompt: 'Make a chalkboard lesson on why ice floats.' },
  { slug: 'neon', name: 'Neon Sign at Night', tagline: 'Glowing glass-tube pictures flicker on over wet brick and pavement.', title: 'What happens when you sleep?', format: '9:16', voice: 'Michael (free)', captions: 'Karaoke', prompt: 'Make a neon short about what happens when you sleep.' },
  { slug: 'glass', name: 'Glassmorphism', tagline: 'Frosted glass panels over drifting colour. Made for apps, SaaS and AI topics.', title: 'What is the cloud?', format: '16:9', voice: 'George (free)', captions: 'Minimal', prompt: 'Make a glassmorphism explainer on what the cloud is.' },
  { slug: 'clay3d', name: 'Soft 3D Clay', tagline: 'Puffy pastel objects that bounce and squash, with soft light and rounded cards.', title: 'How do bees make honey?', format: '9:16', voice: 'Heart (free)', captions: 'Bold', prompt: 'Make a soft 3D clay short on how bees make honey.' },
  { slug: 'newsprint', name: 'Vintage Newsprint', tagline: 'An old broadsheet: engraved halftone pictures, ruled columns and red pencil marks.', title: 'The day the Moon got visitors', format: '16:9', voice: 'George (free)', captions: 'Classic', prompt: 'Make a vintage newsprint video about the first Moon landing.' },
  { slug: 'claymation', name: 'Claymation Set', tagline: 'Lumpy plasticine models on a tabletop set, moving in 12-a-second stop motion.', title: 'Why does bread rise?', format: '16:9', voice: 'Bella (free)', captions: 'Classic', prompt: 'Make a claymation video on why bread rises.' },
  { slug: 'zine', name: 'Punk Zine Collage', tagline: 'Ransom-note letters, photocopied cut-outs, tape and hot pink ink in jumpy stop motion.', title: 'Your attention is for sale', format: '9:16', voice: 'Michael (free)', captions: 'Karaoke', prompt: 'Make a punk zine short about how apps sell your attention.' },
  { slug: 'isotype', name: 'ISOTYPE Pictograms', tagline: 'Flat pictograms that count: percentages become rows of repeated figures.', title: 'Where is all the water?', format: '16:9', voice: 'Emma (free)', captions: 'Minimal', prompt: 'Make an ISOTYPE pictogram video on where the water on Earth is.' },
  { slug: 'bauhaus', name: 'Bauhaus Poster', tagline: 'Red, blue and yellow geometry on aged paper with strict ruled layouts.', title: 'What makes a design good?', format: '16:9', voice: 'George (free)', captions: 'Minimal', prompt: 'Make a Bauhaus poster video on what makes a design good.' },
  { slug: 'memphis', name: 'Memphis Group', tagline: '1980s pastel, squiggles, thick outlines and hard shadows with springy motion.', title: 'Remember more with one trick', format: '9:16', voice: 'Bella (free)', captions: 'Bold', prompt: 'Make a Memphis style short on one trick to remember more.' },
  { slug: 'gouache', name: 'Gouache Travel Poster', tagline: 'Painted skies and hills with dry-brush edges and bold poster lettering.', title: 'Why are deserts cold at night?', format: '16:9', voice: 'Emma (free)', captions: 'Classic', prompt: 'Make a gouache travel poster video on why deserts are cold at night.' },
  { slug: 'tarot', name: 'Tarot Card', tagline: 'Gold-foil cards are dealt and flipped on dark velvet, one idea per card.', title: 'Three habits for your future', format: '9:16', voice: 'Heart (free)', captions: 'Classic', prompt: 'Make a tarot card short on three habits for your future.' },
];

const PROMPTS = [
  { tag: 'Teachers', text: 'Use Chithram to make a 60-second whiteboard lesson on photosynthesis for class 6, with a student asking a question.' },
  { tag: 'Shorts', text: 'Make a 45-second stats short about how much water a cow drinks, in Telugu, with karaoke captions.' },
  { tag: 'Kids', text: 'Make a cartoon short where Meera and Arjun learn why the moon changes shape. Use the Heart voice.' },
  { tag: 'Developers', text: 'Make a 90-second motion tutorial on JavaScript promises with real code on the slides.' },
  { tag: 'Creators', text: 'Make a 40-second UGC reel about saving money. Use my HeyGen avatar for each scene, then render it with Chithram.' },
  { tag: 'News', text: 'Make a Hindi news reel on today’s top tech story, three scenes, with a BREAKING label.' },
];

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const media = (slug, ext) => `samples/${slug}.${ext}`;

// ---------- build dynamic sections ----------
const grid = $('#style-grid');
grid.innerHTML = SAMPLES.map(
  (s) => `<button type="button" class="style-card reveal-card" data-slug="${s.slug}" aria-label="Play the ${s.name} sample">
    <div class="style-media">
      <img src="assets/styles/style-${s.slug}.png" alt="" loading="lazy" />
      <video muted playsinline loop preload="none" data-src="${media(s.slug, 'mp4')}"></video>
      <span class="fmt">${s.format === '9:16' ? 'VERTICAL' : 'LANDSCAPE'}</span>
      <span class="play" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path fill="#fff" d="M8 5v14l11-7z"/></svg></span>
    </div>
    <div class="style-body"><h3>${s.name}</h3><p>${s.tagline}</p></div>
  </button>`,
).join('');

$('#prompt-grid').innerHTML = PROMPTS.map(
  (p, i) => `<article class="prompt"><span class="tag">${p.tag}</span><q id="p${i}">${p.text}</q><button type="button" class="copy" data-copy="#p${i}">Copy</button></article>`,
).join('');

// ---------- hover-to-play style cards ----------
function load(v) {
  if (!v.src && v.dataset.src) v.src = v.dataset.src;
}
$$('.style-card').forEach((card) => {
  const v = $('video', card);
  const start = () => {
    load(v);
    v.play().then(() => card.classList.add('playing')).catch(() => {});
  };
  const stop = () => {
    v.pause();
    card.classList.remove('playing');
  };
  card.addEventListener('mouseenter', start);
  card.addEventListener('mouseleave', stop);
  card.addEventListener('focus', start);
  card.addEventListener('blur', stop);
  card.addEventListener('click', () => {
    pick(card.dataset.slug, true);
    $('#samples').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });
});

// ---------- sample player ----------
const pv = $('#player-video');
let filter = 'all';
let current = SAMPLES[0].slug;
function renderList() {
  $('#player-list').innerHTML = SAMPLES.filter((s) => filter === 'all' || s.format === filter)
    .map((s) => `<li><button type="button" data-slug="${s.slug}" class="${s.slug === current ? 'on' : ''}"><img src="${media(s.slug, 'jpg')}" alt="" loading="lazy" />${s.name}</button></li>`)
    .join('');
  $$('#player-list button').forEach((b) => b.addEventListener('click', () => pick(b.dataset.slug, true)));
}
function pick(slug, play) {
  const s = SAMPLES.find((x) => x.slug === slug);
  current = slug;
  pv.poster = media(slug, 'jpg');
  pv.src = media(slug, 'mp4');
  $('.player-stage').style.aspectRatio = s.format === '9:16' ? '9 / 12' : '16 / 9';
  $('#player-style').textContent = s.name;
  $('#player-title').textContent = s.title;
  $('#player-voice').textContent = s.voice;
  $('#player-captions').textContent = s.captions;
  $('#player-format').textContent = s.format === '9:16' ? 'Vertical 9:16' : 'Landscape 16:9';
  $('#player-prompt').textContent = `“${s.prompt}”`;
  renderList();
  if (play) pv.play().catch(() => {});
}
$$('.player-filter button').forEach((b) =>
  b.addEventListener('click', () => {
    filter = b.dataset.filter;
    $$('.player-filter button').forEach((x) => x.classList.toggle('on', x === b));
    const first = SAMPLES.find((s) => filter === 'all' || s.format === filter);
    if (!SAMPLES.find((s) => s.slug === current && (filter === 'all' || s.format === filter))) pick(first.slug, false);
    else renderList();
  }),
);
pick(current, false);

// ---------- copy buttons ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('.copy');
  if (!b) return;
  const t = $(b.dataset.copy)?.innerText ?? '';
  navigator.clipboard?.writeText(t).then(() => {
    const old = b.textContent;
    b.textContent = 'Copied';
    setTimeout(() => (b.textContent = old), 1400);
  });
});

// ---------- nav background on scroll ----------
const nav = $('#nav');
const onScroll = () => nav.classList.toggle('scrolled', scrollY > 30);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ---------- star field ----------
(function stars() {
  const c = $('#stars');
  const ctx = c.getContext('2d');
  let w, h, pts;
  const size = () => {
    w = c.width = innerWidth * devicePixelRatio;
    h = c.height = innerHeight * devicePixelRatio;
    pts = Array.from({ length: Math.round((innerWidth * innerHeight) / 9000) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.4 + 0.3, t: Math.random() * 6.28, s: 0.004 + Math.random() * 0.012 }));
  };
  size();
  addEventListener('resize', size);
  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      p.t += p.s;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(p.t));
      ctx.fillStyle = p.r > 1.3 ? '#ffc233' : '#c9b8ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * devicePixelRatio, 0, 6.28);
      ctx.fill();
    }
    if (!reduce) requestAnimationFrame(tick);
  };
  tick();
})();

// ---------- karaoke demo ----------
(function karaoke() {
  const words = $$('.kara span');
  let i = 0;
  if (reduce) return words.forEach((w) => w.classList.add('on'));
  setInterval(() => {
    words.forEach((w, k) => w.classList.toggle('on', k <= i));
    i = (i + 1) % (words.length + 2);
  }, 420);
})();

// ---------- hero studio demo (types the prompt, ticks the steps, plays the video) ----------
function heroDemo() {
  const typed = $('.typed');
  const text = typed.dataset.text;
  const steps = $$('.steps li');
  const pct = $('.pct');
  const screen = $('.screen');
  const video = $('#hero-video');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (reduce) {
    typed.textContent = text;
    steps.forEach((s) => s.classList.add('done'));
    pct.textContent = '100%';
    load(video);
    screen.classList.add('live');
    return;
  }
  (async function loop() {
    for (;;) {
      typed.textContent = '';
      steps.forEach((s) => s.classList.remove('active', 'done'));
      pct.textContent = '0%';
      screen.classList.remove('live');
      video.pause();
      await wait(500);
      for (const ch of text) {
        typed.textContent += ch;
        await wait(ch === ' ' ? 40 : 26);
      }
      await wait(400);
      for (let k = 0; k < steps.length; k++) {
        steps[k].classList.add('active');
        if (k === steps.length - 1) {
          for (let p = 0; p <= 100; p += 4) {
            pct.textContent = `${p}%`;
            await wait(28);
          }
        } else await wait(900);
        steps[k].classList.replace('active', 'done');
      }
      load(video);
      video.currentTime = 0;
      video.play().catch(() => {});
      screen.classList.add('live');
      await wait(13000);
    }
  })();
}

// ---------- tilt + spotlight on cards ----------
function tilt() {
  if (reduce || matchMedia('(hover: none)').matches) return;
  $$('.tilt').forEach((el) => {
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
      el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 6}deg)`;
    });
    el.addEventListener('mouseleave', () => (el.style.transform = ''));
  });
  const studio = $('.studio');
  addEventListener('mousemove', (e) => {
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    studio.style.transform = `perspective(1200px) rotateY(${x * -8}deg) rotateX(${y * 6}deg)`;
  });
  $$('.magnetic').forEach((b) => {
    b.addEventListener('mousemove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    });
    b.addEventListener('mouseleave', () => (b.style.transform = ''));
  });
}

// ---------- GSAP scroll animations ----------
function animate() {
  const g = window.gsap;
  const reveals = '.reveal, .card, .how-step, .prompt, .install-list li, details, .ai-col, .code-card';
  if (!g || reduce) {
    $$(reveals).forEach((el) => (el.style.opacity = 1));
    $('.setup-mini')?.classList.add('go');
    $('.bars')?.classList.add('go');
    return;
  }
  g.registerPlugin(window.ScrollTrigger);

  // hero entrance
  const tl = g.timeline({ defaults: { ease: 'power4.out' } });
  tl.from('.nav', { y: -40, opacity: 0, duration: 0.8 })
    .from('.hero-title .word', { yPercent: 110, rotate: 4, duration: 1, stagger: 0.07 }, '-=0.4')
    .fromTo('.hero-copy .reveal', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.12 }, '-=0.7')
    .from('.studio', { y: 80, opacity: 0, rotateX: 18, scale: 0.94, duration: 1.2 }, '-=1');
  // count-up stats
  $$('[data-count]').forEach((el) => {
    const n = Number(el.dataset.count);
    const pre = el.dataset.prefix ?? '';
    const o = { v: 0 };
    g.to(o, { v: n, duration: 1.6, delay: 0.8, ease: 'power2.out', onUpdate: () => (el.textContent = pre + Math.round(o.v)) });
  });

  // section titles: words rise in
  $$('.split').forEach((h) => {
    h.innerHTML = h.textContent
      .split(' ')
      .map((w) => `<span style="display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.08em"><span class="w" style="display:inline-block">${w}</span></span>`)
      .join(' ');
    g.from($$('.w', h), { yPercent: 110, duration: 0.9, ease: 'power4.out', stagger: 0.05, scrollTrigger: { trigger: h, start: 'top 85%' } });
  });
  $$('.section-head .eyebrow, .section-head .lede').forEach((el) => g.from(el, { y: 20, opacity: 0, duration: 0.8, scrollTrigger: { trigger: el, start: 'top 88%' } }));

  // generic reveals
  g.utils.toArray('.card, .prompt, .ai-col, .code-card').forEach((el, i) => {
    g.fromTo(el, { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', delay: (i % 3) * 0.08, scrollTrigger: { trigger: el, start: 'top 90%' } });
  });
  g.utils.toArray('.install-list li, details').forEach((el, i) => {
    g.fromTo(el, { x: -30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7, ease: 'power3.out', delay: (i % 6) * 0.05, scrollTrigger: { trigger: el, start: 'top 92%' } });
  });

  // how it works: steps slide in, the rail fills with scroll
  g.utils.toArray('.how-step').forEach((el) => {
    g.fromTo(el, { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 80%' } });
    g.from($('.how-num', el), { scale: 0, rotate: -90, duration: 0.8, ease: 'back.out(2)', scrollTrigger: { trigger: el, start: 'top 80%' } });
  });
  g.to('.how-fill', { height: '100%', ease: 'none', scrollTrigger: { trigger: '.how-steps', start: 'top 60%', end: 'bottom 60%', scrub: true } });
  window.ScrollTrigger.create({ trigger: '.setup-mini', start: 'top 85%', onEnter: () => $('.setup-mini').classList.add('go') });
  window.ScrollTrigger.create({ trigger: '.bars', start: 'top 90%', onEnter: () => $('.bars').classList.add('go') });

  // style cards: staggered pop
  g.from('.style-card', { y: 70, opacity: 0, scale: 0.94, duration: 0.9, ease: 'power3.out', stagger: { each: 0.06, from: 'start' }, scrollTrigger: { trigger: '#style-grid', start: 'top 85%' } });

  // player rises
  g.from('.player-stage', { y: 60, opacity: 0, scale: 0.96, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.player', start: 'top 85%' } });
  g.from('.player-side > *', { x: 40, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.player', start: 'top 85%' } });

  // parallax orbs
  g.to('.orb-a', { yPercent: 40, ease: 'none', scrollTrigger: { trigger: 'body', start: 'top top', end: 'bottom bottom', scrub: true } });
  g.to('.orb-b', { yPercent: -50, ease: 'none', scrollTrigger: { trigger: 'body', start: 'top top', end: 'bottom bottom', scrub: true } });

  // CTA
  g.from('.cta-mark', { scale: 0.3, rotate: -40, opacity: 0, duration: 1.1, ease: 'back.out(1.8)', scrollTrigger: { trigger: '.cta', start: 'top 80%' } });
}

// Pause the hero video when it scrolls away, to save battery.
new IntersectionObserver(([e]) => {
  const v = $('#hero-video');
  if (!e.isIntersecting) v.pause();
  else if ($('.screen').classList.contains('live')) v.play().catch(() => {});
}).observe($('.studio'));

addEventListener('load', () => {
  animate();
  tilt();
});
heroDemo();

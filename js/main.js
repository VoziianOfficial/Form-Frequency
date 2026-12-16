const config = window.agency || {};
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
function fill(selector, value) {
  all(selector).forEach(node => { node.textContent = value; });
}
const siteTitle = typeof config.tabTitle === 'string' ? config.tabTitle : config.name;
if (typeof siteTitle === 'string') document.title = (document.body.dataset.title === 'Main' ? '' : document.body.dataset.title + ' · ') + siteTitle;
if (typeof config.favicon === 'string') all('link[rel="icon"]').forEach(link => { link.href = config.favicon; });
if (typeof config.logo === 'string') all('[data-logo]').forEach(img => { img.src = config.logo; });
for (const key of ['name','footer','address','disclaimer']) if (typeof config[key] === 'string') fill('[data-' + key + ']',config[key]);
if (typeof config.collabTitle === 'string') fill('[data-collab-title]',config.collabTitle);
if (typeof config.collabText === 'string') fill('[data-collab-text]',config.collabText);
if (typeof config.email === 'string') all('[data-mail]').forEach(link => { link.href = 'mailto:' + config.email.trim(); link.textContent = config.email.trim(); });
all('[data-link]').forEach(link => {
  const href = config.links?.[link.dataset.link];
  if (typeof href === 'string' && href.trim()) link.href = href;
});
const head = one('.head');
const menu = one('.menu');
const navigation = one('#main-navigation');
const mobileNavigation = matchMedia('(max-width:1024px)');
let menuScrollY = 0;
function syncNavigation() {
  navigation.inert = mobileNavigation.matches && !head.classList.contains('open');
}
function toggleMenu(open, {restoreFocus = true} = {}) {
  open = Boolean(open && mobileNavigation.matches);
  const wasOpen = head.classList.contains('open');
  if (open === wasOpen) {syncNavigation();return;}
  if (open) {
    menuScrollY = window.scrollY;
    document.body.style.setProperty('--menu-scroll',`-${menuScrollY}px`);
  }
  head.classList.toggle('open',open);
  document.body.classList.toggle('menu-open',open);
  for (const node of all('body > main,body > footer,.cookie')) node.inert = open;
  syncNavigation();
  if (!open) {
    showServices(false);
    document.body.style.removeProperty('--menu-scroll');
    const root = document.documentElement;
    const scrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0,menuScrollY);
    root.style.scrollBehavior = scrollBehavior;
  }
  if (open || restoreFocus) menu.focus({preventScroll:true});
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open ? 'Close navigation' : 'Open navigation');
}
syncNavigation();
menu.onclick = () => toggleMenu(!head.classList.contains('open'));
const servicesMenu = one('.service-menu');
const serviceTrigger = one('.service-trigger');
function showServices(open) {
  servicesMenu.classList.toggle('expanded',open);
  serviceTrigger.setAttribute('aria-expanded',String(open));
  one('.service-options').inert = !open;
}
showServices(false);
servicesMenu.addEventListener('pointerenter',event => {
  if(event.pointerType === 'mouse' && !matchMedia('(max-width:1024px)').matches) showServices(true);
});
servicesMenu.addEventListener('pointerleave',() => {
  if(!servicesMenu.contains(document.activeElement)) showServices(false);
});
serviceTrigger.onclick = event => {
  if(event.detail && matchMedia('(hover:hover) and (min-width:1025px)').matches) showServices(true);
  else showServices(!servicesMenu.classList.contains('expanded'));
};
servicesMenu.addEventListener('focusout',event => {
  if(!servicesMenu.contains(event.relatedTarget)) showServices(false);
});
document.addEventListener('pointerdown',event => {
  if(!servicesMenu.contains(event.target)) showServices(false);
});
document.addEventListener('keydown',e => {
  if (e.key === 'Tab' && mobileNavigation.matches && head.classList.contains('open')) {
    const items = [...head.querySelectorAll('a[href],button:not([disabled])')].filter(node =>
      !node.closest('[inert]') && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden'
    );
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {e.preventDefault();last.focus();}
    else if (!e.shiftKey && document.activeElement === last) {e.preventDefault();first.focus();}
  }
  if(e.key !== 'Escape') return;
  if(servicesMenu.classList.contains('expanded')) {showServices(false);serviceTrigger.focus();}
  else if(head.classList.contains('open')) {toggleMenu(false);menu.focus();}
});
mobileNavigation.addEventListener('change',() => {toggleMenu(false);syncNavigation();});
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
document.addEventListener('click',event => {
  const link = event.target.closest('a[href]');
  if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target) return;
  toggleMenu(false,{restoreFocus:false});
  const url = new URL(link.href);
  if(url.origin !== location.origin || !/\.html$/.test(url.pathname) || reduced.matches || url.pathname === location.pathname) return;
  event.preventDefault();
  document.body.classList.add('leaving');
  setTimeout(() => location.assign(url.href),170);
});
window.addEventListener('pageshow',() => document.body.classList.remove('leaving'));
const cookie = one('.cookie');
try {cookie.hidden = localStorage.getItem('studio-policy') === 'yes';} catch {cookie.hidden = false;}
cookie.querySelector('button').onclick = () => {
  cookie.hidden = true;
  try {localStorage.setItem('studio-policy','yes');} catch {}
};
const hero = one('.hero');
if (one('.comparison')) {
  const comparison = one('.comparison');
  comparison.querySelector('input').oninput = event => comparison.style.setProperty('--position',event.target.value + '%');
}
if (one(".staff")) {
  const disciplines = [
    ['Media strategy','Turns the brief into a channel plan, budget split and audience hypothesis.'],
    ['Creative direction','Builds hooks, art direction and placement-specific ad variations.'],
    ['Measurement','Connects conversion events with a reporting view the team can act on.']
  ];
  function carousel(box, items) {
    let index = 0;
    const slide = box.querySelector('.slide');
    function show(step) {
      index = (index + step + items.length) % items.length;
      const heading = document.createElement('h3');
      const body = document.createElement('p');
      heading.textContent = items[index][0];
      body.textContent = items[index][1];
      slide.replaceChildren(heading,body);
      box.querySelectorAll('.crew-object').forEach((icon,i) => icon.classList.toggle('active',i === index));
      box.querySelectorAll(".crew-back img").forEach((photo,i) => photo.classList.toggle("active",i === index));
      if(!reduced.matches) slide.animate([{opacity:.2,transform:'translateX(9px)'},{opacity:1,transform:'translateX(0)'}],{duration:280});
    }
    box.querySelectorAll('[data-step]').forEach(button => button.onclick = () => show(Number(button.dataset.step)));
    box.onkeydown = e => {if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){e.preventDefault();show(e.key === 'ArrowRight' ? 1 : -1);}};
    const swipeArea = box.closest('.staff') || box;
    let start;
    swipeArea.ontouchstart = e => {start = e.touches[0].clientX;};
    swipeArea.ontouchend = e => {const diff=e.changedTouches[0].clientX-start;if(Math.abs(diff)>40) show(diff<0 ? 1 : -1);};
    show(0);
  }
  carousel(one('.slider'),disciplines);
}
function initializeContactForm(form) {
  const settings = config.form || {};
  const message = form.elements.namedItem('message');
  const service = form.elements.namedItem('service');
  const button = form.querySelector('button[type="submit"],button:not([type])');
  const status = form.querySelector('output');
  if (!message || !service || !button || !status) return;
  const limit = settings.maxLength;
  if (Number.isInteger(limit) && limit > 0 && limit <= 50000) message.maxLength = limit;
  if (typeof settings.endpoint === 'string' && settings.endpoint.trim()) form.action = settings.endpoint;
  if (Array.isArray(settings.services) && settings.services.length && settings.services.every(label => typeof label === 'string' && label.trim())) {
    service.replaceChildren(...settings.services.map(label => new Option(label.trim(),label.trim())));
  }
  all('[data-choice]').forEach(link => link.addEventListener('click',() => {
    const choice = link.dataset.choice;
    const option = /^\d+$/.test(choice) ? service.options[Number(choice)] : [...service.options].find(item => item.value === choice);
    service.value = (option || service.options[0])?.value || '';
  }));
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    button.disabled = true;
    form.setAttribute('aria-busy','true');
    status.textContent = settings.sending || 'Sending…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),30000);
    try {
      const response = await fetch(form.action,{method:'POST',body:new FormData(form),signal:controller.signal,headers:{'Accept':'application/json'},cache:'no-store'});
      if(!response.ok || (await response.json()).ok !== true) throw Error();
      status.textContent = settings.success || 'Thank you! Your enquiry has been submitted.';
      form.reset();
    } catch {status.textContent = settings.error || 'Your enquiry could not be sent. Please try again later.';}
    finally {
      clearTimeout(timeout);
      button.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
}
all('form').forEach(initializeContactForm);
all('[data-demo]').forEach(button => button.onclick = () => {
  all('[data-demo]').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
  const card = one('.demo article');
  card.querySelectorAll('.demo-back img').forEach((img,i) => img.classList.toggle('active', all('[data-demo]')[i] === button));
  card.querySelector('small span').textContent = button.dataset.kicker;
  card.querySelector('h3').textContent = button.dataset.heading;
  card.querySelector('p').textContent = button.dataset.body;
  if(!reduced.matches) card.animate([{transform:'rotate(-1deg) translateY(5px)',opacity:.6},{transform:'none',opacity:1}],{duration:270});
});
async function prepareFilm(film) {
  const frames = [...film.querySelectorAll('.frame')];
  await Promise.all(frames.map(frame => frame.decode().catch(() => {})));
  return index => frames.forEach((frame, i) => {
    frame.classList.toggle('current',i === index);
    frame.setAttribute('aria-hidden',String(i !== index));
  });
}

if (hero) {
  const heroFilm = one('.portrait .film');
  const pause = one('.film-control');
  let paused = reduced.matches;
  let onScreen = true;
  let frame = 0;
  let interval;
  const frames = [...heroFilm.querySelectorAll('.frame')];
  const ready = new Map();
  function loadFrame(index) {
    if (!ready.has(index)) {
      const img = frames[index];
      if (img.dataset.frameSrc && !img.hasAttribute('src')) img.src = img.dataset.frameSrc;
      ready.set(index,img.decode().then(() => true,() => img.complete && img.naturalWidth > 0));
    }
    return ready.get(index);
  }
  let generation = 0;
  function schedule() {
    clearTimeout(interval);
    const token = ++generation;
    pause.setAttribute('aria-label',paused ? 'Play hero slideshow' : 'Pause hero slideshow');
    pause.setAttribute('aria-pressed',String(paused));
    if (paused || !onScreen || document.hidden) return;
    const next = (frame + 1) % frames.length;
    const nextReady = loadFrame(frame).then(() => token === generation && loadFrame(next));
    interval = setTimeout(async () => {
      const decoded = await nextReady;
      if (token !== generation) return;
      if (decoded) {
        frames[frame].classList.remove('current');
        frames[frame].setAttribute('aria-hidden','true');
        frames[next].classList.add('current');
        frames[next].setAttribute('aria-hidden','false');
        frame = next;
      } else {
        ready.delete(next);
      }
      schedule();
    },3000);
  }
  pause.onclick = () => {paused = !paused;schedule();};
  reduced.addEventListener('change',event => {paused = event.matches;schedule();});
  document.addEventListener('visibilitychange',schedule);
  new IntersectionObserver(([entry]) => {onScreen = entry.isIntersecting;schedule();}).observe(hero);
  schedule();
}
function whenNearby(node, initialize) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    initialize();
  }, {rootMargin: '640px'});
  observer.observe(node);
}
if (one('.nightphoto .film')) {
  whenNearby(one('.nightphoto'), () => {
  prepareFilm(one('.nightphoto .film')).then(show => {
    all('.filters a').forEach((link,i) => {
      function select() {
        show(i);
        all('.filters a').forEach(item => item.classList.toggle('selected',item === link));
      }
      link.addEventListener('pointerenter',select);
      link.addEventListener('focus',select);
    });
  });
  });
  whenNearby(one('.directory'), () => {
  const pictures = Array.from({length:8},(_,i) => 'img/g'+(i+9)+'.avif');
  const tiles = all('.directory .film');
  const plates = tiles.map((film,i) => {
    const first = film.querySelector('img');
    film.replaceChildren(first);
    const frames = pictures.map((src,k) => {
      if(k === i) return first;
      const img = new Image();
      img.className = 'frame';
      img.src = src;
      img.alt = '';
      film.append(img);
      return img;
    });
    return frames;
  });
  Promise.all(plates.flat().map(img => img.decode().catch(() => {}))).then(() => {
    all('.directorylist a').forEach((link,index) => {
      function preview() {
        const offsets = [1,3,0,5,2,6,4];
        plates.forEach((frames,i) => frames.forEach((img,k) => {
          const visible = k === (offsets[index]+i)%8;
          img.classList.toggle('current',visible);
          img.setAttribute('aria-hidden',String(!visible));
        }));
        all('.directorylist a').forEach(item => item.classList.toggle('chosen',item === link));
      }
      link.addEventListener('pointerenter',preview);
      link.addEventListener('focus',preview);
    });
  });
  });
}
function styleWords(node) {
  const directText = [...node.childNodes].filter(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
  for (const child of directText) {
    const words = child.textContent.split(/(\s+)/);
    const fragment = document.createDocumentFragment();
    for (const word of words) {
      if (!word.trim()) {fragment.append(word);continue;}
      const span = document.createElement('span');
      span.className = 'inkword';
      span.textContent = word;
      fragment.append(span);
    }
    child.replaceWith(fragment);
  }
}
// Finish text decoration before measuring reveals, without changing the DOM on scroll.
all('main h2,main h3,main p,footer p,main summary').forEach(styleWords);
all('main h2:not(.sr),main .night > h3,.policyhero h1').forEach(heading => {
  // Keep authored line breaks and emphasis while preparing each word before scrolling.
  [heading,...heading.querySelectorAll('*:not(.inkword)')].forEach(styleWords);
  const words = [...heading.querySelectorAll('.inkword')];
  heading.classList.add('title-motion');
  heading.style.setProperty('--title-step',Math.min(65,260 / Math.max(1,words.length - 1)) + 'ms');
  words.forEach((word,index) => {
    word.classList.add('title-word');
    word.style.setProperty('--word-index',index);
  });
});
const motionObserver = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('motion-dormant',!entry.isIntersecting);
}, {rootMargin:'160px'});
all('main > section,footer').forEach(node => motionObserver.observe(node));
const policyArticles = all('.policybody article[id]');
if (policyArticles.length) {
  const links = all('.policybody nav a');
  function updatePolicyNav() {
    const article = [...policyArticles].reverse().find(item => item.getBoundingClientRect().top < 170) || policyArticles[0];
    links.forEach(link => {
      const active = link.hash === '#' + article.id;
      link.classList.toggle('active',active);
      if(active) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  const observer = new IntersectionObserver(updatePolicyNav,{rootMargin:'-12% 0px -55% 0px'});
  policyArticles.forEach(article => observer.observe(article));
  updatePolicyNav();
}

const rails = one('.scroll-ornaments');
const outcome = one('.benefit-scene');
let smoothY = scrollY;
let scrollFrame = 0;
let railDistance = 0;
let scrollRange = 1;
let outcomeCentre = 0;
let viewportHeight = 0;
let waveWidth = 0;
let lastScrollTime = 0;

function drawScrollMotion(time) {
  scrollFrame = 0;
  const target = scrollY;
  const elapsed = lastScrollTime ? Math.min(time - lastScrollTime,48) : 1000 / 60;
  smoothY = reduced.matches ? target : smoothY + (target - smoothY) * (1 - Math.exp(-elapsed / 80));
  lastScrollTime = time;
  const depth = Math.min(1, Math.max(0, smoothY / scrollRange));
  const phase = smoothY / 205;
  if(rails) {
    rails.style.setProperty('--wave-x', (reduced.matches ? 0 : (1 - Math.cos(phase)) * waveWidth) + 'px');
    rails.style.setProperty('--wave-turn', (reduced.matches ? 0 : Math.sin(phase)*13) + 'deg');
    rails.style.setProperty('--rail-drop', (reduced.matches ? 0 : depth * railDistance) + 'px');
  }
  if(hero) hero.style.setProperty('--shift',(reduced.matches ? 0 : Math.min(Math.max(0,smoothY)*.09,24))+'px');
  if(outcome){
    const offset = (smoothY + viewportHeight/2 - outcomeCentre)*.12;
    outcome.style.setProperty('--scene-offset',(reduced.matches ? 0 : Math.max(-29,Math.min(29,offset)))+'px');
  }
  if(Math.abs(target-smoothY)>.15) scrollFrame=requestAnimationFrame(drawScrollMotion);
  else lastScrollTime = 0;
}
function measureScrollMotion() {
  viewportHeight = document.documentElement.clientHeight;
  waveWidth = Math.min(innerWidth*.013,17);
  scrollRange = Math.max(1,document.documentElement.scrollHeight - viewportHeight);
  railDistance = Math.max(0,viewportHeight - 160);
  if(outcome) {
    const bounds = outcome.parentElement.getBoundingClientRect();
    outcomeCentre = scrollY + bounds.top + bounds.height / 2;
  }
  if(!scrollFrame) scrollFrame=requestAnimationFrame(drawScrollMotion);
}
window.addEventListener('scroll',() => {
  if(!scrollFrame) scrollFrame = requestAnimationFrame(drawScrollMotion);
},{passive:true});
new ResizeObserver(measureScrollMotion).observe(document.body);
window.addEventListener('resize',measureScrollMotion);
reduced.addEventListener('change',measureScrollMotion);
measureScrollMotion();

const reviews = one('.review-pair');
if(reviews) {
  const cards = [...reviews.children];
  const small = matchMedia('(max-width:640px)');
  let first = 0;
  let timer;
  let visible = false;
  let hovering = false;
  function paintReviews() {
    const count = small.matches ? 1 : 2;
    cards.forEach((card,index) => {
      const position = (index - first + cards.length) % cards.length;
      const display = reduced.matches || position < count;
      card.classList.toggle('onstage',display);
      card.setAttribute('aria-hidden',String(!display));
      card.style.setProperty('--review-slot',String(position % count + 1));
    });
  }
  function scheduleReviews() {
    clearInterval(timer);
    if(!visible || hovering || reviews.contains(document.activeElement) || document.hidden || reduced.matches) return;
    timer = setInterval(() => {
      first = (first + (small.matches ? 1 : 2)) % cards.length;
      paintReviews();
    },3500);
  }
  reviews.classList.add('rotating');
  function resetReviews() {first = 0;paintReviews();scheduleReviews();}
  reviews.addEventListener('pointerenter',event => {hovering = event.pointerType === 'mouse';scheduleReviews();});
  reviews.addEventListener('pointerleave',() => {hovering = false;scheduleReviews();});
  reviews.addEventListener('focusin',scheduleReviews);
  reviews.addEventListener('focusout',() => requestAnimationFrame(scheduleReviews));
  document.addEventListener('visibilitychange',scheduleReviews);
  reduced.addEventListener('change',resetReviews);
  small.addEventListener('change',resetReviews);
  new IntersectionObserver(entries => {visible = entries[0].isIntersecting;scheduleReviews();}).observe(reviews);
  resetReviews();
}
const gallery = one('.red-stage');
if(gallery){
  const cards = [...gallery.children];
  let current = 1;
  function selectCard(step){
    current = (current + step + cards.length) % cards.length;
    cards.forEach((card,index)=>{
      const slot = (index-current+cards.length+2)%cards.length-2;
      card.style.setProperty('--slot',slot);
      card.classList.toggle('center',slot===0);
      card.tabIndex = slot===0 ? 0 : -1;
    });
  }
  let visible = false;
  let timer;
  function scheduleGallery(){
    clearInterval(timer);
    if(visible && !document.hidden && !reduced.matches && !gallery.contains(document.activeElement)){
      timer = setInterval(()=>selectCard(1),3000);
    }
  }
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting;
    scheduleGallery();
  }).observe(gallery);
  gallery.addEventListener('focusin',scheduleGallery);
  gallery.addEventListener('focusout',()=>requestAnimationFrame(scheduleGallery));
  document.addEventListener('visibilitychange',scheduleGallery);
  reduced.addEventListener('change',scheduleGallery);
  gallery.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    selectCard(event.key==='ArrowRight' ? 1 : -1);
    cards[current].focus({preventScroll:true});
  });
  let startX=0;
  gallery.addEventListener('touchstart',event=>{startX=event.touches[0].clientX;},{passive:true});
  gallery.addEventListener('touchend',event=>{
    const delta=event.changedTouches[0].clientX-startX;
    if(Math.abs(delta)>36) selectCard(delta<0 ? 1 : -1);
  },{passive:true});
  selectCard(0);
}

function initializeContentReveals() {
  if (reduced.matches) {
    all('.title-intro').forEach(node => node.classList.remove('title-intro'));
    all('.giant').forEach(node => node.classList.add('headline-settled'));
    return;
  }
  if (!('IntersectionObserver' in window) || typeof document.documentElement.animate !== 'function' || typeof document.documentElement.getAnimations !== 'function') return;
  const selectors = [
    'main > section:not(.hero) > h2',
    'main > section > .sectionlead',
    'main > section > .spread',
    '#about > aside', '#about > .release', '#about > h3', '#about > .filters', '#about > .nightphoto',
    '.directory > .directorylist', '.directory > .plate', '.collage > .plate',
    '.staff > div:first-child',
    '#preview > div:not(.demo-atoms)',
    '.channel-story > .growth-title', '.channel-story > a',
    '.compare > .proof-intro',
    '.impact > article > div', '.impact-tiles > a',
    '.team-lineup .role-card', '.team-lineup .lineup > aside',
    '.rates .plans > article', '.services.explore-edition > div > a',
    '.intent-story > div', '.intent-story > figure',
    '.collaboration > .brief-intro', '.collaboration > form',
    '.policybody article[id]', 'footer .foot-sign'
  ];
  const targets = all(selectors.join(','));
  const targetSet = new Set(targets);
  for (const heading of all('.title-motion:not(.title-intro)')) {
    let owner = heading;
    while (owner && !targetSet.has(owner)) owner = owner.parentElement;
    if (!owner) {targets.push(heading);targetSet.add(heading);}
  }
  const pending = new Set();
  const running = new Map();
  const playedHeadings = new WeakSet();
  const canTranslate = Boolean(window.CSS && CSS.supports('translate','0 1px'));
  function trackAnimation(node,animation,onDone) {
    running.set(node,animation);
    let done = false;
    animation.onfinish = animation.oncancel = () => {
      if (done) return;
      done = true;
      if (running.get(node) === animation) running.delete(node);
      onDone?.();
    };
  }
  function revealHeadings(node,delay) {
    const headings = node.matches('.title-motion') ? [node] : [...node.querySelectorAll('.title-motion:not(.title-intro)')];
    let revealed = false;
    for (const heading of headings) {
      if (playedHeadings.has(heading)) continue;
      playedHeadings.add(heading);
      heading.style.setProperty('--title-delay',delay + 'ms');
      heading.classList.add('title-revealing');
      const animations = heading.getAnimations({subtree:true}).filter(animation => animation.animationName === 'title-unfold');
      let remaining = animations.length;
      if (!remaining) {heading.classList.remove('title-revealing');continue;}
      revealed = true;
      animations.forEach(animation => trackAnimation(animation.effect.target,animation,() => {
        if (--remaining === 0) heading.classList.remove('title-revealing');
      }));
    }
    return revealed;
  }
  function showImmediately(node) {
    pending.delete(node);
    observer.unobserve(node);
    node.classList.remove('content-reveal-pending');
    running.get(node)?.finish();
  }
  function finishRunning() {
    for (const animation of running.values()) animation.finish();
    running.clear();
  }
  function showAll() {
    observer.disconnect();
    pending.forEach(node => node.classList.remove('content-reveal-pending'));
    pending.clear();
    finishRunning();
  }
  const observer = new IntersectionObserver(entries => {
    const groups = new Map();
    for (const entry of entries) {
      const node = entry.target;
      if (!pending.has(node)) continue;
      if (!entry.isIntersecting) {
        if (entry.boundingClientRect.bottom <= 0) showImmediately(node);
        continue;
      }
      pending.delete(node);
      observer.unobserve(node);
      if (reduced.matches || document.hidden || node.closest('[inert]') || node.contains(document.activeElement)) {
        showImmediately(node);
        continue;
      }
      const group = node.closest('main > section,footer') || node.parentElement;
      const order = groups.get(group) || 0;
      groups.set(group,order + 1);
      const heading = node.matches('h2,h3');
      const delay = Math.min(order * 45,90);
      const frames = [{opacity:0},{opacity:1}];
      if (canTranslate && getComputedStyle(node).translate === 'none') {
        frames[0].translate = heading ? '0 12px' : '0 8px';
        frames[1].translate = '0 0';
      }
      try {
        const titleRevealed = revealHeadings(node,delay);
        if (!heading || !titleRevealed) {
          trackAnimation(node,node.animate(frames,{
            duration:heading ? 760 : 680,
            delay,
            easing:'cubic-bezier(.22,.61,.36,1)',
            fill:'backwards'
          }));
        }
      } catch {} finally {
        // The animation now owns opacity, including its delay; no visible-to-hidden flash.
        node.classList.remove('content-reveal-pending');
      }
    }
  },{threshold:0,rootMargin:'0px 0px 64px 0px'});
  function finishInteraction(event) {
    for (const node of pending) {
      if (node.contains(event.target) || event.target.contains(node)) showImmediately(node);
    }
    for (const [node,animation] of running) {
      if (node.contains(event.target) || event.target.contains(node)) animation.finish();
    }
  }
  function showHashTarget() {
    if (!location.hash) return;
    let target;
    try {target = document.getElementById(decodeURIComponent(location.hash.slice(1)));} catch {}
    if (target) finishInteraction({target});
  }
  document.addEventListener('focusin',finishInteraction);
  document.addEventListener('pointerdown',finishInteraction,true);
  document.addEventListener('beforematch',finishInteraction);
  document.addEventListener('visibilitychange',() => {if (document.hidden) showAll();});
  window.addEventListener('pageshow',event => {if (event.persisted) showAll();});
  window.addEventListener('hashchange',showHashTarget);
  reduced.addEventListener('change',() => {if (reduced.matches) showAll();});

  // Content already on screen (including restored scroll positions) stays visible.
  // Only prepare blocks below the viewport, before their first intersection.
  const belowViewport = targets.filter(node => node.getBoundingClientRect().top >= innerHeight);
  belowViewport.forEach(node => {
    pending.add(node);
    node.classList.add('content-reveal-pending');
    observer.observe(node);
  });
  for (const heading of all('.title-intro')) {
    const animations = heading.getAnimations({subtree:true}).filter(animation => animation.animationName === 'title-unfold');
    let remaining = animations.length;
    if (!remaining) heading.classList.remove('title-intro');
    animations.forEach(animation => trackAnimation(animation.effect.target,animation,() => {
      if (--remaining === 0) heading.classList.remove('title-intro');
    }));
  }
  for (const node of all('.giant')) {
    const animations = node.getAnimations().filter(animation => animation.animationName === 'headline-sweep');
    if (!animations.length) node.classList.add('headline-settled');
    animations.forEach(animation => trackAnimation(node,animation,() => node.classList.add('headline-settled')));
  }
  showHashTarget();
}
initializeContentReveals();

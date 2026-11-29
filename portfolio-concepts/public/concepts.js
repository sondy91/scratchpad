const sections = {
  hud: document.querySelector('#hud'),
  glass: document.querySelector('#glass'),
  terminal: document.querySelector('#terminal'),
};
const links = [...document.querySelectorAll('.concept-tabs a')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function setConcept() {
  const requested = location.hash.slice(1);
  const current = Object.hasOwn(sections, requested) ? requested : 'hud';

  for (const [name, section] of Object.entries(sections)) section.hidden = name !== current;
  for (const link of links) {
    if (link.hash === '#' + current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (current === 'glass') showParticles();
  else stopParticles();
}

const profile = [
  { title: 'Selected work', lines: ['Selected', 'work'], summary: 'AI applications, cloud platforms, and tools for developers.' },
  { title: 'About Austin', lines: ['About', 'Austin'], summary: 'Austin Sonderman is an AI software engineer.' },
  { title: 'Notes', lines: ['Working', 'notes'], summary: 'A place for experiments and lessons from building software.' },
  { title: 'Contact', lines: ['Get in', 'touch'], summary: 'A home for contact and professional links.' },
];

function select(buttons, chosen) {
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === chosen));
}

const hudStage = document.querySelector('.hud-stage');
const portrait = document.querySelector('[data-portrait]');
const hudButtons = [...document.querySelectorAll('[data-hud]')];
const hudCaption = document.querySelector('.hud-caption');

function aimPortrait(x, y) {
  const horizontal = reducedMotion.matches ? 0 : x;
  const vertical = reducedMotion.matches ? 0 : y;
  portrait.style.setProperty('--yaw', horizontal * 15 + 'deg');
  portrait.style.setProperty('--pitch', vertical * -6 + 'deg');
  portrait.style.setProperty('--shift', horizontal * -12 + 'px');
}

for (const [index, button] of hudButtons.entries()) {
  const faceControl = () => aimPortrait(index % 2 ? 0.72 : -0.72, index < 2 ? -0.38 : 0.38);
  button.addEventListener('focus', faceControl);
  button.addEventListener('blur', () => aimPortrait(0, 0));
  button.addEventListener('click', () => {
    select(hudButtons, button);
    hudCaption.querySelector('span').textContent = profile[index].title;
    hudCaption.querySelector('p').textContent = profile[index].summary;
    faceControl();
  });
}

hudStage.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return;
  const bounds = hudStage.getBoundingClientRect();
  aimPortrait((event.clientX - bounds.left) / bounds.width * 2 - 1, (event.clientY - bounds.top) / bounds.height * 2 - 1);
});
hudStage.addEventListener('pointerleave', () => aimPortrait(0, 0));

const canvas = document.querySelector('#particles');
const context = canvas.getContext('2d');
const glass = document.querySelector('.glass-stage');
const glassButtons = [...document.querySelectorAll('[data-form]')];
const glassStory = document.querySelector('.glass-story');
const tau = Math.PI * 2;
let seed = 671;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}

const points = Array.from({ length: 1850 }, (_, index) => {
  const u = index / 1850;
  const a = u * tau * 10;
  const b = random() * tau;
  const dust = random();
  const jitter = (random() - .5) * .15;
  const ring = .88 + Math.cos(b) * (.25 + dust * .22);
  const flow = u * 2.6 - 1.3;
  const turn = u * tau * 2.7;
  const shell = 1 + jitter + Math.sin(a * 1.3) * .12;
  const latitude = Math.acos(1 - 2 * u);
  const longitude = index * 2.399963;
  return {
    size: random(),
    color: random(),
    forms: [
      [Math.cos(a) * ring, Math.sin(a) * ring * .72 + Math.sin(b) * .21, Math.sin(b) * .65 + Math.sin(a * 2) * .23],
      [flow, Math.sin(flow * 3.1 + b * .8) * .32 + Math.cos(b) * .31, Math.sin(b) * .69 + Math.cos(flow * 2.7) * .23],
      [Math.cos(longitude) * Math.sin(latitude) * shell, Math.cos(latitude) * shell, Math.sin(longitude) * Math.sin(latitude) * shell],
      [Math.cos(turn) * (.67 + jitter + dust * .35), flow * .78 + Math.cos(b) * .18, Math.sin(turn) * (.56 + dust * .32) + Math.sin(b) * .28],
    ],
  };
});

let nextForm = 0;
let from = points.map((point) => point.forms[0]);
let transitionStart = 0;
let animationFrame = 0;
let pointer = 0;

function progressAt(time) {
  if (reducedMotion.matches) return 1;
  const elapsed = Math.min(1, Math.max(0, time - transitionStart) / 850);
  return elapsed * elapsed * (3 - 2 * elapsed);
}

function mixPosition(origin, target, progress) {
  return origin.map((value, axis) => value + (target[axis] - value) * progress);
}

for (const [index, button] of glassButtons.entries()) {
  button.addEventListener('click', () => {
    if (nextForm === index) return;
    const now = performance.now();
    const progress = progressAt(now);
    from = points.map((point, i) => mixPosition(from[i], point.forms[nextForm], progress));
    transitionStart = now;
    nextForm = index;
    select(glassButtons, button);
    glassStory.querySelector('h2').replaceChildren(profile[index].lines[0], document.createElement('br'), profile[index].lines[1]);
    glassStory.querySelector('p').textContent = profile[index].summary;
    if (reducedMotion.matches) drawParticles(now);
  });
}
glass.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const box = glass.getBoundingClientRect();
  pointer = (event.clientX - box.left) / box.width - .5;
});
glass.addEventListener('pointerleave', () => { pointer = 0; });

function drawParticles(time) {
  if (!context || sections.glass.hidden) return;
  const { clientWidth: width, clientHeight: height } = canvas;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);

  const compact = width <= 650;
  const scale = compact ? width * .29 : Math.min(width * .28, height * .43);
  const centerX = width * (compact ? .56 : .69);
  const centerY = height * (compact ? .62 : .49);
  const turn = reducedMotion.matches ? -.32 : -.24 + Math.sin(time * .00042) * .23 + pointer * .3;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const progress = progressAt(time);

  for (const [index, point] of points.entries()) {
    const target = point.forms[nextForm];
    const old = from[index];
    const x = old[0] + (target[0] - old[0]) * progress;
    const y = old[1] + (target[1] - old[1]) * progress;
    const z = old[2] + (target[2] - old[2]) * progress;
    const depth = x * sine + z * cosine;
    const perspective = 1 / (1 + depth * .28);
    const px = (x * cosine - z * sine + y * .15) * perspective;
    const py = (y + x * .15 - z * .13) * perspective;
    const outOfFocus = Math.max(0, -depth - .28);
    const radius = (.48 + point.size ** 3 * 2.2 + outOfFocus * 4) * perspective;
    const opacity = (.24 + point.color * .55) * (1 - Math.min(.75, Math.abs(depth - .12) * .56));

    context.fillStyle = point.color > .93 ? 'rgba(255,255,255,.88)' : 'hsla(' + (244 + point.color * 40) + ', 67%, ' + (43 + point.color * 21) + '%, ' + opacity + ')';
    context.beginPath();
    context.arc(centerX + px * scale, centerY + py * scale, radius, 0, tau);
    context.fill();
  }
}

function tick(time) {
  drawParticles(time);
  animationFrame = requestAnimationFrame(tick);
}
function showParticles() {
  if (reducedMotion.matches) drawParticles(performance.now());
  else if (!animationFrame && context) animationFrame = requestAnimationFrame(tick);
}
function stopParticles() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
}

reducedMotion.addEventListener('change', () => {
  aimPortrait(0, 0);
  stopParticles();
  if (!sections.glass.hidden) showParticles();
});
window.addEventListener('resize', () => {
  if (!sections.glass.hidden && reducedMotion.matches) drawParticles(performance.now());
});

const input = document.querySelector('#crt-input');
const messages = document.querySelector('.crt-messages');
const chatForm = document.querySelector('.crt-form');

function answerFor(question) {
  if (/contact|reach|email|connect/i.test(question)) return 'Contact details will appear here once Austin chooses which links to share.';
  if (/skill|stack|work with|languages|technolog/i.test(question)) return 'My focus areas are AI applications, cloud platforms, and developer tools.';
  if (/project|work|build|software factory|portfolio/i.test(question)) return 'I’m exploring this portfolio and working on a software factory project. A full profile could link you to case studies and demos.';
  if (/about|who|background/i.test(question)) return 'I’m Austin Sonderman, an AI software engineer.';
  return 'This demo can answer a few questions about my work, focus areas, or how to connect. Try asking what I’m building.';
}

function appendMessage(speaker, content) {
  const message = document.createElement('p');
  const author = document.createElement('strong');
  author.textContent = speaker;
  message.append(author, content);
  messages.append(message);
}

function ask(query) {
  const question = query.trim();
  if (!question) return;
  appendMessage('You', question);
  appendMessage('Austin / profile', answerFor(question));
  messages.scrollTop = messages.scrollHeight;
  input.value = '';
}

for (const button of document.querySelectorAll('[data-query]')) {
  button.addEventListener('click', () => ask(button.dataset.query));
}
chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  ask(input.value);
});

for (const link of links) {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    setConcept();
  });
}
document.querySelector('.wordmark').addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== '#hud') history.pushState(null, '', '#hud');
  setConcept();
});
window.addEventListener('hashchange', setConcept);
setConcept();

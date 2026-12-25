(() => {
'use strict';
const G = window.GIFT, $ = id => document.getElementById(id), root = document.documentElement;
const cv = $('c'), song = $('song'), Q = new URLSearchParams(location.search);
$('goWord').textContent = 'Lädt'; $('arrive').textContent = G.ankunft; $('greet').textContent = G.gruss;
document.title = G.knopf;

// Karten
G.namen.forEach((name, i) => {
  const s = document.createElement('div'); s.className = 'slot';
  const c = i ? 'b' : 'a';
  s.innerHTML = `<div class="flip" role="button" tabindex="0" aria-label="Karte umdrehen"><article class="ticket front ${c}"><div class="main"><div class="band">FONTAINES<br>D.C.</div><div><div class="date">Freitag, 18. Juni 2027</div><div class="info">Rock in Roma<br>Ippodromo delle Capannelle</div></div></div><div class="stub"><b></b><span>Einlass 17:00<br>Beginn 21:45</span></div></article>
  <article class="ticket back ${c}"><div class="stub"><b></b><span>18. Juni<br>2027</span></div><div class="main"><div class="title">Roman Holiday</div><div class="row"><img src="img/code${i}.svg" alt=""><div class="info">Via Appia<br>Nuova 1245<br>Roma</div></div></div></article></div>`;
  s.querySelectorAll('b').forEach(b => { b.textContent = name; }); $('tickets').append(s);
});
const cards = [...document.querySelectorAll('.flip')];
// Drehung: automatisch nach ein paar Sekunden, danach per Antippen
const TURN = 5, turn = cards.map(() => ({ from: 0, to: 0, at: 0, auto: false }));
const angle = f => { const x = Math.min(1, Math.max(0, (clock - f.at) / 1.5)); return f.from + (f.to - f.from) * (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); };
const flip = i => { const f = turn[i]; f.from = angle(f); f.to = f.to ? 0 : 180; f.at = clock; f.auto = true; };
cards.forEach((c, i) => { c.onclick = () => flip(i); c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(i); } }; });

// Ton: eigener Song, sonst Platzhalter. Reines <audio>, damit es auch bei iPhone im Lautlos-Modus spielt.
// Der Song wird vorab ganz geladen, damit er beim Antippen sofort startet (Safari laedt Audio sonst erst dann).
song.src = 'audio/platzhalter.m4a'; let own = false;
const loadSong = () => fetch(G.song).then(async r => {
  if (!r.ok || /html/.test(r.headers.get('content-type') || '')) return;
  song.src = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })); own = true;
}).catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.hidden) song.pause(); else if (state !== 'wait') song.play().catch(() => {}); });

// Zeitplan in Sekunden
// Im Song: Stille von 7.2 bis 8.2, Einsatz bei 8.25. Vorher bleibt alles neutral, dann kommen Farben und Karten.
const FLY = 7.1, ARR = 7.0, SHOW = 8.22;
let state = 'wait', T = 0, last = 0, clock = 0;

const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
let U = {}, ready = 0, scale = Math.min(devicePixelRatio || 1, 2), slow = 0, fast = 0;
const fail = () => { root.classList.add('nogl'); loaded = true; armed(); };
let loaded = false, noGL = false, P1, P2, B = {}, fbo, tex, tw = 0, th = 0, blur = 0;
const armed = () => { root.classList.add('ready'); $('go').disabled = false; $('goWord').textContent = G.knopf || 'Go'; };

function program() {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const build = (frag, map) => { const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; map[n] = gl.getUniformLocation(p, n); }
  return p; };
  P2 = build(window.BLUR, B); P1 = build(window.FRAG, U); gl.bindVertexArray(gl.createVertexArray());
  gl.useProgram(P2); gl.uniform1i(B.uTex, 4); gl.useProgram(P1); fbo = gl.createFramebuffer(); tex = gl.createTexture();
}
async function bitmap(src) {
  for (let i = 0; ; i++) try {
    const r = await fetch(src); if (!r.ok) throw Error(src);
    return await createImageBitmap(await r.blob());
  } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 600 * (i + 1))); }
}
function params(t, rep) {
  gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(t, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(t, x.TEXTURE_MAX_ANISOTROPY_EXT, 4);
}
async function load() {
  let done = 0; const total = 18, tick = () => { $('bar').firstChild.style.transform = `scaleX(${++done / total})`; };
  const names = ['globe', 'clouds', 'night'];
  names.forEach((n, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); gl.uniform1i(U[['uGlobe', 'uClouds', 'uNightTex'][i]], i + 1); });
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.uniform1i(U.uL, 0);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, 1024, 2048, 14); params(gl.TEXTURE_2D_ARRAY, false);
  const music = loadSong().then(tick);
  await Promise.all(names.map(async (n, i) => {
    const b = await bitmap(`img/${n}.webp`); gl.activeTexture(gl.TEXTURE1 + i);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D); params(gl.TEXTURE_2D, true); b.close(); tick();
  }));
  const q = [...Array(14).keys()].reverse();
  await Promise.all([0, 1, 2].map(async () => {
    while (q.length) { const k = q.shift(), b = await bitmap(`img/l${String(k).padStart(2, '0')}.webp`);
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, 1024, 2048, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); tick(); }
  }));
  await music; gl.activeTexture(gl.TEXTURE0); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); ready = 1;
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t, norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const TAN = Math.tan(25 * Math.PI / 180), drag = { x: 0, y: 0, tx: 0, ty: 0 };

function camera() {
  const asp = innerWidth / innerHeight, fit = Math.min(1, asp / .5);
  const far = Math.max(2.2, 4.6 / fit), end = 1150 / 6378137;
  let e = clamp(T / FLY); e = e * e * e * (e * (e * 6 - 15) + 10); e = mix(e, ss(0, 1, T / FLY), .45);
  const drift = Math.max(0, T - FLY);
  const alt = Math.exp(mix(Math.log(far), Math.log(end), e)) * (1 - .12 * (1 - Math.exp(-drift * .25)));
  const a = 1.0 * Math.pow(alt / far, 1.35) * (1 - ss(FLY * .3, FLY * .6, T)), spin = state === 'wait' ? Math.sin(clock * .08) * .1 : 0;
  const az = 3.75, psi = -.66 * ss(FLY * .5, FLY * 1.02, T) - drift * .012, tilt = .84 * ss(FLY * .74, FLY * 1.12, T);
  const uh = [Math.sin(psi), Math.cos(psi), 0], an = a + spin;
  let cam, f;
  if (an > 1e-5) {
    const s = Math.sin(an), r = 1 + alt; cam = [r * s * Math.sin(az), r * s * Math.cos(az), r * Math.cos(an) - 1]; f = norm([-cam[0], -cam[1], -cam[2] - 1]);
  } else {
    const s = Math.sin(tilt), c = Math.cos(tilt); cam = [-uh[0] * s * alt, -uh[1] * s * alt, c * alt]; f = [uh[0] * s, uh[1] * s, -c];
  }
  const r = norm(cross(f, uh)), u = cross(r, f);
  return { cam, f, r, u, alt: an > 1e-5 ? alt : cam[2] };
}

function size() { const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
function target() {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  if (tw === cv.width && th === cv.height) return;
  tw = cv.width; th = cv.height; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
}
// Staerke folgt dem echten Zoomtempo
function speed() { if (state === 'wait') return 0; const t = T, a = camera().alt; T = t + .02; const b = camera().alt; T = t; return Math.max(0, Math.log(a / b) / .02); }
function draw() {
  size(); gl.viewport(0, 0, cv.width, cv.height);
  blur = Math.min(.13, speed() * .1) * (1 - ss(FLY * .82, FLY, T)); const post = blur > .004;
  gl.useProgram(P1); if (post) target();
  const k = camera()
  gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform3fv(U.uCam, k.cam); gl.uniform3fv(U.uF, k.f); gl.uniform3fv(U.uR, k.r); gl.uniform3fv(U.uU, k.u);
  gl.uniform1f(U.uTan, TAN); gl.uniform1f(U.uTime, clock % 3600); gl.uniform1f(U.uAlt, k.alt); gl.uniform1f(U.uReady, ready);
  gl.uniform1f(U.uNight, ss(SHOW, SHOW + .45, T)); 
  gl.uniform1f(U.uFog, clamp((T - SHOW) / .9)); gl.uniform1f(U.uFlash, T < SHOW ? 0 : .3 * ss(0, .08, T - SHOW) * Math.exp(-(T - SHOW) / .4)); gl.uniform1f(U.uDim, T < SHOW ? .6 * ss(FLY, SHOW - .1, T) : 0); gl.uniform2f(U.uDrag, drag.x, drag.y);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (post) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(P2); gl.uniform2f(B.uRes, cv.width, cv.height); gl.uniform1f(B.uAmt, blur); gl.drawArrays(gl.TRIANGLES, 0, 3); }
}
function tiltCards() {
  drag.x += (drag.tx - drag.x) * .08; drag.y += (drag.ty - drag.y) * .08;
  cards.forEach((c, i) => {
    if (!turn[i].auto && T > SHOW + TURN + i * .3) flip(i);
    const a = angle(turn[i]), lift = Math.sin(a * Math.PI / 180);
    const s = i ? 1 : -1, x = drag.x * 26 + Math.sin(clock * .7 + i * 1.8) * 5, y = -drag.y * 20 + Math.cos(clock * .55 + i) * 4;
    c.style.transform = `translateZ(${lift * 50}px) rotateZ(${s * 1.6}deg) rotateX(${y}deg) rotateY(${x + a}deg)`;
    c.style.setProperty('--mx', 50 + x * 3 + '%'); c.style.setProperty('--my', 50 - y * 4 + '%');
  });
}
function flags() {
  root.classList.toggle('arrive', T > ARR && T < SHOW); 
  if (T > SHOW && state !== 'end') { state = 'end'; root.classList.add('show'); $('end').inert = false; }
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); clock += dt;
  if (state !== 'wait') {
    // Bild an die Songzeit koppeln, kleine Abweichungen weich ausgleichen
    let rate = 1;
    if (own && !song.paused && state === 'fly') { const off = song.currentTime - G.songStart - T; if (off > .6) T += off; else rate += clamp(off * 3, -.6, .6); }
    T += dt * rate; flags();
  }
  if (state === 'end') tiltCards();
  // Aufloesung an die Bildrate anpassen
  if (raw < .2 && loaded) { if (raw > .024) slow++; else slow = Math.max(0, slow - .5); if (slow > 14 && scale > 1.2) { scale = Math.max(1.2, scale * .84); slow = 0; } }
  if (!noGL) draw();
}
addEventListener('pointermove', e => { if (state === 'end') { drag.tx = e.clientX / innerWidth * 2 - 1; drag.ty = e.clientY / innerHeight * 2 - 1; } });
const rest = () => { drag.tx = drag.ty = 0; }; addEventListener('pointerup', rest); addEventListener('pointercancel', rest);

function go() {
  if (!loaded || state !== 'wait') return;
  state = 'fly'; T = noGL && !own ? SHOW - .5 : 0; root.classList.add('play'); $('go').blur();
  try { song.currentTime = own ? G.songStart : 0; } catch (e) {}
  song.play().catch(() => {});
}
$('go').onclick = go;
$('again').onclick = () => { turn.forEach(f => Object.assign(f, { from: 0, to: 0, at: 0, auto: false })); root.classList.remove('show', 'play', 'arrive'); $('end').inert = true; state = 'wait'; T = 0; go(); };

(async () => {
  try {
    if (!gl) throw Error('kein WebGL2'); program(); cv.addEventListener('webglcontextlost', () => { noGL = true; fail(); });
    if (Q.has('t')) { // Testansicht: ?t=12 friert eine Sekunde ein
      await load(); loaded = true; clock = T = +Q.get('t'); state = 'fly'; root.classList.add('play'); flags(); tiltCards(); draw(); window.__ok = 1; return; }
    requestAnimationFrame(frame); await load(); loaded = true; armed();
  } catch (e) { console.error(e); noGL = true; fail(); requestAnimationFrame(frame); }
})();
})();

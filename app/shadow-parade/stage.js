import { newGame, heightAt, tick } from '../../lib/shadow-parade-game';

// Keep the cabinet's controls and responsive styles isolated from the global arcade theme.
export function mount(host) {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const controller = new AbortController();
  const { signal } = controller;
  function listen(type, listener) {
    window.addEventListener(type, listener, { signal });
  }
  root.innerHTML = `<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:host{color-scheme:dark;--gold:#efb965;--cream:#ffe4b8;--stitch:#724137}
:host{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;color:var(--cream);background:radial-gradient(ellipse at 50% 25%,#53222b 0%,#2e131f 50%,#100b16 94%);font-family:Georgia,'Times New Roman',serif;user-select:none;-webkit-user-select:none;overscroll-behavior:none}
main{width:min(96vw,1320px,calc((100dvh - 168px)*1.599));margin:8px auto}
header,nav,footer,.pair,.cluster,h1,#hint{display:flex;align-items:center}
header{height:54px;margin-bottom:8px;gap:18px}
h1{font:normal clamp(24px,3.4vw,39px)/1 Georgia,serif;letter-spacing:-.045em;margin:0;gap:12px;white-space:nowrap}
h1 svg{width:1.24em;height:1.18em}
small,.label{font:bold 11px/1.3 system-ui,sans-serif;color:var(--gold);letter-spacing:.21em;text-transform:uppercase}
header small{padding:4px 0 0 18px;border-left:1px solid var(--stitch)}
nav{gap:8px;margin-left:auto}
button{font:600 14px system-ui,sans-serif;display:grid;place-items:center;touch-action:none;cursor:pointer;color:var(--cream);background:linear-gradient(#4a2630,#2b1621);border:1px solid #855045;box-shadow:inset 0 1px 0 #ffc1761f,0 3px 0 #100712;border-radius:9px;min-width:40px;height:37px;padding:0 9px}
button svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-linejoin:round;stroke-linecap:round;stroke-width:1.8}
button:hover,button:focus-visible{border-color:var(--gold);color:#fff1c3}
button:focus-visible{outline:2px solid #ffeaae;outline-offset:3px}
button:active,button.on{transform:translateY(2px);background:#833a30;box-shadow:0 1px #140611;color:#fff4c3}
[hidden],#sound[aria-pressed=true] .muted,#sound[aria-pressed=false] .waves,#pause[aria-pressed=true] .bars,#pause[aria-pressed=false] .play{display:none!important}
section{position:relative;box-shadow:0 4px 36px #08000b99,0 0 0 1px #af6b38,0 0 0 4px #190a13,0 0 0 5px #b4723c42;border-radius:6px;overflow:hidden}
canvas{display:block;width:100%;touch-action:manipulation}
#hint{justify-content:center;gap:12px;margin:14px auto 11px;min-height:22px;text-align:center;font:italic clamp(15px,1.5vw,19px)/1.2 Georgia,serif;color:#ffd59e}
#hint:before,#hint:after{content:"";height:1px;width:min(7vw,80px);background:linear-gradient(90deg,transparent,#d4864c)}
#hint:after{transform:rotate(180deg)}
footer{justify-content:center;gap:clamp(16px,4vw,64px);font:500 14px system-ui,sans-serif;color:#e8c7af}
.cluster{gap:12px}.pair{gap:6px}
footer svg{width:22px;height:22px}
[data-key=jump]{min-width:88px}
.dialog{position:absolute;inset:0;background:#160712aa;display:grid;place-items:center;text-align:center;backdrop-filter:blur(4px)}
article{padding:clamp(12px,3vw,48px);border:1px solid #eeb46e;outline:1px solid #ffd39060;outline-offset:-6px;border-radius:12px;background:radial-gradient(ellipse at top,#6d2826,#331421 73%);box-shadow:0 14px 46px #120818a0;width:min(81%,500px)}
h2{margin:.2em 0;font:normal clamp(24px,4vw,48px)/1.08 Georgia,serif;letter-spacing:-.035em}
article p{font:clamp(14px,1.35vw,18px)/1.45 system-ui,sans-serif;margin:.7em auto 1.3em}
article button{margin:auto;background:linear-gradient(#ffe495,#ed9d4e);color:#411721;border:1px solid #ffca6f;padding:0 24px;height:42px}
article button:hover{color:#250e1d;background:#ffe598}
@media(max-width:780px) and (orientation:portrait){
main{width:95vw}header{gap:6px;margin-bottom:10px}h1{gap:6px}header small{display:none}
nav{gap:4px}nav button{min-width:34px;padding:0 6px}
#hint{margin:20px auto 14px;min-height:42px;max-width:340px;font-size:18px}
#hint:before,#hint:after{display:none}
footer{gap:12px;justify-content:space-around;font-size:13px}.cluster{flex-direction:column;gap:8px}
footer button{min-width:clamp(38px,11vw,62px);height:52px}
[data-key=jump]{min-width:clamp(62px,19vw,98px)}
article{width:87%}article p{margin:6px auto 10px}article button{height:35px}
}
@media(max-width:365px){h1 svg{display:none}footer{gap:3px}}
@media(orientation:landscape) and (max-height:590px){
main{display:grid;grid-template-columns:1fr min(calc((100dvh - 46px)*1.599),calc(100vw - 215px)) 1fr;grid-template-rows:1fr auto 1fr 32px;width:100%;margin:0;align-items:center;justify-items:center}
header,footer{display:contents}
header h1,header small{display:none}
section{grid-area:1/2/4/3;width:100%}
nav{grid-area:1/1/2/2;margin:0;justify-content:center;flex-wrap:wrap;max-width:94px;gap:6px}
nav button{min-width:36px;height:32px;padding:0 6px}
.cluster{flex-direction:column;gap:6px;font-size:13px}
#move{grid-area:2/1/4/2}#lift{grid-area:1/3/3/4}#leap{grid-area:3/3/4/4}
#lift .pair{flex-direction:column}#lift button{min-width:68px}
footer button{min-width:44px;height:clamp(38px,12vh,70px)}[data-key=jump]{min-width:78px}
#hint{grid-area:4/1/5/4;margin:0;font-size:15px}
article{padding:15px}
}
@media(prefers-reduced-motion:reduce){button{transform:none!important}}

nav a{color:#ffe4b8;text-decoration:none;font:24px/1 system-ui;min-width:30px;text-align:center}
@media(max-width:410px){h1 svg{display:none}h1{font-size:20px}nav a{min-width:24px}}
</style>
<main>
<header>
<h1><svg viewBox="0 0 56 48" aria-hidden="true">
<path d="M27 43 2 18C12-4 44-4 54 18L29 43Z" fill="#af3027" stroke="#efac53" stroke-width="2"/>
<path d="M28 41 9 10 20 5ZM28 41 28 3 39 6ZM28 41 48 10 54 18Z" fill="#ee6232"/>
<path d="M6 22Q28 -6 50 22M9 25Q28 1 47 25M27 41 20 6M29 41 39 6M22 46 44 21M34 46 12 21" fill="none" stroke="#ffd479" stroke-width="1.6"/>
<circle cx="28" cy="39" r="3" fill="#ffe9a7"/></svg>Shadow Parade</h1>
<small>The Koi Theatre</small>
<nav aria-label="Game"><a aria-label="← ARCADE" title="Arcade" href="/">←</a>
<button id="sound" aria-label="Mute sound" title="Mute sound (M)" aria-pressed="true"><svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z"/><path class="waves" d="M16 9Q19 12 16 15M19 6Q25 12 19 18"/><path class="muted" d="M16 9L22 15M22 9L16 15"/></svg></button>
<button id="pause" aria-label="Pause" title="Pause (P)" aria-pressed="false"><svg viewBox="0 0 24 24"><path class="bars" d="M8 5V19M16 5V19" stroke-width="3.5"/><path class="play" d="M6 4L20 12 6 20Z"/></svg></button>
<button id="reset" aria-label="Restart" title="Restart (R)"><svg viewBox="0 0 24 24"><path d="M4 4V10H10M4 10A8.3 8.3 0 1 1 5.6 17"/></svg></button>
</nav>
</header>
<section>
<canvas width="1586" height="992" aria-label="Dora rides Enzo’s koi shadow. Free the two butterflies above the koi to open the cage, then reach the balcony. Use left and right to move, up and down to lift and lower the koi and Space to jump."></canvas>
<div id="break" class="dialog" role="dialog" aria-labelledby="paused-title" hidden>
<article><small>The Koi Theatre</small><h2 id="paused-title">Intermission</h2>
<p>Move Dora with ← → and the koi with ↑ ↓.<br>Press Space to jump. Catch both butterflies to unlock the cage.</p>
<button id="resume">Resume</button></article></div>
<div id="end" class="dialog" role="dialog" aria-labelledby="finish-title" hidden>
<article><small>✦ &nbsp; Curtain call &nbsp; ✦</small><h2 id="finish-title">Three butterflies<br>set free!</h2>
<p>Dora and Enzo take a bow.</p><button id="again">Play again</button></article>
</div>
</section>
<p id="hint" aria-live="polite"></p>
<footer>
<div id="move" class="cluster">Move Dora<div class="pair">
<button data-key="left" aria-label="Move left"><svg viewBox="0 0 24 24"><path d="M20 12H4M11 5L4 12 11 19"/></svg></button>
<button data-key="right" aria-label="Move right"><svg viewBox="0 0 24 24"><path d="M4 12H20M13 5L20 12 13 19"/></svg></button>
</div></div>
<div id="lift" class="cluster">Move koi<div class="pair">
<button data-key="up" aria-label="Raise koi"><svg viewBox="0 0 24 24"><path d="M12 20V4M5 11L12 4 19 11"/></svg></button>
<button data-key="down" aria-label="Lower koi"><svg viewBox="0 0 24 24"><path d="M12 4V20M5 13L12 20 19 13"/></svg></button>
</div></div>
<div id="leap" class="cluster">Jump<button data-key="jump">Space</button></div>
</footer>
</main>
`;

  const $ = (s) => root.querySelector(s),
    canvas = $('canvas');
  let c = canvas.getContext('2d');
  const theatre = new Image(),
    dora = new Image();
  theatre.src = '/shadow-parade/theatre.webp';
  dora.src = '/shadow-parade/dora.webp';
  const TAU = Math.PI * 2,
    clamp = (v, min, max) => Math.max(min, Math.min(v, max)),
    mix = (a, b, r) => a + (b - a) * r;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buttons = [...root.querySelectorAll('[data-key]')],
    held = new Map();
  const topAt = (x, h = game.h) => heightAt(act, x, h);
  const game = {},
    has = (key) => [...held.values()].includes(key);
  let sound = true,
    ac,
    master,
    clock = 0,
    previous = 0,
    frame = 0;
  function audio() {
    if (!sound || !window.AudioContext) return;
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = 0.34;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function note(
    hz,
    duration = 1,
    level = 0.15,
    delay = 0,
    partials = [1, 2.01, 3.99],
  ) {
    if (!sound || !master) return;
    const at = ac.currentTime + delay;
    partials.forEach((r, i) => {
      const osc = ac.createOscillator(),
        v = ac.createGain();
      osc.frequency.value = hz * r;
      v.gain.setValueAtTime(0.0001, at);
      v.gain.exponentialRampToValueAtTime(level / (1 + i * 2), at + 0.009);
      const end = at + duration / (1 + i * 0.5);
      v.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(v).connect(master);
      osc.start(at);
      osc.stop(end + 0.01);
    });
  }
  function release() {
    held.clear();
    game.jump = 0;
    for (let b of buttons) b.classList.remove('on');
  }
  let act = 0;
  const roof = new Image(),
    lion = new Image();
  roof.src = '/shadow-parade/roof.webp';
  lion.src = '/shadow-parade/lion.webp';
  const titles = ['The Koi Theatre', 'Moonlit Rooftops', 'The Eclipse Lion'];
  const controls = ['Move koi', 'Tilt wing', 'Lift head'];
  function configure(g) {
    const title = act + 1 + ' / 3   ·   ' + titles[act];
    for (const el of root.querySelectorAll('header small,#break small'))
      el.textContent = title;
    $('#lift').firstChild.nodeValue = controls[act];
    for (const b of buttons.filter((b) =>
      ['up', 'down'].includes(b.dataset.key),
    ))
      b.ariaLabel = b.dataset.key + ' · ' + controls[act];
    const guide = [
      'Lift the koi and catch both butterflies to unlock the cage.',
      'Tilt the wing to reach both butterflies, then leap to the rooftop.',
      'Jump from the coil to the serpent’s head. Lift it to reach the lion.',
    ][act];
    $('#break p').textContent =
      '← → Move Dora   ·   ↑ ↓ ' +
      controls[act] +
      '   ·   Space Jump. ' +
      guide;
    canvas.ariaLabel = guide;
    $('#end small').textContent =
      act === 2 ? 'Curtain call' : 'Act ' + (act + 1) + ' complete';
    $('#finish-title').textContent = [
      'The cage opens',
      'Above the harbour',
      'Nine butterflies free!',
    ][act];
    $('#end p').textContent = [
      'Follow the lanterns over the rooftops.',
      'One last puppet waits beneath the eclipse.',
      'Dora and Enzo take a bow.',
    ][act];
    $('#again').textContent = act === 2 ? 'Play again' : 'Next act  →';
  }
  function advance() {
    act = (act + 1) % 3;
    reset();
    draw();
  }
  function guideNext(g) {
    let text;
    if (g.won) text = 'All three butterflies are free!';
    else if (act === 1) {
      if (g.surface === 'right' && g.count < 2)
        text = 'Raise the wing and jump left to return.';
      else if (!g.bugs[0].got)
        text = 'Tilt the wing down and walk toward its tip.';
      else if (!g.bugs[1].got)
        text = 'Raise the wing and jump near its left end.';
      else text = 'Lift the wing all the way and jump right from the tip.';
    } else {
      if (!g.bugs[0].got)
        text = 'Jump above the lower coil for the first butterfly.';
      else if (g.surface === 'koi')
        text = 'Lower the head and jump right across the gap.';
      else if (!g.bugs[1].got)
        text = 'Ride the head down to the low butterfly.';
      else text = 'Raise the head, then leap right into the lion’s mouth!';
    }
    if ($('#hint').textContent !== text) $('#hint').textContent = text;
  }
  function shine(p) {
    c.save();
    c.shadowColor = '#ff8500';
    c.shadowBlur = 18;
    stroke(p, '#ff982a', 9);
    stroke(p, '#fff6a0', 4);
    c.restore();
  }
  function shadowScene() {
    const h = game.h;
    c.drawImage(act === 1 ? roof : lion, 0, 0, 1586, 992);
    const ink = gradient(
      c.createLinearGradient(600, 230, 920, 740),
      '#171937',
      '#292754',
      '#47233f',
    );
    if (act === 1) {
      fill(
        'M645 487 Q768 384 962 471 Q1058 522 1110 415 Q1150 341 1229 379 L1346 395 L1220 412 Q1167 394 1140 464 Q1115 537 1000 537 Q830 630 718 556 L572 594 L646 536 L576 538 Z',
        ink,
      );
      fill('M1190 373L1040 391L1163 390Z', ink);
      ellipse(1196, 387, 8, 6, '#ffe9a5');
      stroke(
        'M877 532L695 679L600 698 M816 542L657 657L575 672',
        '#302947',
        13,
      );
      c.save();
      c.translate(630, 510);
      c.rotate(Math.atan2(h - 510, 590));
      c.scale(Math.hypot(590, h - 510) / 590, 1);
      fill(
        'M0 0 H590 Q528 67 420 88 L508 76 Q433 147 305 143 L372 154 Q286 207 175 137 Q60 77 0 0',
        ink,
      );
      for (let i = 0; i < 6; i++) {
        c.save();
        c.translate(135 + i * 69, 9);
        fill('M0 0Q-3 43 -68 60Q-14 34 0 0', '#8174aa77');
        c.restore();
      }
      shine('M0 0H590');
      c.restore();
      shine('M1340 204H1490');
    } else {
      c.save();
      c.lineCap = 'round';
      stroke(
        'M550 814 C1070 743 247 695 585 584 Q700 547 883 541 C1150 532 789 ' +
          (h + 66) +
          ' 1055 ' +
          (h + 54),
        ink,
        102,
      );
      c.restore();
      fill('M535 548 Q725 489 905 490 L900 566 L555 616Z', ink);
      shine('M535 548 Q725 489 905 490');
      c.save();
      c.translate(1000, h);
      fill(
        'M0 0H200L194 39L171 37L160 68L154 40L119 50L165 86Q76 121 -15 77L-61 32L-9 38L-49 8Z',
        ink,
      );
      fill('M49 16L104 24Q81 48 49 16', '#ffcb4c');
      ellipse(78, 27, 4, 9, '#220e29');
      shine('M0 0H200');
      c.restore();
      if (game.count >= 2) shine('M1230 362L1410 362');
      for (let i = 0; i < 23; i++) {
        let x = (i * 813 - clock * (still ? 0 : 58) + 15860000) % 1586,
          y = (i * 137 + Math.sin(clock + i) * 13) % 990;
        star(x, y, 6, '#ffb249aa');
      }
    }
    if (game.count < 2) {
      const b = game.bugs[2];
      c.save();
      c.translate(b.x, b.y);
      ellipse(0, 0, 47, 47, '#241632cc', '#ffdb89', 3);
      stroke('M-13 0V-10A13 13 0 0 1 13 -10V0', '#ffe4a2', 6);
      fill('M-21 -2H21V25H-21Z', '#ffbe51');
      ellipse(0, 10, 4, 6, '#562f1e');
      c.restore();
    }
  }

  function reset() {
    release();
    Object.assign(game, newGame(act), {
      paused: false,
      finish: 0,
      open: 0,
      rings: [0, 0, 0],
      sparks: [],
    });
    configure(game);
    game.y = topAt(game.x);
    $('#end').hidden = $('#break').hidden = true;
    pauseLabel();
    hint();
  }
  function pauseLabel() {
    const p = $('#pause'),
      action = game.paused ? 'Resume' : 'Pause';
    p.setAttribute('aria-pressed', game.paused);
    p.setAttribute('aria-label', action);
    p.title = action + ' (P)';
  }
  function pause() {
    if (game.won) return;
    release();
    game.paused = !game.paused;
    $('#break').hidden = !game.paused;
    pauseLabel();
    if (game.paused) $('#resume').focus({ preventScroll: true });
    else root.activeElement?.blur();
  }
  $('#pause').onclick = $('#resume').onclick = pause;
  $('#reset').onclick = reset;
  $('#again').onclick = advance;
  $('#sound').onclick = () => {
    sound = !sound;
    audio();
    if (master) master.gain.value = sound ? 0.34 : 0;
    const label = sound ? 'Mute sound' : 'Turn on sound';
    $('#sound').setAttribute('aria-pressed', sound);
    $('#sound').setAttribute('aria-label', label);
    $('#sound').title = label + ' (M)';
    note(659, 0.45);
  };
  function press(id, key) {
    if (game.paused || game.won) return;
    audio();
    held.set(id, key);
    if (key === 'jump') game.jump = 0.17;
    mark();
  }
  function unpress(id) {
    held.delete(id);
    mark();
  }
  function mark() {
    for (const b of buttons) b.classList.toggle('on', has(b.dataset.key));
  }
  const keyMap = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
    KeyA: 'left',
    KeyD: 'right',
    KeyW: 'up',
    KeyS: 'down',
    Space: 'jump',
  };
  listen('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.code,
      target = e.composedPath()[0];
    if (
      k === 'Space' &&
      target.matches('button:focus-visible') &&
      !target.dataset.key
    )
      return;
    if (!keyMap[k] && !['KeyM', 'KeyP', 'Escape', 'KeyR', 'Enter'].includes(k))
      return;
    if (k === 'Enter' && target.matches('button')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (k === 'KeyM') $('#sound').click();
    else if (k === 'KeyP' || k === 'Escape' || (k === 'Enter' && game.paused))
      pause();
    else if (k === 'KeyR') reset();
    else if (k === 'Enter' && game.won) advance();
    else if (keyMap[k]) press(k, keyMap[k]);
  });
  listen('keyup', (e) => unpress(e.code));
  listen('blur', release);
  document.addEventListener(
    'visibilitychange',
    () => {
      release();
      previous = 0;
    },
    { signal },
  );
  for (const b of buttons) {
    b.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press(e.pointerId, b.dataset.key);
    };
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        (e) => unpress(e.pointerId);
    b.oncontextmenu = (e) => e.preventDefault();
  }
  for (const b of root.querySelectorAll('button:not([data-key])'))
    b.onpointerdown = (e) => e.preventDefault();
  function hint() {
    if (act) return guideNext(game);
    const g = game;
    let s;
    if (g.won) s = 'All three butterflies are free!';
    else if (g.count === 2)
      s =
        g.surface === 'step'
          ? 'Jump up to the open cage.'
          : 'The cage is open! Cross to the right balcony.';
    else if (g.surface === 'left')
      s = 'Lower the koi, then jump right onto its tail.';
    else if (g.surface === 'right' || g.surface === 'step')
      s = 'Lower the koi and jump left to return to its back.';
    else if (!g.bugs[0].got)
      s =
        g.h < 465
          ? 'Lower the koi and walk left to the first butterfly.'
          : 'Walk to the tail and lower it to the butterfly.';
    else if (g.h > 336)
      s = 'Ride the koi up and walk right to the high butterfly.';
    else if (Math.abs(g.x - 1110) > 80)
      s = 'Stand below the high butterfly, then jump.';
    else s = 'Jump to catch the high butterfly!';
    if ($('#hint').textContent !== s) $('#hint').textContent = s;
  }
  // Both the visible gold ridge and Dora's collision surface use this curve.
  function burst(x, y, n = 28) {
    for (let i = 0; i < n; i++) {
      const r = Math.random() * TAU,
        v = 40 + Math.random() * 220;
      game.sparks.push({
        x,
        y,
        vx: v * Math.cos(r),
        vy: v * Math.sin(r) - 100,
        life: 0.4 + Math.random() * 0.62,
        size: 3 + Math.random() * 6,
      });
    }
  }
  function catchBug(b) {
    const g = game;
    b.flight = 0.72;
    b.slot = g.count - 1;
    burst(b.x, b.y);
    g.rings[b.slot] = 1;
    note([196, 261.63, 329.63][b.slot], 1.65, 0.32, 0, [1, 1.51, 2.46, 3.18]);
    note([784, 1046.5, 1318.5][b.slot], 0.9, 0.19, 0.07);

    if (g.count === 2) {
      note(1568, 1, 0.12, 0.25);
      burst(g.bugs[2].x, g.bugs[2].y);
    }
    if (g.count === 3) {
      release();
      g.moving = false;
      [523.25, 659.25, 784, 1046.5].forEach((f, i) =>
        note(f, 1.4, 0.22, 0.19 + i * 0.14),
      );
    }
  }
  function step(dt) {
    const g = game;
    clock += dt;
    for (const p of g.sparks) {
      p.life -= dt;
      p.vy += 360 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    g.sparks = g.sparks.filter((p) => p.life > 0);
    g.rings.forEach((v, i) => (g.rings[i] = Math.max(v - dt, 0)));
    g.bugs.forEach((b) => {
      if (b.flight > 0) b.flight = Math.max(0, b.flight - dt);
    });
    if (g.count >= 2) g.open = Math.min(1, g.open + dt * 2);
    if (g.won) {
      g.finish += dt;
      if (g.finish > 1.45 && $('#end').hidden) {
        $('#end').hidden = false;
        $('#again').focus({ preventScroll: true });
      }
    }
    for (const event of tick(g, has, dt)) {
      if (event === 'jump') {
        note(440, 0.26, 0.13);
        note(659, 0.34, 0.09, 0.08);
      } else if (event === 'land') note(220, 0.15, 0.05);
      else if (event === 'fall') note(165, 0.45);
      else catchBug(g.bugs[event]);
    }
  }
  // Small ornaments are painted once. The projected paper puppet and its light move independently.
  const path = (s) => new Path2D(s);
  function fill(p, color) {
    c.fillStyle = color;
    c.fill(typeof p === 'string' ? path(p) : p);
  }
  function stroke(p, color, w = 1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke(typeof p === 'string' ? path(p) : p);
  }
  function ellipse(x, y, r, s, color, border, w = 1) {
    c.beginPath();
    c.ellipse(x, y, r, s, 0, 0, TAU);
    if (color) {
      c.fillStyle = color;
      c.fill();
    }
    if (border) {
      c.lineWidth = w;
      c.strokeStyle = border;
      c.stroke();
    }
  }
  function gradient(g, ...colors) {
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function gold(x, y, x1, y1) {
    return gradient(
      c.createLinearGradient(x, y, x1, y1),
      '#742e18',
      '#ffd978',
      '#bd621e',
      '#773016',
      '#f4a53b',
      '#512219',
    );
  }
  function bar(x, y, w, h) {
    c.fillStyle = gold(x, y, w < h ? x + w : x, w < h ? y : y + h);
    c.strokeStyle = '#39131a';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x, y, w, h, 4);
    c.fill();
    c.stroke();
  }
  function halo(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function star(x, y, s, color) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    fill('M0 -1L.22 -.22 1 0 .22 .22 0 1 -.22 .22 -1 0 -.22 -.22Z', color);
    c.restore();
  }
  function drawGong(x, y, r, lit) {
    c.save();
    c.translate(x, y);
    c.scale(r / 100, r / 100);
    const brass = gradient(
      c.createRadialGradient(-25, -46, 3, 0, 0, 105),
      '#ffd378',
      '#b76023',
      '#8e381b',
      '#692617',
    );
    ellipse(0, 4, 100, 100, '#35141a', '#200c14', 6);
    ellipse(0, 0, 100, 100, brass, '#cc7026', 4);
    for (const n of [94, 88, 70, 33]) {
      ellipse(0, 0, n, n, null, '#5a2018', 4);
      ellipse(0, -1, n - 1, n - 1, null, '#f9a242', 1.5);
    }
    for (let i = 0; i < 28; i++) {
      c.rotate(TAU / 28);
      stroke('M-9 -78L0 -84 9 -78 0 -73Z', '#ef9a3d', 1.6);
      ellipse(0, -78, 2, 2, '#713215');
    }
    ellipse(
      0,
      2,
      30,
      30,
      gradient(
        c.createRadialGradient(-10, -10, 1, 0, 0, 30),
        '#fff1a4',
        '#ef9730',
        '#8d3717',
        '#4a1713',
      ),
      '#f39937',
      2,
    );
    if (lit) {
      halo(0, 0, 115, '#ffab1955');
      star(-10, -11, 12, '#fff9b8');
    }
    c.restore();
  }
  function rack() {
    c.save();
    c.lineJoin = 'round';
    for (const x of [563, 761, 1026, 1224]) {
      bar(x - 11, 815, 22, 185);
      bar(x - 17, 828, 34, 15);
      bar(x - 17, 962, 34, 15);
      ellipse(x, 811, 12, 17, gold(x - 12, 810, x + 12, 810), '#39151a', 3);
    }
    const arch = 'M542 819H764 C826 819 839 773 893 773S960 819 1020 819H1245';
    stroke(arch, '#351218', 25);
    stroke(arch, gold(0, 808, 0, 831), 17);
    stroke(arch, '#ffb036', 2);
    for (const x of [665, 893, 1121]) {
      const mid = x === 893;
      for (let k of [-1, 1]) {
        const a = x + k * (mid ? 43 : 29),
          b = mid ? 792 : 817;
        bar(a - 3, b, 6, mid ? 50 : 56);
        bar(a - 7, b - 7, 14, 26);
      }
    }
    c.restore();
  }
  function layer(w, h, paint) {
    const buff = document.createElement('canvas');
    buff.width = w;
    buff.height = h;
    const before = c;
    c = buff.getContext('2d');
    paint();
    c = before;
    return buff;
  }
  let back, drums;
  function prepare() {
    back = layer(1586, 992, () => {
      c.drawImage(theatre, 0, 0);
      rack();
    });
    drums = [0, 1].map((lit) =>
      layer(226, 226, () => drawGong(113, 113, 100, lit)),
    );
  }
  function gongs() {
    const g = game;
    [665, 893, 1121].forEach((x, i) => {
      const r = i === 1 ? 97 : 68,
        y = i === 1 ? 918 : 929,
        t = g.rings[i];
      c.save();
      c.translate(x, y);
      if (t) halo(0, 0, r * 1.65, '#ff941566');
      c.rotate(still ? 0 : Math.sin(23 * t) * 0.085 * t);
      c.drawImage(
        drums[+(g.count > i)],
        -r * 1.13,
        -r * 1.13,
        r * 2.26,
        r * 2.26,
      );
      if (t)
        ellipse(
          0,
          0,
          r * (1.1 + 0.4 * (1 - t)),
          r * (1.1 + 0.4 * (1 - t)),
          null,
          'rgba(255,187,80,' + t + ')',
          3,
        );
      c.restore();
      c.save();
      c.translate(x - 117, 1010);
      c.rotate(0.57 + (still ? 0 : t * t * 0.44));
      bar(-6, -95, 12, 120);
      ellipse(
        0,
        -99,
        16,
        18,
        gradient(
          c.createRadialGradient(-7, -110, 0, 0, -99, 18),
          '#ffb043',
          '#a32017',
          '#4d161e',
        ),
        '#33111b',
        3,
      );
      c.restore();
    });
  }
  // One silhouette for the little red puppet and the enlarged perforated shadow.
  let edge = 'M590 0';
  for (let x = 596; x < 1286; x += 6)
    edge += 'L' + x + ' ' + topAt(x, 0).toFixed(2);
  edge += 'L1286 99';
  const koiEdge = path(edge);
  function fish(sway) {
    const shape = path(
      edge +
        ' Q1324 109 1283 135 Q1323 153 1270 166 Q1208 215 1101 222 Q1069 323 960 343 Q991 300 966 224 L935 219 Q869 278 804 260 L861 208 Q790 181 758 190 C676 198 645 ' +
        (349 + sway) +
        ' 505 ' +
        (289 + sway) +
        ' C584 ' +
        (270 + sway) +
        ' 550 176 653 141 Q557 100 590 0 Z',
    );
    const holes = new Path2D();
    function cut(d) {
      holes.addPath(path(d));
    }
    cut(
      'M748 117Q676 89 617 26Q651 94 748 117 M745 130Q662 103 602 76Q618 132 745 130 M743 145Q648 142 615 202Q660 164 743 145 M739 159Q681 171 572 ' +
        (275 + sway) +
        'Q642 ' +
        (269 + sway) +
        ' 739 159',
    );
    cut(
      'M1140 47C1066 84 1073 176 1144 201Q1081 132 1140 47 M1080 213Q1024 226 988 274Q1033 262 1080 213 M1080 225Q1045 258 989 312Q1051 297 1080 225 M902 216L840 247Q882 246 902 216',
    );
    holes.moveTo(1236, 106);
    holes.arc(1216, 106, 20, 0, TAU);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 6; i++) {
        const x = 799 + (j % 2) * 33 + i * 62,
          y = 62 + j * 49 + Math.max(0, 948 - x) * 0.38;
        if (x > 1086 || y > 167 || y < topAt(x, 0) + 26) continue;
        cut('M' + x + ' ' + (y - 25) + 'q-42 24 2 51q-19 -25 -2 -51');
      }
    return { shape, holes };
  }
  const paper = fish(0);
  function projection() {
    const h = game.h,
      t = still ? 0 : clock;
    c.save();
    const beam = gradient(
      c.createLinearGradient(380, 0, 1270, 0),
      '#fffbc9c0',
      '#ffed9544',
      '#ffcb5700',
    );
    fill('M380 543L1310 ' + (h - 125) + 'V' + (h + 378) + 'L380 612Z', beam);
    halo(385, 577, 142, '#fff55780');
    for (let i = 0; i < 45; i++) {
      let u = (i * 0.618 + t * 0.09) % 1;
      const x = 390 + 715 * u,
        y = 577 + (h - 450) * u + (22 + u * 183) * Math.sin(i * 1.653);
      c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 2 + i);
      star(x, y, 1 + (i % 4), '#fffed2');
    }
    c.globalAlpha = 1;
    const pivot = 577 + (h - 465) * 0.144;
    bar(467, pivot + 7, 7, 703 - pivot);
    bar(455, 704, 31, 8);
    c.translate(470, pivot);
    c.scale(0.158, 0.158);
    c.translate(-904, -127);
    c.lineJoin = 'round';
    stroke(paper.shape, '#6b211b', 28);
    stroke(paper.shape, '#ffe569', 15);
    fill(paper.shape, '#c82813');
    fill(paper.holes, '#ffec8a');
    c.restore();
    // Cutouts reveal the same textured parchment as the area around the fish.
    const f = fish(11 * Math.sin(t * 2.6));
    c.save();
    c.translate(0, h);
    const ink = gradient(
      c.createLinearGradient(808, 0, 750, 330),
      '#211637',
      '#3c1f43',
      '#53233c',
      '#743344',
    );
    c.globalAlpha = 0.96;
    c.save();
    c.clip(f.shape);
    const full = new Path2D(f.shape);
    full.addPath(f.holes);
    c.fillStyle = ink;
    c.fill(full, 'evenodd');
    c.restore();
    c.globalAlpha = 1;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    stroke(koiEdge, '#ff70198c', 14);
    stroke(koiEdge, '#ffb91b', 9);
    stroke(koiEdge, '#fff7a9', 4);
    for (let i = 0; i < 56; i++) {
      const x = 595 + ((i * 194.2 + t * 38) % 683),
        life = (t * 0.75 + 0.121 * i) % 1;
      c.globalAlpha = Math.sin(Math.PI * life) * 0.9;
      star(x, topAt(x, 0) - 5 - 36 * life, 2 + (i % 6), '#fff8ab');
    }
    c.restore();
  }
  function cage() {
    const open = game.open;
    c.save();
    c.translate(1457, 547);
    const dome = 'M-58 -126Q-48 -171 0 -176Q48 -171 58 -126Z';
    ellipse(0, -198, 13, 15, null, '#47171a', 9);
    ellipse(0, -198, 13, 15, null, '#f7ae3a', 5);
    ellipse(0, -179, 13, 9, gold(-10, 0, 10, 0), '#3f1719', 3);
    fill(dome, gold(-58, 0, 58, 0));
    stroke(dome, '#431819', 4);
    for (let x of [-42, -22, 0, 22, 42]) {
      const d = 'M0 -175Q' + x + ' -151 ' + x + ' -125';
      stroke(d, '#66271a', 4);
    }
    for (const x of [-55, -35, 30, 50]) bar(x, -128, 6, 113);
    c.fillStyle = '#b969282c';
    c.fillRect(-54, -122, 108, 103);
    if (open < 1) {
      c.save();
      c.translate(-55, -118);
      c.scale(1 - open, 1);
      for (const x of [34, 70]) bar(x, -5, 6, 106);
      c.restore();
    }
    bar(-65, -134, 130, 15);
    bar(-66, -23, 132, 17);
    bar(-45, -8, 90, 11);
    for (let i = -2; i <= 2; i++) ellipse(i * 24, -15, 3, 3, '#ffcc6d');
    if (open) halo(0, -74, 127, '#fff5898a');
    c.restore();
  }
  const outline = path(
    'M0 -8Q-35 -39 -45 -34L-39 -9Q-36 -1 -20 0L-32 15 -19 27 -4 12 0 6 4 12 19 27 32 15 20 0Q36 -1 39 -9L45 -34Q35 -39 0 -8Z',
  );
  function butterfly(x, y, size, lit = true, flutter = false) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    if (lit) halo(0, 0, flutter ? 92 : 64, '#ff9c00ed');
    if (flutter && !still) c.scale(0.8 + 0.19 * Math.cos(clock * 8 + x), 1);
    c.lineJoin = 'round';
    fill(outline, lit ? '#ffad0d' : '#411b25');
    stroke(outline, lit ? '#a34315' : '#35121b', 7);
    stroke(outline, lit ? '#fff69a' : '#fbd481', 3);
    if (lit) {
      for (let side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        fill('M3 -4L40 -30 33 -11 19 -3Z M5 5L25 12 15 15Z', '#fff8b6');
        fill('M5 0L36 -9 18 1Z M4 7L28 16 18 23Z', '#f07606');
        c.restore();
      }
      ellipse(0, 0, 4, 13, '#ffef83', '#bd4a17', 2);
    }
    c.restore();
  }
  function bugs() {
    const t = still ? 0 : clock;
    for (let i = 0; i < 3; i++) {
      const b = game.bugs[i];
      if (b.got || (act && i === 2 && game.count < 2)) continue;
      const x = b.x,
        y = b.y + (i === 2 ? 3 : 7) * Math.sin(t * 2.5 + i);
      halo(x, y, 96, i === 2 ? '#fff451bb' : '#ee5410b5');
      for (let j = 0; j < 10; j++) {
        const a = j * 2.4 + t * 0.4,
          r = 48 + 28 * Math.sin(j);
        star(
          x + Math.sin(a) * r,
          y + Math.cos(a) * r * (i === 2 ? 0.62 : 1),
          4 + 4 * Math.cos(t * 4 + j),
          '#fffdd2',
        );
      }
      butterfly(x, y, i === 2 ? 0.85 : 1.08, true, true);
    }
  }
  function player() {
    const g = game,
      t = still ? 0 : clock;
    const pose = !g.surface
      ? 3
      : g.moving
        ? 1 + (Math.floor(g.walk * 10) % 2)
        : 0;
    c.save();
    c.translate(g.x, g.y);
    if (g.surface) ellipse(0, -1, 58, 7, '#4d15196a');
    const sy = 1 + (pose === 0 ? 0.012 * Math.sin(t * 3) : 0) - g.land * 0.45;
    c.scale(g.dir * 0.53, 0.53 * sy);
    c.drawImage(
      dora,
      (pose % 2) * 640,
      pose > 1 ? 640 : 0,
      640,
      640,
      -[399, 386, 391, 388][pose],
      -[475, 447, 465, 415][pose],
      640,
      640,
    );
    c.restore();
  }
  function draw() {
    if (!back) return;
    canvas.dataset.act = String(act + 1);
    canvas.dataset.count = String(game.count);
    if (act) shadowScene();
    else {
      c.drawImage(back, 0, 0);
      if (!still) halo(457, 112, 135, '#ffac1838');
      projection();
      gongs();
      cage();
    }
    bugs();
    player();
    for (const p of game.sparks) {
      c.globalAlpha = Math.min(1, p.life * 2);
      star(p.x, p.y, p.size, p.size > 6 ? '#fff8bf' : '#ffaf12');
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 3; i++)
      butterfly(64 + i * 78, 53, 0.69, i < game.count);
    for (const b of game.bugs)
      if (b.flight > 0) {
        let u = 1 - b.flight / 0.72;
        butterfly(
          mix(b.x, 64 + b.slot * 78, u),
          mix(b.y, 53, u) - Math.sin(u * Math.PI) * 88,
          1 - 0.3 * u,
          true,
          true,
        );
      }
  }
  function loop(now) {
    let dt = previous ? Math.min(0.075, (now - previous) / 1000) : 0;
    previous = now;
    if (!game.paused && $('#end').hidden) {
      while (dt > 0) {
        const part = Math.min(dt, 1 / 120);
        step(part);
        dt -= part;
      }
      hint();
      draw();
    }
    frame = requestAnimationFrame(loop);
  }
  reset();
  Promise.all([theatre.decode(), dora.decode(), roof.decode(), lion.decode()])
    .then(() => {
      if (signal.aborted) return;
      prepare();
      draw();
      frame = requestAnimationFrame(loop);
    })
    .catch((err) => {
      if (signal.aborted) return;
      $('#hint').textContent = 'Unable to load the stage artwork.';
      console.error(err);
    });

  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    ac?.close();
    root.replaceChildren();
  };
}

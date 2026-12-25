import * as G from './platform-pals-game';
const { shops: shop, pairs, SLOTS: slots } = G;
const back = { 2: 8, 3: 9, 4: 10, 6: 11 };
export function createScene(cx, art) {
  function box(x, y, w, h, fill, stroke = '#351b18', r = 6) {
    cx.fillStyle = fill;
    cx.strokeStyle = stroke;
    cx.lineWidth = 2;
    cx.beginPath();
    cx.roundRect(x, y, w, h, r);
    cx.fill();
    cx.stroke();
  }
  function text(s, x, y, size = 20, col = '#321b14', outline = '') {
    cx.font = size + 'px PPJersey,monospace';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    if (outline) {
      cx.lineJoin = 'round';
      cx.lineWidth = 3;
      cx.strokeStyle = outline;
      cx.strokeText(s, x, y);
    }
    cx.fillStyle = col;
    cx.fillText(s, x, y);
  }
  function sprite(id, x, y, h, flip = false, hop = 0) {
    const a = art[id];
    if (!a?.naturalWidth) return;
    const w = (h * a.naturalWidth) / a.naturalHeight;
    cx.save();
    cx.translate(Math.round(x), Math.round(y));
    cx.fillStyle = '#48262842';
    cx.beginPath();
    cx.ellipse(0, 0, w * 0.44, h * 0.105, 0, 0, 7);
    cx.fill();
    if (flip) cx.scale(-1, 1);
    cx.drawImage(a, -w / 2, -h - hop, w, h);
    cx.restore();
  }
  const idle = [
    [3, 98, 247],
    [4, 146, 288],
    [7, 65, 221],
    [6, 264, 321],
    [2, 182, 151],
    [12, 206, 312],
    [5, 309, 206],
    [13, 265, 238],
  ];
  // Track coordinates use the original square station artwork. Mask the flyover behind the palm and bridge.
  function rail(ctx, points, color, width) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    if (width) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  const trainBounds = [
    [0, 608],
    [27, 627],
    [63, 655],
    [148, 727],
    [221, 786],
    [270, 822],
    [281, 835],
    [298, 875],
    [309, 924],
    [310, 972],
    [303, 985],
    [253, 1006],
    [190, 1010],
    [138, 975],
    [0, 855],
  ];
  function trainLayer(bg, sim) {
    const c = cx;
    const left = sim.train - sim.t,
      after = sim.t - sim.depart;
    if (!sim.depart || after < 0.68 || left < 0.03) return;
    const move =
      after < 2.28
        ? Math.pow((after - 0.68) / 1.6, 1.45)
        : left > 1.75
          ? 1
          : -Math.pow(left / 1.75, 1.7);
    c.save();
    c.scale(400 / 1254, 424 / 1254);
    rail(
      c,
      [
        [0, 607],
        [31, 625],
        [224, 784],
        [270, 818],
        [286, 840],
        [300, 879],
        [370, 930],
        [430, 978],
        [430, 1046],
        [372, 1046],
        [372, 1184],
        [330, 1175],
        [318, 1167],
        [295, 1167],
        [199, 1068],
        [178, 1033],
        [149, 1015],
        [126, 1010],
        [93, 1017],
        [90, 988],
        [59, 939],
        [0, 893],
      ],
      '#473c4c',
    );
    c.clip();
    rail(
      c,
      [
        [0, 610],
        [276, 825],
        [372, 934],
        [372, 985],
        [0, 680],
      ],
      '#aea0a6',
    );
    rail(
      c,
      [
        [0, 616],
        [274, 835],
        [374, 945],
      ],
      '#ede1cc',
      12,
    );
    rail(
      c,
      [
        [0, 645],
        [279, 875],
        [372, 959],
      ],
      '#7a6871',
      6,
    );
    rail(
      c,
      [
        [0, 647],
        [425, 1014],
        [425, 1118],
        [0, 726],
      ],
      '#312635',
    );
    rail(
      c,
      [
        [0, 706],
        [390, 1048],
        [390, 1206],
        [0, 839],
      ],
      '#837081',
    );
    for (let i = -7; i < 11; i++) {
      const x = 15 + i * 32,
        y = 838 + i * 30;
      rail(
        c,
        [
          [x - 40, y],
          [x + 53, y - 17],
        ],
        '#382f3a',
        18,
      );
      rail(
        c,
        [
          [x - 40, y - 5],
          [x + 53, y - 22],
        ],
        '#ac9184',
        7,
      );
    }
    for (const off of [0, 77]) {
      const x = 206 + off,
        y = 1012 - off * 0.22;
      for (const [dy, col, w] of [
        [6, '#2f1f28', 20],
        [0, '#b86242', 12],
        [-3, '#ffd09a', 5],
      ])
        rail(
          c,
          [
            [-20, y - (x + 20) * 0.94 + dy],
            [408, y + (408 - x) * 0.94 + dy],
          ],
          col,
          w,
        );
    }
    if (Math.abs(move) < 1) {
      c.save();
      c.translate(move * 450, move * 413);
      rail(c, trainBounds, '#211a26');
      c.clip();
      c.drawImage(bg, 0, 0, 1254, 1254);
      c.restore();
    }
    c.restore();
  }

  return function draw({
    game,
    time,
    sky,
    modal,
    paused,
    chosen,
    selected,
    moveFrom,
    wing,
    hit,
    fx,
  }) {
    const { g, s: sim } = game;
    const con = () => game.event === 2,
      airport = () => game.venue === 'airport',
      live = () => game.live,
      countState = (s) => game.count(s),
      target = () => game.target,
      weather = () => G.events[game.event][0],
      active = (i, l = g.plots) => G.active(i, l),
      has = (i) => game.has(i);

    function plot(i) {
      const [x, y] = slots[i],
        s = g.plots[i + wing],
        sel = chosen !== null && selected === wing + i;
      if ((s === -1 && !live()) || sel || moveFrom >= 0) {
        cx.save();
        cx.setLineDash(sel ? [] : [4, 3]);
        box(
          x - 28,
          y - 36,
          56,
          34,
          sel ? '#a0ff7ba8' : '#fff4cf95',
          sel ? '#09743c' : '#93623e',
          7,
        );
        cx.restore();
        if (!sel && s < 0) {
          const goal = wing + i === 1 && has(0) && !has(1);
          box(
            x - 14,
            y - 34,
            28,
            28,
            goal ? '#ffda36' : '#fffbeb',
            '#563827',
            14,
          );
          text('+', x, y - 20, 30, goal ? '#9b381d' : '#735537');
        }
      }
      const show = sel ? chosen : s;
      if (show >= 0) {
        const h =
          shop[show][2] || show === 17
            ? i >= 4
              ? 50
              : 61
            : show === 6
              ? 36
              : 45;
        sprite('s' + show, x, y, h);
        if (sel || moveFrom >= 0) {
          cx.save();
          cx.strokeStyle = '#88ff57';
          cx.lineWidth = 3;
          cx.strokeRect(x - 30, y - h - 2, 60, h + 3);
          cx.restore();
        }
        if (g.up[show])
          text('★'.repeat(g.up[show]), x, y - 2, 12, '#ffdf32', '#5b3611');
      }
    }
    function actor(i, x, y, h, flip = false, moving = false) {
      const phase = Math.floor((time * 9 + x * 0.05) % 4);
      sprite(
        'c' + i,
        x,
        y,
        h,
        flip,
        moving ? [0, 2, 3, 1][phase] : Math.sin(time * 3 + x) > 0.6 ? 1 : 0,
      );
    }
    const bg = art[game.venue];
    if (!bg?.naturalWidth) return;
    cx.drawImage(bg, 0, 0, 400, 424);
    if (live()) trainLayer(bg, sim);
    hit.length = 0;
    if (game.event === 4 || airport()) {
      cx.strokeStyle = '#d4f7ff99';
      cx.lineWidth = 0.9;
      cx.beginPath();
      for (let i = 0; i < 70; i++) {
        const x = (i * 61) % 400,
          y = (i * 17 + sky * 92) % 60;
        if (airport() && (x < 182 || x > 220)) continue;
        cx.moveTo(x, y);
        cx.lineTo(x - (con() ? 2 : 0), y + 5);
      }
      cx.stroke();
    }
    for (let i = 0; i < 6 && wing + i < g.plots.length; i++) plot(i);
    for (let i = 0; i < 3; i++)
      if (
        pairs.some(
          (p, j) =>
            active(j) &&
            g.plots.slice(wing + 2 * i, wing + 2 * i + 2).includes(p[0]),
        )
      ) {
        const a = slots[2 * i],
          b = slots[2 * i + 1];
        text('♥', (a[0] + b[0]) / 2, a[1] - 12, 18, '#ff456b', '#fff7d4');
      }
    if (live() && sim.boost > sim.t) {
      box(136, 180, 128, 31, '#4aff653a', '#43ff86');
      text('FAST LANE', 200, 211, 16, 'white', '#086339');
    }
    const actors = [
      { kind: 0, x: live() ? 251 : 170, y: live() ? 263 : 255, h: 47 },
      {
        kind: 1,
        x: live() ? 214 : 222,
        y: live() ? 305 : 261,
        h: 43,
        flip: true,
      },
    ];
    if (live())
      actors.push(
        ...sim.passengers.filter(
          (p) => p.state !== 'shop' || p.slot - (p.slot % 6) === wing,
        ),
      );
    else
      idle.forEach(([kind, x, y], i) =>
        actors.push({
          kind: con() ? 6 : kind,
          x: x + (i % 3 === 1 ? Math.round(Math.sin(time + i) * 4) : 0),
          y,
          h: i === 4 ? 24 : 34,
          flip: i > 3,
        }),
      );
    actors.sort((a, b) => a.y - b.y);
    for (const p of actors) {
      const { x, y, kind } = p,
        h =
          p.h ||
          Math.min(35, 24 + (y - 120) * 0.076) * (sim.count > 85 ? 0.79 : 1),
        rear = p.dy < -7 && p.moving && back[kind];
      if (p.state === 'entry' && y < 126) continue;
      actor(rear || kind, x, y, h, p.flip ?? p.dx < -1, p.moving);
      hit.push({ x, y, h, p });
      if (p.age > p.limit * 0.72 && p.state !== 'board')
        text('!', x, y - h - 6, 21, '#ff2433', 'white');
    }
    if (
      !wing &&
      !live() &&
      chosen === null &&
      g.day === 1 &&
      !has(1) &&
      g.plots[1] === -1 &&
      g.plots[0] === 0 &&
      moveFrom < 0
    ) {
      const talk = 'Kopi here?';
      const x = 62,
        y = 85;
      const w = talk.length * 7.7 + 10;
      box(x - w / 2, y - 17, w, 22, '#fffdf1');
      text(talk, x, y - 5, 17);
    }
    if (live()) {
      const n = countState('gate');
      if (n >= 4) {
        box(241, 165, 63, 20, n >= 7 ? '#d6243e' : '#ffc657');
        text(n + ' in line', 272, 176, 16, n >= 7 ? 'white' : '#37150b');
      }
    } else if (con()) text('♥', 296, 229, 21, '#ff3278', 'white');
    for (let i = fx.length - 1; i >= 0; i--)
      if (time - fx[i].t >= 1.3) fx.splice(i, 1);
    for (const f of fx) {
      if (f.slot != null && (f.slot < wing || f.slot >= wing + 6)) continue;
      cx.globalAlpha = Math.min(1, (1.3 - time + f.t) * 3);
      text(
        f.v,
        Math.max(34, f.x),
        f.y - 27 * (time - f.t),
        f.slot == null ? 21 : 18,
        f.color,
        '#30201a',
      );
      cx.globalAlpha = 1;
    }
    if (live()) {
      box(11, 369, 378, 45, '#fff8e8f5');
      const t = Math.max(0, Math.ceil(Math.min(G.LENGTH, sim.train) - sim.t));
      text('Boarded ' + sim.boarded + ' / ' + target(), 98, 385, 20);
      text(
        (sim.fault > sim.t && game.event === 5
          ? 'Stalled'
          : 'Train in ' + t + 's') +
          '   ·   ' +
          countState('platform') +
          ' waiting',
        280,
        385,
        18,
      );
      box(21, 399, 358, 7, '#dec587', '#683820', 3);
      cx.fillStyle = '#15ac75';
      cx.fillRect(22, 399, 356 * Math.min(sim.boarded / target(), 1), 6);
    } else {
      let pair = -1;
      if (chosen !== null) {
        const l = [...g.plots];
        l[selected] = chosen;
        pair = pairs.findIndex((p, i) => active(i, l) && !active(i));
      }
      const prompt =
        chosen !== null
          ? pair >= 0
            ? pairs[pair][3]
            : 'Tap another plot to move'
          : moveFrom >= 0
            ? 'Tap a plot to swap'
            : con()
              ? 'Marsey Bay  •  Convention night'
              : G.venues[game.venue] + '  •  ' + weather();
      box(61, 379, 278, 32, '#fff5dfee');
      text(prompt, 200, 396, 19);
    }
    if (paused && !modal) {
      cx.fillStyle = '#14183280';
      cx.fillRect(0, 0, 400, 424);
      box(109, 175, 182, 60, '#fff9df');
      text('Tap to resume', 200, 206, 26);
    }
  };
}

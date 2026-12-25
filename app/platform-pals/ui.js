import { createScene } from '../../lib/platform-pals-scene';
import * as G from '../../lib/platform-pals-game';
const {
  SLOTS: slots,
  LENGTH: len,
  shops: shop,
  crew,
  goals,
  pairs,
  money,
  names,
  routes,
} = G;
const src = Object.fromEntries(
  [
    ...Object.keys(G.venues),
    'map',
    ...shop.map((_, i) => 's' + i),
    ...names.map((_, i) => 'c' + i),
  ].map((id) => [id, '/platform-pals/' + id + '.webp']),
);
export function mount(root) {
  const $ = (s) => root.querySelector(s),
    canvas = $('canvas'),
    cx = canvas.getContext('2d'),
    dlg = $('dialog');
  cx.setTransform(2.25, 0, 0, 2.25, 0, 0);
  cx.imageSmoothingEnabled = false;
  const art = {};
  for (const [id, url] of Object.entries(src)) {
    art[id] = new Image();
    art[id].src = url;
  }
  const pic = (name, cl = '') =>
    '<img alt="" class="' + cl + '" src="' + src[name] + '">';
  const icons = {
    coin: '<circle cx="10" cy="10" r="8" fill="#ffb000"/><circle cx="10" cy="10" r="5.4" stroke="#fff085" fill="#ed8a07"/><path stroke="#ffdf52" d="M10 6v8m2-7H8v3h4v3H8"/>',
    heart:
      '<path fill="#fa355c" d="M10 18 2 10V5l3-3h3l2 3 2-3h3l3 3v5z"/><path stroke="#ffa9be" d="M4 8V6h3"/>',
    star: '<path fill="#ffbf13" d="m10 1 3 6 6 1-5 5 1 6-5-3-5 3 1-6-5-5 6-1z"/>',
    sun: '<path d="M1 10h18M10 1v18M3 3l14 14M3 17 17 3"/><circle fill="#ffc415" cx="10" cy="10" r="6"/>',
    rain: '<path fill="#97bcef" d="M2 12V8L6 6l2-4h5l2 5 3 1v4z"/><path stroke="#0688cf" d="m6 14-2 4m7-4-2 4m7-4-2 4"/>',
    lines:
      '<path stroke-width="2.5" d="M3 16 10 4l7 12H3"/><circle cx="3" cy="15" r="3" fill="#12d892"/><circle cx="10" cy="5" r="3" fill="#ff3559"/><circle cx="17" cy="15" r="3" fill="#b487ff"/>',
    shops:
      '<path fill="#fff5cb" d="M3 6h14v12H3z"/><path fill="#ba592a" d="M7 18v-6h6v6"/><path fill="#ed3838" d="M4 2h12l3 6v2H1V8z"/><path stroke="white" stroke-width="3" d="M8 3 7 9m5-6 1 6"/>',
    more: '<path fill="#71899b" d="M8 1h4l1 3 3-1 2 3-1 3 2 1-1 4-3 1-1 3H6l-1-3-3-1-1-4 2-1-1-3 2-3 3 1z"/><circle cx="10" cy="10" r="3.5" fill="#ffdd45"/>',
    sound:
      '<path fill="#64351f" d="M2 7H5l5-4v14l-5-4H2z"/><path fill="none" d="M13 6q4 4 0 8m3-11q6 7 0 14"/>',
    mute: '<path fill="#64351f" d="M2 7H5l5-4v14l-5-4H2z"/><path d="m13 7 6 6m0-6-6 6"/>',
    pause: '<path d="M6 4v12m8-12v12" stroke-width="4"/>',
    play: '<path fill="#402312" d="M5 3v14l11-7z"/>',
    check: '<rect x="2" y="2" width="16" height="16" fill="#fff7e5" rx="3"/>',
  };
  function ic(k) {
    return (
      '<svg aria-hidden="true" viewBox="-1 -1 22 22" stroke="#331c15" stroke-width="1.7" stroke-linejoin="round">' +
      icons[k] +
      '</svg>'
    );
  }
  $('#nav').innerHTML = ['lines', 'shops', 'staff', 'more']
    .map(
      (i) =>
        '<button data-act="' +
        i +
        '">' +
        (i === 'staff'
          ? '<span class="duo">' + pic('c0') + pic('c1') + '</span>'
          : ic(i)) +
        i +
        '</button>',
    )
    .join('');
  let saveOK = true,
    g,
    context,
    timer;
  try {
    g = G.restore(localStorage.getItem(G.KEY));
  } catch {
    saveOK = false;
  }
  g ??= G.fresh();
  const game = new G.Railway(g, (v, x, y, slot) => {
    if (slot == null) return x ? pop(x, y, v) : toast(v);
    const prev = fx.find((f) => f.slot === slot);
    const amount = Number(v.slice(2).replaceAll(',', ''));
    if (prev) {
      prev.amount += amount;
      prev.t = time;
      prev.v = '+' + money(prev.amount);
    } else
      fx.push({
        slot,
        x: slots[slot % 6][0],
        y: slots[slot % 6][1] - 34,
        v,
        amount,
        color: '#ffea58',
        t: time,
      });
  });
  const hit = [];
  let sim = g.sim,
    paused = game.live,
    modal = '',
    time = 0,
    sky = 0,
    wing = 0,
    fx = [],
    chosen = null,
    selected = 0,
    moveFrom = -1,
    preferred = -1;

  const live = () => game.live,
    con = () => game.event === 2,
    airport = () => game.venue === 'airport',
    target = () => game.target,
    weather = () => G.events[game.event][0],
    stars = () => game.stars,
    loadDay = () => game.demand,
    nextGoal = () => game.nextGoal(),
    countState = (s) => game.count(s),
    has = (i) => game.has(i),
    active = (i, list = g.plots) => G.active(i, list);
  function save() {
    try {
      localStorage.setItem(G.KEY, JSON.stringify(g));
      saveOK = true;
    } catch {
      saveOK = false;
    }
  }
  function tone(hz = 600, d = 0.07, offset = 0) {
    if (!g.sound || !window.AudioContext) return;
    try {
      const c = (context ??= new AudioContext());
      if (c.state === 'suspended') c.resume();
      const o = c.createOscillator(),
        a = c.createGain(),
        t = c.currentTime + offset;
      o.type = 'triangle';
      o.frequency.value = hz;
      a.gain.setValueAtTime(0.045, t);
      a.gain.exponentialRampToValueAtTime(0.00001, t + d);
      o.connect(a).connect(c.destination);
      o.start(t);
      o.stop(t + d);
    } catch {}
  }
  function toast(v) {
    clearTimeout(timer);
    $('#toast').textContent = v;
    timer = setTimeout(() => ($('#toast').textContent = ''), 2350);
  }
  function pop(x, y, v, color = '#ffea58') {
    fx.push({ x, y, v, color, t: time });
  }
  const paint = createScene(cx, art);
  function draw() {
    paint({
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
    });
  }
  function expr(id, value) {
    const el = $(id);
    if (el._v !== value) {
      el.innerHTML = value;
      el._v = value;
      const label = {
        '#cash': 'Accounts',
        '#day': 'Forecast',
        '#hearts': 'Staff and hearts',
        '#main': '',
        '#status': '',
      }[id];
      if (label !== undefined)
        el.setAttribute('aria-label', (label + ' ' + el.textContent).trim());
    }
  }
  function timeLabel() {
    const m = Math.min(
      1439,
      Math.floor(
        (game.evening ? 18 : 6) * 60 +
          (sim.t / len) * (game.evening ? 359 : 1020),
      ),
    );
    return (
      String(Math.floor(m / 60)).padStart(2, '0') +
      ':' +
      String(m % 60).padStart(2, '0')
    );
  }
  function ui() {
    expr('#cash', ic('coin') + (game.free ? '∞' : money(g.cash)));
    expr(
      '#day',
      ic(game.event === 4 ? 'rain' : 'sun') +
        ' Y' +
        game.year +
        ' · ' +
        (1 + ((g.day - 1) % 4)),
    );
    expr('#hearts', ic('heart') + (game.free ? '∞' : g.hearts));
    expr(
      '#stars',
      ic('star').repeat(stars()) +
        ic('star')
          .replace('#ffbf13', '#ead9bf')
          .repeat(5 - stars()),
    );
    const j = nextGoal(),
      objective = goals[j] || ['Five-star railway', 0],
      building = chosen !== null || moveFrom >= 0;
    const pending = game.request && !g.stamps.includes(game.year) && g.day > 1;
    expr(
      '#quest',
      ic('check') +
        (live()
          ? 'Carry ' + target() + ' riders'
          : pending
            ? game.request[1]
            : objective[0]),
    );
    expr(
      '#reward',
      live()
        ? '+$100'
        : pending
          ? 'Stamp +$500'
          : j < 0
            ? '★'
            : '+' + objective[1] + ' hearts',
    );
    expr('#clockBtn', live() ? ic(paused ? 'play' : 'pause') : '?');
    $('#stars').setAttribute('aria-label', stars() + ' stars · station rating');
    $('#mission').setAttribute(
      'aria-label',
      $('#quest').textContent + ' ' + $('#reward').textContent,
    );
    $('#audio').setAttribute('aria-pressed', String(g.sound));
    $('#clockBtn').setAttribute(
      'aria-label',
      live() ? (paused ? 'Resume' : 'Pause') : 'Help',
    );
    expr('#speed', g.speed + '×');
    expr('#audio', ic(g.sound ? 'sound' : 'mute'));
    let label,
      op,
      desc,
      sop,
      green = false;
    if (live()) {
      const extra = game.extraTrain;
      label = paused
        ? 'Resume'
        : sim.fault > sim.t
          ? 'Repair now'
          : sim.t < sim.boost
            ? 'Fast lane  ' + Math.ceil(sim.boost - sim.t) + 's'
            : sim.t < sim.ready
              ? 'Ready in ' + Math.ceil(sim.ready - sim.t) + 's'
              : extra
                ? 'Run extra train'
                : 'Open extra gate';
      op = paused ? 'pause' : 'rush';
      desc =
        timeLabel() +
        '  ·  ' +
        countState('gate') +
        ' at gates  ·  ' +
        sim.lost +
        ' late';
      sop = 'accounts';
      green = !paused && sim.t < sim.boost;
    } else if (building) {
      const list = [...g.plots];
      if (chosen !== null) list[selected] = chosen;
      const pair = pairs.findIndex((p, i) => active(i, list) && !active(i));
      label =
        chosen !== null
          ? 'Build ' + shop[chosen][0] + '  ' + money(game.price(chosen))
          : 'Cancel move';
      op = chosen !== null ? 'build' : 'cancel';
      desc =
        '× Cancel   ·   ' +
        (pair >= 0 ? pairs[pair][2] + '!' : 'Tap another plot');
      sop = 'cancel';
      green = chosen !== null;
    } else {
      label = con()
        ? 'Start Marsey Con'
        : airport()
          ? 'Welcome first flight'
          : 'Start rush hour';
      op = 'start';
      desc =
        g.day === 1 && !has(1) && g.plots[1] === -1 && g.plots[0] === 0
          ? 'Tap + beside toast to build Kopi'
          : loadDay() +
            ' riders  ·  Goal ' +
            Math.ceil(loadDay() * 0.76) +
            '  ·  Forecast';
      sop = g.day === 1 && !has(1) && g.plots[1] === -1 ? 'kopi' : 'forecast';
    }
    $('#wing').hidden = !game.wing;
    $('#wing').textContent = wing ? 'B → A' : 'A → B';
    $('#main').classList.toggle('green', green);
    expr('#main', label);
    $('#main').dataset.act = op;
    expr('#status', desc);
    $('#status').dataset.act = sop;
  }
  function cancel() {
    chosen = null;
    moveFrom = -1;
  }
  function close() {
    dlg.close();
    modal = '';
  }
  function plan(i) {
    if (live()) return;
    close();
    cancel();
    chosen = i;
    const available = g.plots
      .map((s, j) => (s < 0 ? j : -1))
      .filter((j) => j >= 0);
    if (!available.length) {
      cancel();
      toast('Sell or move a shop to free a plot');
      return;
    }
    selected = available.includes(preferred)
      ? preferred
      : (available.find((j) => {
          const list = [...g.plots];
          list[j] = i;
          return pairs.some((p, k) => active(k, list) && !active(k));
        }) ?? available[0]);
    wing = selected >= 6 ? 6 : 0;
    tone();
    ui();
  }
  function btn(label, act, off = false, cl = 'tab') {
    return (
      '<button class="' +
      cl +
      '" data-act="' +
      act +
      '" ' +
      (off ? 'disabled' : '') +
      '>' +
      label +
      '</button>'
    );
  }
  function big(label, act, off = false) {
    return btn(label, act, off, 'action');
  }
  function row(name, sub, right = '', image = '', on = false) {
    return (
      '<div class="entry ' +
      (on ? 'on' : '') +
      '">' +
      image +
      '<div class="grow"><b>' +
      name +
      '</b><small>' +
      sub +
      '</small></div>' +
      right +
      '</div>'
    );
  }

  const titles = {
    stamps: 'Stamp book',
    shops: 'Shops & amenities',
    lot: 'Manage plot',
    layout: 'Pick a destination',
    staff: 'Station crew',
    lines: 'Rail network',
    gates: 'Train service',
    forecast: 'Shift forecast',
    book: 'Set book',
    quest: 'Dora’s goals',
    rating: 'Station rating',
    accounts: 'Station accounts',
    report: 'Shift report',
    more: 'Platform Pals',
    final: '15-year review',
    scenarios: 'New game',
    confirm: 'Start over?',
    help: 'How to play',
    rider: 'Commuter',
  };
  const request = () => {
    if (!game.request) return '';
    const [who, title, d] = game.request,
      done = g.stamps.includes(game.year);
    return row(
      names[who] + ' · ' + title,
      d + ' ' + (done ? 'Stamp earned!' : 'Earn a stamp and $500 this year.'),
      '',
      pic('c' + who),
      done,
    );
  };
  const cash = () => (game.free ? '∞' : money(g.cash));
  const safe = (t) =>
    String(t)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  const plotName = (i) => (i < 6 ? 'A' : 'B') + ((i % 6) + 1);
  const tip = () => {
    if (sim.max >= 8) {
      if (g.levels[1] < 5)
        return 'The gates backed up. Train Enzo to cut the delay.';
      if (!has(7)) return 'Install a fan for faster gates.';
      if (g.gate < 5) return 'Upgrade the gates under Lines → Trains & gates.';
      return 'Use the extra gate as the first wave builds up.';
    }
    if (sim.lost > 2)
      return g.car < 5
        ? 'Add carriages to shorten platform waits.'
        : g.service !== 2
          ? 'Run the express to shorten platform waits.'
          : 'Give riders time to wait with a bench.';
    return 'Nice flow! Check the next forecast before you build.';
  };
  const contest = () => {
    const c = game.contest;
    const goal = [
      c.limit + ' riders',
      money(c.limit) + ' in sales',
      c.limit + ' hearts',
      'Carry the target with a queue of ' + c.limit + ' or fewer',
    ][c.index];
    return row(
      c.title + ' · $150',
      'Beat ' + c.rival + ' · ' + goal,
      '',
      pic('c' + [13, 14, 6, 7][c.index]),
      g.phase === 'report' && c.won,
    );
  };
  const figures = () =>
    row(
      'Tickets · ' + money(sim.fares),
      'Shop sales ' +
        money(sim.sales) +
        ' · Costs ' +
        money(g.phase === 'report' ? sim.expense : game.expense),
    ) +
    row(
      'Boarded ' + sim.boarded + ' / ' + sim.count,
      sim.lost + ' late · Peak queue ' + sim.max + ' · ' + sim.hearts + ' ♥',
    );
  let rider = null,
    book = 0,
    scenario = 0;
  function show(m) {
    const keep = modal === m ? dlg.scrollTop : 0,
      lock = live(),
      fixed = ['report', 'final'].includes(m);
    let s = '';
    const tabs = (...items) => '<div class="tabs">' + items.join('') + '</div>';
    dlg.dataset.panel = m;
    $('#title').textContent = titles[m];
    $('#close').hidden = fixed;
    modal = m;
    switch (m) {
      case 'shops': {
        s = tabs(
          btn('Set book', 'book'),
          btn('My plots', 'layout'),
          btn(
            game.wing ? 'Two wings' : 'Wing B · ' + money(game.wingCost),
            'wing',
            game.wing || lock || g.cash < game.wingCost,
          ),
        );
        s +=
          '<p>' +
          cash() +
          ' available · ' +
          (lock
            ? 'Check sales now. Build between shifts.'
            : preferred >= 0
              ? 'Choosing for plot ' + plotName(preferred)
              : 'Tap a shop to preview its placement. Pair neighbouring plots to find sets.') +
          '</p>';
        const order = shop
          .map((_, i) => i)
          .sort((a, b) => Number(has(a)) - Number(has(b)));
        for (const i of order) {
          const [n, , price, d] = shop[i],
            owned = has(i),
            j = g.plots.indexOf(i);
          s += row(
            n + (owned ? ' · ' + plotName(j) : ''),
            (price ? money(price) + ' per sale. ' : '') + d,
            owned
              ? btn('View', 'lot:' + j)
              : btn(
                  money(game.price(i)),
                  'plan:' + i,
                  lock || !has(-1) || g.cash < game.price(i),
                ),
            pic('s' + i),
            owned,
          );
        }
        break;
      }
      case 'layout':
        s =
          '<p>' +
          (moveFrom >= 0
            ? 'Swap ' + plotName(moveFrom) + ' with another plot.'
            : 'Manage a shop or choose an empty plot.') +
          '</p>' +
          g.plots
            .map((n, i) =>
              btn(
                plotName(i) + ' · ' + (n < 0 ? 'Empty' : shop[n][0]),
                'tap:' + i,
                moveFrom === i || (n < 0 && lock),
                'entry',
              ),
            )
            .join('');
        break;
      case 'lot': {
        const i = g.plots[selected],
          p = G.findSet(g.plots, selected),
          [name, , base, d] = shop[i],
          price = 130 * 2 ** g.up[i];
        s =
          '<div class="center">' +
          pic('s' + i, 'hero') +
          '<h2>' +
          name +
          ' · ' +
          plotName(selected) +
          '</h2><p>' +
          d +
          '</p></div>';
        s += row(
          p < 0 ? 'No set' : pairs[p][2],
          p < 0
            ? 'Try swapping its neighbour, ' + plotName(selected ^ 1) + '.'
            : pairs[p][3],
          btn('Set book', 'book'),
          ' ',
          p >= 0,
        );
        if (base)
          s += row(
            'Level ' + (g.up[i] + 1),
            lock
              ? money(sim.till[i]) + ' sold so far'
              : 'Add 28% of base sales per upgrade.',
            btn(
              g.up[i] === 4 ? 'Max' : money(price),
              'upgrade:' + i,
              lock || g.up[i] === 4 || g.cash < price,
            ),
          );
        s += tabs(
          btn('Move / swap', 'move', lock),
          btn('Sell · ' + money(Math.floor(game.price(i) * 0.7)), 'sell', lock),
        );
        break;
      }
      case 'staff':
        s =
          '<p>' +
          g.hearts +
          ' ♥ · ' +
          cash() +
          ' · Passengers give hearts each time a train leaves. Train your crew up to level 5.</p>';
        crew.forEach(([n, job, id, price, d], i) => {
          const lv = g.levels[i];
          s += row(
            n + (lv ? ' · Lv ' + lv : ''),
            job + ' · ' + d,
            lv
              ? btn(
                  lv === 5 ? 'Max' : lv * 10 + ' ♥',
                  'train:' + i,
                  lock || lv === 5 || g.hearts < lv * 10,
                )
              : btn(
                  'Hire ' + money(price),
                  'hire:' + i,
                  lock || g.cash < price,
                ),
            pic('c' + id),
            lv > 0,
          );
        });
        break;
      case 'lines':
        s =
          tabs(btn('Trains & gates', 'gates'), btn('Forecast', 'forecast')) +
          pic('map', 'map') +
          '<p>' +
          cash() +
          ' · ' +
          g.riders +
          ' riders so far. Each line brings more passengers and adds $1 per ticket.</p>';
        routes.forEach(
          ([name, d, c, r], i) =>
            (s += row(
              name,
              d + (i < g.line ? '' : ' · Needs ' + r + ' riders'),
              i < g.line
                ? '✓'
                : btn(
                    money(c),
                    'line:' + i,
                    lock || i !== g.line || g.cash < c || g.riders < r,
                  ),
              '',
              i < g.line,
            )),
        );
        s +=
          '<h2>Home station</h2><p>Take your layout to any connected station. Marsey Con shifts always run at Marsey Bay.</p>' +
          tabs(
            ...Object.entries(G.venues).map(([v, name], i) =>
              btn(
                name,
                'venue:' + i,
                lock || !game.canVisit(v),
                'tab' + (v === g.venue ? ' chosen' : ''),
              ),
            ),
          );
        break;
      case 'gates':
        s =
          '<p>' +
          cash() +
          ' · ' +
          game.capacity +
          ' seats every ' +
          game.interval.toFixed(1) +
          's · ' +
          game.patience +
          's patience</p>';
        for (const [k, name, base, desc] of [
          ['gate', 'Gates', 225, 'Shorter queues'],
          ['car', 'Carriages', 180, 'Two more seats'],
        ]) {
          const price = base * 2 ** g[k];
          s += row(
            name + ' · Lv ' + (1 + g[k]),
            desc,
            btn(
              g[k] === 5 ? 'Max' : money(price),
              k,
              lock || g[k] === 5 || g.cash < price,
            ),
          );
        }
        s +=
          '<h2>Timetable</h2>' +
          ['Local · $12', 'Regular · $30', 'Express · $58']
            .map((name, i) =>
              row(
                name,
                [
                  'Two extra seats, fewer trains',
                  'Balanced service',
                  'A faster turnaround',
                ][i],
                btn(
                  i === g.service ? 'Active' : 'Set',
                  'service:' + i,
                  lock || i === g.service,
                ),
                '',
                i === g.service,
              ),
            )
            .join('') +
          btn('Network map', 'lines', false, 'entry');
        break;
      case 'book':
        s =
          tabs(
            btn('All 60', 'filter:0'),
            btn('Found ' + Object.keys(g.found).length, 'filter:1'),
            btn('Active', 'filter:2'),
          ) +
          '<p>Pair 1 + 2, 3 + 4 or 5 + 6 within a wing. Sales sets gain another 10% after 4 and 10 shifts together.</p>';
        pairs.forEach(([a, b, name, d, clue], i) => {
          const seen = i in g.found,
            on = active(i);
          if ((book === 1 && !seen) || (book === 2 && !on)) return;
          s += seen
            ? row(
                name,
                shop[a][0] +
                  ' + ' +
                  shop[b][0] +
                  ' · ' +
                  d +
                  ' · ' +
                  g.found[i] +
                  ' shifts',
                on ? '♥' : '',
                pic('s' + a),
                on,
              )
            : row('#' + (i + 1) + ' · ???', clue);
        });
        if (book && !s.includes('class="entry'))
          s += '<p>No sets here yet. Try putting Kopi beside Kaya Toast.</p>';
        break;
      case 'forecast':
        s =
          request() +
          row(
            'Year ' + game.year + ' · Shift ' + (((g.day - 1) % 4) + 1),
            G.scenarios[g.mode][0] + ' · ' + G.venues[game.venue],
          ) +
          row(
            weather(),
            G.events[game.event][1],
            '',
            pic(con() ? 'c6' : 'c0'),
            true,
          ) +
          row(
            game.demand + ' expected',
            'Carry ' +
              target() +
              ' for a $100 bonus. ' +
              game.capacity +
              ' seats every ' +
              game.interval.toFixed(1) +
              ' seconds.',
          ) +
          contest() +
          tabs(btn('Train service', 'gates'), btn('Shops', 'shops'));
        break;
      case 'stamps':
        s =
          '<p>Every stamp adds 300 points to your final review. You get four shifts to fulfil each request.</p>' +
          G.requests
            .map(([who, title, d], i) =>
              row(
                'Year ' + (i + 1) + ' · ' + title,
                d,
                g.stamps.includes(i + 1) ? '✓' : game.year > i + 1 ? '×' : '',
                pic('c' + who),
                g.stamps.includes(i + 1),
              ),
            )
            .join('');
        break;
      case 'rating':
        s =
          '<div class="center">' +
          pic('c1', 'hero') +
          '<h2>' +
          stars() +
          ' / 5 stars</h2><p>' +
          g.score +
          ' reputation · Each rider adds one point.</p></div>' +
          [28, 150, 430, 1100]
            .map((n, i) =>
              row(
                i + 2 + ' stars',
                n + ' reputation',
                g.score >= n ? '✓' : '',
                '',
                g.score >= n,
              ),
            )
            .join('') +
          row(
            g.awards + ' awards · ' + g.line + ' lines',
            'Best shift ' + g.peak + ' · Current score ' + game.finalScore,
          );
        break;
      case 'quest':
        s =
          request() +
          btn(
            'Stamp book · ' + g.stamps.length + '/15',
            'stamps',
            false,
            'entry',
          ) +
          goals
            .map(([n, r], i) =>
              row(
                n,
                '+' + r + ' hearts',
                g.claimed.includes(i) ? '✓' : '',
                '',
                g.claimed.includes(i),
              ),
            )
            .join('');
        break;
      case 'accounts':
        s =
          row(
            cash() + ' in the till',
            money(g.net) +
              ' operating profit · ' +
              g.riders +
              ' carried · ' +
              g.lost +
              ' late',
          ) +
          (lock ? figures() : '') +
          row(
            'Running costs · ' + money(game.expense),
            'Timetable, $5 per employee and ' +
              money(g.mode === 1 ? 12 : 6) +
              ' per occupied plot. Repairs cost up to $30.',
          );
        if (lock)
          s += sim.till
            .map((n, i) => (n ? row(shop[i][0], money(n)) : ''))
            .join('');
        s += g.records
          .map((t) => '<div class="box">' + safe(t) + '</div>')
          .join('');
        break;
      case 'report': {
        const profit =
          sim.sales + sim.fares + sim.bonus + sim.award - sim.expense;
        s =
          '<div class="center">' +
          pic(sim.won ? 'c0' : 'c1', 'hero') +
          '<h2>' +
          sim.boarded +
          ' / ' +
          target() +
          ' · ' +
          (sim.won ? 'Target met!' : 'Nearly there') +
          '</h2><p>' +
          tip() +
          '</p></div>' +
          figures() +
          row(
            'Net ' + money(profit),
            (sim.stamp ? 'Stamp earned! Bonuses ' : 'Target bonus ') +
              money(sim.bonus) +
              ' · Award ' +
              money(sim.award),
            cash(),
            '',
            profit > 0,
          ) +
          contest() +
          (sim.stamp || g.day % 4 === 0 ? request() : '') +
          big(
            g.day === G.DAYS && !game.free ? 'Final review' : 'Next shift',
            'next',
          );
        s += sim.till
          .map((n, i) => (n ? row(shop[i][0], money(n), '', pic('s' + i)) : ''))
          .join('');
        break;
      }
      case 'final':
        s =
          '<div class="center">' +
          pic('c0', 'hero') +
          pic('c1', 'hero') +
          '<h2>' +
          g.grade +
          ' points · ' +
          (g.grade >= 13000
            ? 'Railway legend'
            : g.grade >= 8000
              ? 'City favourite'
              : 'Station pioneer') +
          '</h2></div>' +
          row(
            g.riders + ' riders · ' + g.line + ' lines',
            g.stamps.length +
              (g.stamps.length === 1 ? ' stamp · ' : ' stamps · ') +
              g.awards +
              ' awards · ' +
              Object.keys(g.found).length +
              ' sets · ' +
              stars() +
              ' stars · ' +
              money(g.net) +
              ' profit',
          ) +
          '<p>New Game+ carries your set book into another scenario with 50 hearts and an extra ' +
          money(Math.min(2000, Math.floor(g.grade / 10))) +
          '.</p>' +
          big('Continue into year 16', 'next') +
          btn('New Game+', 'scenarios', false, 'entry');
        break;

      case 'more':
        s =
          row(
            'Year ' +
              game.year +
              (g.grade
                ? ' · ' + g.grade + ' points'
                : ' · ' + (game.free ? 'Sandbox' : '15-year campaign')),
            G.scenarios[g.mode][0],
            '',
            pic('c0'),
          ) +
          [
            'How to play',
            'Trains & gates',
            'Set book',
            'Stamp book',
            'Objectives',
            'Accounts',
            'Station rating',
            'Forecast',
            g.grade ? 'New Game+' : 'New game · 8 scenarios',
          ]
            .map((n, i) =>
              btn(
                n,
                [
                  'help',
                  'gates',
                  'book',
                  'stamps',
                  'quest',
                  'accounts',
                  'rating',
                  'forecast',
                  'scenarios',
                ][i],
                false,
                'entry',
              ),
            )
            .join('') +
          '<small>' +
          (saveOK
            ? 'Saved automatically on this device.'
            : 'Storage unavailable. Keep this page open.') +
          '</small><a class="entry" href="/">← Back to the arcade</a>';
        break;
      case 'scenarios':
        s = G.scenarios
          .map(([n, d], i) =>
            row(
              n,
              d,
              btn('Pick', 'pick:' + i),
              pic('c' + [0, 3, 5, 14, 1, 6, 4, 7][i]),
              g.mode === i,
            ),
          )
          .join('');
        break;
      case 'confirm':
        s =
          row(G.scenarios[scenario][0], G.scenarios[scenario][1]) +
          '<p>This replaces your current station on this device.' +
          (g.grade
            ? ' You keep your set book and receive a starting bonus.'
            : '') +
          '</p>' +
          big('Keep my station', 'close') +
          btn('Replace save and start', 'reset', false, 'entry');
        break;
      case 'help':
        s =
          row(
            '1 · Pair your shops',
            'Tap + beside Kaya Toast, then Build Kopi. A heart marks a set. Use Move / swap to rearrange shops for free.',
            '',
            pic('s1'),
          ) +
          row(
            '2 · Carry commuters',
            'Start rush hour. Tap the red button to clear a queue, call a train or repair a fault. A red ! means someone is losing patience. Tap them to hear why.',
            '',
            pic('c1'),
          ) +
          row(
            '3 · Grow the network',
            'Check the forecast, train your crew, upgrade gates and connect all six lines. Four shifts make a year. After 15 years you can keep playing or start New Game+.',
            '',
            pic('c0'),
          ) +
          '<p>Space starts a shift or helps out. P pauses. Escape closes a panel. Opening a menu stops time.</p>' +
          btn('Choose a scenario', 'scenarios', false, 'entry');
        break;
      case 'rider': {
        const p = rider;
        const mood =
          p.state === 'board'
            ? 'Made it!'
            : p.age > p.limit * 0.72
              ? 'Hurry, my train!'
              : p.state === 'shop'
                ? 'I’ll try ' + shop[g.plots[p.slot]][0] + '.'
                : p.state === 'gate'
                  ? 'Is there another gate?'
                  : p.state === 'platform'
                    ? 'Next train, please!'
                    : [
                        'First stop, breakfast!',
                        'I hope there’s a seat.',
                        'Let’s go shopping!',
                        'Off to see my friends.',
                      ][p.kind % 4];
        s = row(names[p.kind], mood, '', pic('c' + p.kind), true);
        if (p.state)
          s += row(
            p.state === 'board'
              ? 'Boarded'
              : Math.max(0, Math.ceil(p.limit - p.age)) + 's of patience left',
            money(p.spent) +
              ' spent · ' +
              (p.slot < 0
                ? 'Straight to the train'
                : 'Visiting plot ' + plotName(p.slot)),
          );
        break;
      }
    }
    $('#inside').innerHTML = s;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = keep;
  }
  function dismiss() {
    if (['report', 'final'].includes(g.phase)) show(g.phase);
    else close();
  }
  function tapPlot(i) {
    if (chosen !== null) {
      if (g.plots[i] >= 0) return toast('Choose a plot marked +');
      selected = i;
      tone();
      return;
    }
    if (moveFrom >= 0) {
      game.plan('swap', moveFrom, i);
      cancel();
      tone();
      return;
    }
    selected = preferred = i;
    if (g.plots[i] >= 0) show('lot');
    else if (!live()) {
      if (g.plots[i ^ 1] === 0 && !has(1) && g.cash >= game.price(1)) plan(1);
      else show('shops');
    }
  }
  function canvasTap(e) {
    if (paused) {
      paused = false;
      ui();
      return;
    }
    const r = canvas.getBoundingClientRect(),
      x = ((e.clientX - r.left) * 400) / r.width,
      y = ((e.clientY - r.top) * 424) / r.height;
    const i = slots.findIndex(
      ([a, b], k) =>
        wing + k < g.plots.length &&
        Math.abs(x - a) < 32 &&
        y > b - 59 &&
        y < b + 8,
    );
    const h = hit
      .slice()
      .reverse()
      .find(
        (o) =>
          Math.abs(o.x - x) < Math.max(15, o.h * 0.45) &&
          y >= o.y - o.h &&
          y < o.y + 4,
      );
    if (i >= 0 && (!live() || !h)) tapPlot(i + wing);
    else if (h) {
      rider = h.p;
      show(rider.kind < 2 ? 'staff' : 'rider');
    } else if (live() && y > 165 && y < 225) game.assist();
    else if (!live() && chosen === null && moveFrom < 0)
      show(y < 105 ? 'lines' : 'help');
    save();
    ui();
  }
  function command(a, i) {
    switch (a) {
      case 'close':
        dismiss();
        break;
      case 'pause':
        if (!live()) show('help');
        else paused = !paused;
        break;
      case 'speed':
        g.speed = g.speed === 4 ? 1 : g.speed * 2;
        break;
      case 'audio':
        g.sound = !g.sound;
        if (g.sound) tone();
        break;
      case 'start':
        if (game.start()) {
          sim = g.sim;
          paused = false;
          carry = 0;
          tone(420);
          toast(G.events[game.event][1]);
        }
        break;
      case 'rush':
        if (game.assist()) tone(780);
        break;
      case 'next':
        game.next();
        close();
        sim = g.sim;
        fx = [];
        toast('');
        if (g.phase === 'final') show('final');
        break;
      case 'pick':
        scenario = i;
        show('confirm');
        break;
      case 'reset':
        g = game.newPlus(scenario) ?? {
          ...G.fresh(scenario),
          sound: g.sound,
          speed: g.speed,
        };
        game.g = g;
        sim = g.sim;
        book = 0;
        paused = false;
        close();
        cancel();
        fx = [];
        wing = 0;
        toast(G.scenarios[g.mode][0]);
        break;
      case 'kopi':
        if (g.cash >= game.price(1) && has(-1) && !has(1)) plan(1);
        else show('shops');
        break;
      case 'plan':
        plan(i);
        break;
      case 'tap':
        close();
        wing = i >= 6 ? 6 : 0;
        tapPlot(i);
        break;
      case 'lot':
        selected = i;
        wing = i >= 6 ? 6 : 0;
        show('lot');
        break;
      case 'cancel':
        cancel();
        break;
      case 'move':
        moveFrom = selected;
        close();
        toast('Tap a plot or use Shops to swap');
        break;
      case 'build':
        if (chosen !== null && game.plan('build', chosen, selected)) {
          pop(...slots[selected % 6], shop[chosen][0]);
          tone(710);
          cancel();
        }
        break;
      case 'switch':
        wing = wing ? 0 : 6;
        if (chosen !== null) {
          const k = g.plots.indexOf(-1, wing);
          if (k >= wing && k < wing + 6) selected = k;
          else {
            cancel();
            toast('No vacant plots here');
          }
        }
        break;
      case 'filter':
        book = i;
        show('book');
        break;
      case 'sell':
      case 'upgrade':
      case 'gate':
      case 'car':
      case 'train':
      case 'hire':
      case 'line':
      case 'venue':
      case 'service':
      case 'wing':
        if (game.plan(a, a === 'sell' ? selected : (i ?? 0))) {
          tone();
          if (a === 'wing') {
            wing = 6;
            close();
            toast('Wing B is open!');
          } else if (a === 'line') {
            close();
            toast(routes[i][0] + ' open!');
          } else if (a === 'venue' || a === 'sell') close();
          else show(modal);
        }
        break;
      case 'quest':
        show(live() ? 'forecast' : 'quest');
        break;
      default:
        show(a);
    }
  }
  function click(e) {
    if (e.target === dlg) {
      const r = dlg.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dismiss();
      return;
    }
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    if (e.detail > 0) b.blur();
    const [a, v] = b.dataset.act.split(':');
    if (!modal) {
      preferred = -1;
      if (a === 'shops' && moveFrom >= 0) {
        show('layout');
        return;
      }
      if (!['build', 'cancel', 'switch', 'speed', 'audio'].includes(a))
        cancel();
    }
    command(a, v === undefined ? undefined : Number(v));
    save();
    ui();
  }
  function keyboard(e) {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || modal) return;
    if (e.key === 'Escape') {
      cancel();
      ui();
      return;
    }
    if (e.key.toLowerCase() === 'p') command('pause');
    else if (
      e.code === 'Space' &&
      !(
        e.target.closest('button,a') &&
        e.target.matches(':focus-visible') &&
        e.target !== $('#main')
      )
    )
      command($('#main').dataset.act);
    else return;
    e.preventDefault();
    save();
    ui();
  }
  function hidden() {
    if (document.hidden) {
      if (live()) paused = true;
      save();
      ui();
    }
  }
  let frameTime = performance.now(),
    carry = 0,
    frameId,
    disposed = false;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.2, (now - frameTime) / 1000));
    frameTime = now;
    if (!document.hidden && !modal && !paused) {
      sky += dt;
      time += dt * (live() ? Math.min(1.7, g.speed) : 1);
      if (live()) {
        carry += dt * g.speed;
        while (carry >= 0.04 && live()) {
          game.tick();
          carry -= 0.04;
        }
        if (!live()) {
          save();
          show('report');
          tone(sim.won ? 740 : 320, 0.14);
        }
        ui();
      }
      draw();
    } else if (paused && !modal) draw();
    frameId = requestAnimationFrame(frame);
  }
  const controller = new AbortController();
  const listen = (el, name, fn) =>
    el.addEventListener(name, fn, { signal: controller.signal });
  listen(canvas, 'click', canvasTap);
  listen(root, 'click', click);
  listen(dlg, 'cancel', (e) => {
    e.preventDefault();
    dismiss();
  });
  listen(document, 'keydown', keyboard);
  listen(document, 'visibilitychange', hidden);
  listen(window, 'pagehide', save);
  const autosave = setInterval(() => {
    if (live() && !paused && !modal) save();
  }, 2000);
  ui();
  if (g.phase === 'report' || g.phase === 'final') show(g.phase);
  void Promise.all([
    document.fonts.ready,
    ...Object.values(art).map((a) => a.decode().catch(() => {})),
  ]).then(() => {
    if (!disposed) draw();
  });
  frameId = requestAnimationFrame(frame);
  return () => {
    disposed = true;
    controller.abort();
    cancelAnimationFrame(frameId);
    clearInterval(autosave);
    clearTimeout(timer);
    context?.close();
    dlg.close();
    save();
  };
}

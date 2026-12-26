// Slipper Squad's server: hands out code words, and keeps one small room per code word.
import { DurableObject } from 'cloudflare:workers';
import ROOM from '../public/room.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const roomOf = (env, code) => env.ROOMS.get(env.ROOMS.idFromName(code), { locationHint: 'apac-se' });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/new' && request.method === 'POST') {
      const { success } = await env.NEW_GAMES.limit({ key: request.headers.get('cf-connecting-ip') || 'local' });
      if (!success) return json({ error: 'slow down' }, 429);
      for (let i = 0; i < 6; i++) {
        const code = ROOM.word();
        if (await roomOf(env, code).free()) return json({ code });
      }
      return json({ error: 'busy' }, 503);
    }
    if (url.pathname.startsWith('/ws/')) {
      const code = ROOM.tidy(url.pathname.slice(4));
      if (!code) return new Response('No such code word', { status: 404 });
      if (request.headers.get('upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      // only this site's own pages may open a room
      if (request.headers.get('origin') !== url.origin) return new Response('Wrong site', { status: 403 });
      return roomOf(env, code).fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};

const IDLE = 10 * 60 * 1000; // a room nobody touches closes itself, so it stops costing
const RATE = 60; // messages a second from one phone before it is cut off

export class SquadRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.links = new Map();
    this.next = 1;
    this.timer = null;
    this.touched = Date.now();
    this.room = null;
  }

  // true when the code word is unused; reserving it stops two hosts getting the same one
  free() {
    if (this.links.size || Date.now() < (this.held || 0)) return false;
    this.held = Date.now() + 60000;
    return true;
  }

  async fetch(request) {
    const code = ROOM.tidy(new URL(request.url).pathname.slice(4));
    const [client, server] = Object.values(new WebSocketPair());
    server.binaryType = 'arraybuffer'; // newer runtimes hand over Blobs otherwise
    server.accept({ allowHalfOpen: false });
    this.room ??= new ROOM.Room(code, (id, m) => this.send(id, JSON.stringify(m)));
    const id = this.next++;
    this.links.set(id, { ws: server, n: 0, at: Date.now() });
    if (!this.room.join(id)) {
      this.links.delete(id);
      server.send(JSON.stringify({ t: 'bye', why: 'full' }));
      server.close(1013, 'full');
      return new Response(null, { status: 101, webSocket: client });
    }
    const gone = () => { if (this.links.delete(id)) { this.room.leave(id); this.run(); } };
    server.addEventListener('message', e => this.hear(id, e.data));
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
    this.touched = Date.now();
    this.run();
    return new Response(null, { status: 101, webSocket: client });
  }

  send(id, data) {
    try { this.links.get(id)?.ws.send(data); } catch { /* the close event tidies up */ }
  }

  hear(id, data) {
    const l = this.links.get(id);
    if (!l) return;
    const t = Date.now();
    if (t - l.at > 1000) { l.at = t; l.n = 0; }
    if (++l.n > RATE) { l.ws.close(1008, 'too fast'); this.links.delete(id); this.room.leave(id); return; }
    if (typeof data !== 'string') {
      if (data.byteLength !== 8) return;
      const a = Array.from(new Int16Array(data));
      if (a[1] || a[2] !== l.j || a[3] !== l.s) { this.touched = t; l.j = a[2]; l.s = a[3]; }
      this.room.input(id, a);
      return;
    }
    if (data.length > 200) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (Number.isFinite(m.ping)) return this.send(id, JSON.stringify({ t: 'pong', ping: m.ping }));
    this.touched = t;
    if (Number.isInteger(m.seat)) this.room.seat(id, m.seat);
    if (m.go) this.room.start(id);
    this.run();
  }

  // the clock runs only while somebody is connected: 30 ticks a second in a game, one a second in the lobby
  run() {
    const playing = !!this.room?.w && this.room.w.state < 2, want = this.links.size ? (playing ? 1000 / 60 : 1000) : 0;
    if (this.pace === want) return;
    clearInterval(this.timer);
    this.pace = want;
    this.last = Date.now();
    this.owed = 0;
    if (want) this.timer = setInterval(() => this.beat(), want);
  }

  beat() {
    const t = Date.now();
    if (t - this.touched > IDLE) {
      for (const [id, l] of this.links) { this.send(id, JSON.stringify({ t: 'bye', why: 'idle' })); l.ws.close(1000, 'idle'); this.room.leave(id); }
      this.links.clear();
      return this.run();
    }
    if (!this.room.w || this.room.w.state > 1) return this.run();
    this.owed = Math.min(6, this.owed + (t - this.last) * 30 / 1000);
    this.last = t;
    while (this.owed >= 1) {
      this.owed--;
      const f = this.room.tick(2);
      if (f) { const b = new Int16Array(f); for (const id of this.links.keys()) this.send(id, b); }
    }
  }
}

import type { SilkspineState } from './silkspine-game';
// A separate print of the run. Only the brush paths and impacts are recorded.
type Dab = { x: number; y: number; angle: number; kind: string };
export class Painting {
  private marks: Dab[] = [];
  private last = 0;
  reset() {
    this.marks = [];
    this.last = 0;
  }
  record(s: SilkspineState) {
    const p = s.player;
    if (s.phase === 'playing' && p.cleaveTimer > 0 && s.runTime - this.last > 0.04) {
      this.last = s.runTime;
      this.marks.push({ x: p.x, y: p.y, angle: p.angle, kind: p.grade === 2 ? 'gold' : 'ink' });
    }
    for (const e of s.events)
      if (['ko', 'boss_ko', 'seal_shatter', 'perfect'].includes(e.type))
        this.marks.push({ x: e.x, y: e.y, angle: p.angle, kind: e.type });
    if (this.marks.length > 2000) this.marks.splice(0, 100);
  }
  async draw(canvas: HTMLCanvasElement, s: SilkspineState) {
    const im = new Image();
    im.src = '/art/silkspine/act-' + s.actIndex + '.webp';
    // Reset the context after decoding. Consecutive redraws may overlap while a result opens.
    try {
      await im.decode();
    } catch {
      /* A print on plain paper still works offline. */
    }
    if (!canvas.isConnected) return;
    canvas.width = 1920;
    canvas.height = 1128;
    const c = canvas.getContext('2d')!;
    c.scale(1.5, 1.5);
    c.fillStyle = '#efe2c3';
    c.fillRect(0, 0, 1280, 752);
    c.globalAlpha = 0.58;
    if (im.naturalWidth) c.drawImage(im, 24, 24, 1232, 626);
    c.save();
    c.beginPath();
    c.rect(24, 24, 1232, 626);
    c.clip();
    c.translate(24, 12);
    c.scale(0.96, 0.92);
    for (const m of this.marks) {
      c.save();
      c.translate(m.x, m.y);
      c.rotate(m.angle);
      c.globalAlpha = 0.5;
      c.fillStyle = m.kind === 'ink' ? '#081522' : m.kind === 'gold' ? '#ffdf81' : '#b3361d';
      c.beginPath();
      c.ellipse(0, 0, m.kind === 'ink' || m.kind === 'gold' ? 34 : 8, m.kind === 'ink' ? 3 : 6, 0, 0, Math.PI * 2);
      c.fill();
      if (m.kind === 'seal_shatter' || m.kind === 'boss_ko') {
        c.strokeStyle = '#fff3bc';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 34, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
    c.restore();
    c.globalAlpha = 1;
    c.fillStyle = '#091e29';
    c.font = 'italic 42px Georgia';
    c.fillText('Silkspine', 38, 712);
    c.font = '24px Georgia';
    c.fillText(s.act.name, 256, 709);
    c.textAlign = 'right';
    c.font = '17px system-ui';
    c.fillText(s.perfects + ' PERFECT  /  ' + s.sealsShatteredRun + ' BREAKS  /  ' + s.runScore + ' POINTS', 1150, 705);
    c.fillStyle = '#a13822';
    c.fillRect(1180, 673, 52, 52);
    c.fillStyle = '#fff7de';
    c.font = '32px serif';
    c.fillText('絹', 1222, 711);
  }
}

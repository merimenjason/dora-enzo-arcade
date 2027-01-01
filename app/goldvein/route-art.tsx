import { useEffect, useRef } from 'react';
import { BIOMES, ENEMY_ARCHETYPES, type ChamberNodeKind } from '@/lib/goldvein-data';
import { glint, glow, oval, art, stroke, wash } from '@/lib/goldvein-art';
import { drawBuilding } from '@/lib/goldvein-art-camp';
import { treasure } from '@/lib/goldvein-art-finds';
import { drawAuger } from '@/lib/goldvein-art-pod';

const sheets = new Map<number, HTMLImageElement>();
function cast(i: number) {
  let sprite = sheets.get(i);
  if (!sprite) {
    sprite = new Image();
    sprite.src = '/art/goldvein/cast-' + i + '.webp';
    sheets.set(i, sprite);
  }
  return sprite;
}

// Tiny stage sets on the route map. Reuse the real enemies, objects and lamps
// so the chamber is recognizable from its illustration.
export function RouteScene({ kind, index, still }: { kind: ChamberNodeKind; index: number; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    const biome = BIOMES[index];
    const ink = '#211727',
      gold = '#fada78';
    const tint = kind === 'miniboss' || kind === 'elite' ? '#ff9569' : kind === 'vault' ? '#ff8faa' : biome.accent;
    let request = 0,
      last = -1000;
    function frame(ms: number) {
      request = requestAnimationFrame(frame);
      if (ms - last < 55) return;
      last = ms;
      const t = still ? 0 : ms / 1000;
      c.clearRect(0, 0, 560, 232);
      c.save();
      c.scale(2, 2);
      c.translate(140, 60);
      const local = (x: number, y: number, r: number, draw: () => void) => {
        c.save();
        c.translate(x, y);
        c.scale(r, r);
        draw();
        c.restore();
      };
      const sprite = (i: number, x: number, y: number, r: number, flip = false) => {
        const image = cast(i);
        if (!image.naturalWidth) return;
        local(x, y + Math.sin(t * 3 + x) * 2, 1, () => {
          if (flip) c.scale(-1, 1);
          c.rotate(0.045 * Math.sin(t * 2 + x));
          c.drawImage(image, -r, -r, 2 * r, 2 * r);
        });
      };
      const mob = (n: number) => ENEMY_ARCHETYPES[biome.enemyPool[n % biome.enemyPool.length]].spriteIndex;
      glow(c, 0, 0, 94, tint, 0.45);
      oval(c, 0, 37, 100, 13, '#0317169b');
      art(
        c,
        'M-109 35 Q-83 18 -54 26 Q-4 12 22 24 Q69 14 105 32 L82 43 L40 40 L6 50 L-72 44Z',
        wash(c, 20, 48, biome.soilTop, biome.soilDeep),
        ink,
        2
      );
      for (let i = 0; i < 13; i++) {
        const x = i * 15 - 90;
        oval(c, x, 32 + Math.sin(x) * 6, 10, 4, biome.soilMid, ink, 1);
        if (i % 3 === 0) artAt(x);
      }
      function artAt(x: number) {
        local(x, 26, 0.64, () => {
          art(c, 'M0 0L-10 -27L-1 -19L5 -36L9 -20L20 -23L9 0Z', biome.veinColor, ink, 2);
        });
      }
      if (kind === 'shop' || kind === 'shrine' || kind === 'merchant') {
        local(0, -4, 0.63, () => drawBuilding(c, kind === 'shrine' ? 4 : 5, 3, t));
        if (kind === 'merchant') local(-56, 13, 0.95, () => treasure(c, { kind: 'rescue' }, undefined, t, true));
        if (kind === 'shop') sprite(7, 51, 16, 24);
      } else if (kind === 'treasure' || kind === 'vault') {
        sprite(7, 0, 1, 49);
        local(-49, 5, 1.1, () => treasure(c, { kind: kind === 'vault' ? 'gate' : 'machine' }, undefined, t, true));
        if (kind === 'vault') sprite(5, 54, 1, 39);
        else local(50, 5, 1, () => treasure(c, { kind: 'fossil' }, undefined, t, true));
      } else if (kind === 'pursuit') {
        for (let i = 0; i < 13; i++) {
          const y = ((i * 53 + t * 90) % 94) - 50;
          local(-56 - (i % 3) * 13, y, 0.7 + (i % 5) * 0.12, () => {
            c.rotate(t + i);
            art(
              c,
              'M-13 -3L-6 -14L6 -12L14 -3L10 11L-4 14L-12 7Z',
              wash(c, -14, 14, '#d6a878', '#764437'),
              ink,
              2
            );
            art(c, 'M-10 -3L-5 -11L5 -9L4 -3L-6 4Z', '#ffedb36e');
          });
        }
        local(21 + Math.sin(t * 2) * 5, 2, 1.04, () => drawAuger(c, 'badger', t));
      } else if (kind === 'trial') {
        local(0, 0, 1, () => drawAuger(c, 'templebell', t));
        oval(c, 0, 0, 65, 46, '#80ffe71b', '#9affe1', 2);
        glint(c, 46, -32, 7, gold);
      } else {
        const elite = kind === 'elite' || kind === 'miniboss';
        if (kind === 'survive') {
          sprite(2, -63, -8, 31);
          sprite(1, 57, 6, 39, true);
          sprite(6, -16, -20, 24);
        } else if (kind !== 'miniboss') {
          sprite(mob(1), -57, 4, 33);
          sprite(mob(2), 52, 4, 38, true);
        }
        if (kind !== 'survive') sprite(mob(0), 0, -3, elite ? 54 : 44);
        if (elite) art(c, 'M-16 -51L-6 -44L0 -56L7 -44L16 -51L11 -36H-11Z', gold, ink, 1.8);
        if (kind === 'survive') {
          oval(c, 0, 12, 22, 22, '#1a3836', gold, 3);
          stroke(c, gold, 3, 0, -4, 0, 12, 12, 17);
        }
      }
      for (let i = 0; i < 10; i++)
        glint(c, Math.sin(12 * i) * 93, -40 + ((i * 37 + t * 12) % 76), 2 + Math.sin(i + t * 4), gold);
      c.restore();
    }
    frame(0);
    return () => cancelAnimationFrame(request);
  }, [kind, index, still]);
  return <canvas width={560} height={232} className="gv-scene" ref={ref} />;
}

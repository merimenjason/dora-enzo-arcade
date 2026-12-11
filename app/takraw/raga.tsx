// Takraw · Sepak raga circle: the mode's screens (the card before a round, the result after it), its scorebug and its
// help line. The page in ./page.tsx runs the loop and the keys; the rules are in lib/takraw-raga.ts.
import type { Raga, RagaResult } from '@/lib/takraw-raga';
import { JUGGLE } from '@/lib/takraw-raga';
import './raga.css';

type Best = { score: number; touches: number; combo: number } | undefined;

/** the card before a round: what it is, how to play it, and the best so far */
export function RagaCard({ best, mate, onStart, onBack }: { best: Best; mate: string; onStart: () => void; onBack: () => void }) {
  return <>
    <h2>Sepak raga circle</h2>
    <p>Takraw&apos;s kampung ancestor: no net, just a ring of neighbours at the void deck keeping the rattan ball up. Dora joins Enzo, {mate}, Auntie, Uncle and the rider between league nights.</p>
    <ol className="tk-rhow" id="ragaHow">
      <li><b>Run into the white ring</b> when the ball comes to Dora. She plays the touch by herself; the gold middle is a perfect touch.</li>
      <li><b>Then pick a pass:</b> <kbd>←</kbd> {mate} or <kbd>→</kbd> Enzo is safe, 1 point. <kbd>↑</kbd> Uncle across the ring is 3 points, but it comes back harder. No pick in {JUGGLE} s is a safe pass.</li>
      <li><b>Perfect touches in a row</b> build a combo: every 4 add ×1 to the points.</li>
      <li><b>Drop it and the round is over.</b> The longer it goes, the faster the ball comes.</li>
    </ol>
    <p className="tk-rbest" id="ragaBest">{best ? `Best: ${best.score} points · ${best.touches} touches · combo ${best.combo}` : 'No best yet. Coins for every round, more for a long one.'}</p>
    <div className="tk-row"><button className="tk-go" type="button" id="gS" onClick={onStart}>Start the circle</button><button type="button" id="bk" onClick={onBack}>Back</button></div>
  </>;
}

/** after the drop: the round's numbers, the coins and the best */
export function RagaDone({ r, onAgain, onMenu }: { r: RagaResult; onAgain: () => void; onMenu: () => void }) {
  const m = Math.floor(r.secs / 60), s = Math.round(r.secs % 60);
  const rows: [string, string | number][] = [['Points', r.score], ['Touches', r.touches], ['Perfect touches', `${r.perfect}${r.touches ? ` (${Math.round(r.perfect / r.touches * 100)}%)` : ''}`], ['Best combo', r.combo], ['Far passes', r.far], ['Near passes', r.near], ['Time', m ? `${m} min ${s} s` : `${s} s`]];
  return <>
    <h2>It drops! {r.touches} touch{r.touches === 1 ? '' : 'es'}</h2>
    {r.newBest && <p className="tk-twist tk-chal tk-chal-ok" id="ragaNew"><strong>New best</strong> {r.score} points. Uncle says he has never seen it stay up so long.</p>}
    <div className="tk-stats" id="ragaStats">
      <div><p className="tk-sh">This round</p><dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
      <div><p className="tk-sh">Best in the circle</p><dl><div><dt>Points</dt><dd>{r.best.score}</dd></div><div><dt>Touches</dt><dd>{r.best.touches}</dd></div><div><dt>Combo</dt><dd>{r.best.combo}</dd></div></dl></div>
    </div>
    <p id="ragaCoins">{r.coins ? `You earned ${r.coins} coin${r.coins === 1 ? '' : 's'}. Spend them on kit in the side panel.` : 'No coins this time: keep it up a little longer.'}</p>
    <div className="tk-row"><button className="tk-go" type="button" id="gA" onClick={onAgain}>Again</button><button type="button" id="rM" onClick={onMenu}>Menu</button></div>
  </>;
}

/** the round's scorebug, top left like the match's */
export function RagaBug({ g }: { g: Raga }) {
  const R = g.R;
  return <div className="tk-bug tk-rbug" id="ragaBug">
    <div className="tk-top">Sepak raga · void deck</div>
    <div className="tk-row"><span>Points</span><b id="ragaScore">{R.score}</b></div>
    <div className="tk-row"><span>Touches</span><b id="ragaTouches">{R.touches}</b></div>
    <div className={`tk-row${R.mult > 1 ? ' tk-rhot' : ''}`}><span>Combo {R.combo}</span><b id="ragaMult">×{R.mult}</b></div>
  </div>;
}

export const RagaHelp = () => <div className="tk-help" id="help"><span><kbd>← → ↑ ↓</kbd>, <kbd>WASD</kbd> or the stick: run into the white ring</span><span>The touch is automatic; the gold middle is perfect</span><span>Then tap <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> to pick the pass</span><span><kbd>Esc</kbd> or <kbd>Start</kbd> pause</span></div>;

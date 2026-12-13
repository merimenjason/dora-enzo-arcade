// Takraw · Daily rally: the day's card, the result after a daily, the 7-day row and the share line. The page in
// ./page.tsx runs the match; the day's pick, the streak and the dates are in lib/takraw-daily.ts.
import { useEffect, useState } from 'react';
import { VENUES } from '@/lib/takraw-data';
import type { DailyResult, Save } from '@/lib/takraw-game';
import { CHAMP_GOAL, CHAMP_LOSS, CHAMP_OPENS, CHAMP_WIN, champDailyOf, countdown, dailyOf, DAILY_GOAL, DAILY_LOSS, DAILY_TARGET, DAILY_WIN, fmtDate, isPaid, nextOpenAt, sgDate, shareLine, streakNow, WD, week, weekday, type Daily, type DailyTier } from '@/lib/takraw-daily';
import './daily.css';

const courtName = (d: Daily) => d.venue === 'home' ? 'Toa Payoh CC, at home' : VENUES[d.venue].short;
const courtTxt = (d: Daily) => d.venue === 'home' ? 'Our own court under the pavilion roof.' : VENUES[d.venue].txt;
const dayName = (date: string) => `${WD[weekday(date)]} ${fmtDate(date)}`;

/** the menu entry's second line */
export function dailyMenuLine(P: Save, now: number) {
  const today = sgDate(now), d = dailyOf(today), res = P.daily?.days[today], st = streakNow(P.daily, today);
  const head = `Today: ${d.club.short}${d.club.id === 'gecko' ? ' (Sunday final)' : ''} · ${courtName(d)} · goal ${d.goal.short}.`;
  return { done: !!res, txt: res ? `${head} Played: ${res.r === 'won' ? 'won' : 'lost'} ${res.us}–${res.them}. Next in ${countdown(now, nextOpenAt(now))}.` : `${head} One go for coins, first to 11.${st ? ` Streak ${st}.` : ''}` };
}

/** the last seven days, oldest first, ending today */
export function WeekRow({ P, today, tier = 'standard' }: { P: Save; today: string; tier?: DailyTier }) {
  const ds = tier === 'champions' ? P.champDaily : P.daily;
  const label = { won: 'Won', lost: 'Lost', missed: 'Missed', open: 'Today', none: 'No go' } as const, mark = { won: '✓', lost: '✗', missed: '–', open: '?', none: '·' } as const;
  return <ol className="tk-week" id="dWeek" aria-label="The last seven days">{week(ds, today).map((c) => <li key={c.date} className={`tk-wk-${c.r}`} data-r={c.r} title={`${dayName(c.date)}: ${label[c.r]}`}><span className="tk-wd">{c.wd}</span><b>{mark[c.r]}</b><span className="tk-wl">{label[c.r]}</span></li>)}</ol>;
}

function Streak({ P, today, tier = 'standard' }: { P: Save; today: string; tier?: DailyTier }) {
  const ds = tier === 'champions' ? P.champDaily : P.daily;
  return <div className="tk-streak" id="dStreak">
    <p className="tk-sline"><span>Streak <b id="dStreakN">{streakNow(ds, today)}</b></span><span>Best streak <b id="dBestN">{ds?.best ?? 0}</b></span></p>
    <WeekRow P={P} today={today} tier={tier} />
    <p className="tk-snote">The last seven days, Singapore time. Win today&apos;s go to add a day. A loss or a missed day ends the streak; practice games don&apos;t count.</p>
  </div>;
}

function Share({ line, label }: { line: string; label?: string }) {
  const [msg, setMsg] = useState('');
  const copy = () => {
    const done = () => setMsg('Copied');
    const fallback = () => { const el = document.getElementById('dShareTxt'); const sel = getSelection(); if (el && sel) { const r = document.createRange(); r.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(r); } setMsg('Selected: press Ctrl+C (⌘C) to copy'); };
    try { navigator.clipboard.writeText(line).then(done, fallback); } catch { fallback(); }
  };
  return <div className="tk-share" id="dShare">{label && <strong className="tk-slabel">{label}</strong>}<span id="dShareTxt">{line}</span><button type="button" id="dCopy" onClick={copy}>Copy</button>{msg && <em id="dCopied">{msg}</em>}</div>;
}

function Next({ now }: { now: number }) {
  return <p className="tk-next" id="dNext">Next daily in <b>{countdown(now, nextOpenAt(now))}</b> (midnight, Singapore time).</p>;
}

/** the card before the day's match: the club, court and goal, what the go pays, what burns it, the streak */
export function DailyCard({ P, now, tier = 'standard', onTier, onPlay, onBack }: { P: Save; now: number; tier?: DailyTier; onTier?: (t: DailyTier) => void; onPlay: (t: DailyTier) => void; onBack: () => void }) {
  const champOpen = !!P.beaten[CHAMP_OPENS];
  const activeTier: DailyTier = champOpen && tier === 'champions' ? 'champions' : 'standard';
  const champ = activeTier === 'champions';
  const today = sgDate(now), d = champ ? champDailyOf(today) : dailyOf(today), ds = champ ? P.champDaily : P.daily;
  const paid = isPaid(ds, today), res = ds?.days[today], top = ds?.top?.date === today ? ds.top : null;
  const winB = champ ? CHAMP_WIN : DAILY_WIN, lossB = champ ? CHAMP_LOSS : DAILY_LOSS, goalB = champ ? CHAMP_GOAL : DAILY_GOAL;
  return <>
    <h2>{champ ? 'Champions daily' : 'Daily rally'} · {dayName(today)}</h2>
    {champOpen && onTier && <div className="tk-qbar" id="dTier" role="tablist" aria-label="Daily tier">
      <button type="button" role="tab" aria-selected={!champ} className={`tk-pill${!champ ? ' tk-on' : ''}`} id="dTierStd" onClick={() => onTier('standard')}>Daily rally</button>
      <button type="button" role="tab" aria-selected={champ} className={`tk-pill${champ ? ' tk-on' : ''}`} id="dTierChamp" onClick={() => onTier('champions')}>Champions daily</button>
    </div>}
    <p className="tk-dintro">{champ ? `Endgame daily from Seasons 3–9 clubs, arenas and pro goals. First to ${DAILY_TARGET}, win by two.` : `The same match for everyone today: club, court and serves. First to ${DAILY_TARGET}, win by two.`}</p>
    <div className="tk-dday" id="dDay">
      <img src={d.club.capImg} alt={`${d.club.cap}, captain of the ${d.club.short}`} />
      <dl>
        <div><dt>Club</dt><dd id="dClub"><strong>{d.club.name}</strong>{!champ && d.club.id === 'gecko' ? ' · the Sunday final' : ''}<small>{d.club.quick ?? d.club.twist}</small></dd></div>
        <div><dt>Court</dt><dd id="dCourt"><strong>{courtName(d)}</strong><small>{courtTxt(d)}</small></dd></div>
        <div><dt>Goal</dt><dd id="dGoal"><strong>{d.goal.txt}</strong><small>Win or lose, it pays +{goalB} coins on today&apos;s go.</small></dd></div>
      </dl>
    </div>
    {paid
      ? <p className="tk-twist tk-chal" id="dRule"><strong>Today&apos;s go pays coins</strong> 2 coins a point, +{winB} for a win (+{lossB} for a loss), +{goalB} for the goal. It counts from the first serve: leaving the match or closing the page counts as a loss. After it, practise the match as often as you like, for no coins.</p>
      : <p className="tk-twist tk-chal tk-chal-ok" id="dRule"><strong>Today&apos;s go is done</strong> {res ? `${res.r === 'won' ? 'Won' : res.r === 'left' ? 'Left early, lost' : 'Lost'} ${res.us}–${res.them} · goal ${res.goal ? '✓' : '✗'} · +${res.coins} coins.` : ''} Play again for practice: no coins, and it doesn&apos;t change your streak.{top ? ` Your best score today: ${top.us}–${top.them}.` : ''}</p>}
    <Streak P={P} today={today} tier={activeTier} />
    {res && <Share line={shareLine(d, res, streakNow(ds, today))} />}
    <div className="tk-row tk-dbtns"><button className="tk-go" type="button" id="dPlay" onClick={() => onPlay(activeTier)}>{paid ? 'Play today’s go' : 'Practise today’s match'}</button><button type="button" id="bk" onClick={onBack}>Back</button><Next now={now} /></div>
  </>;
}

/** after a daily: the score, the goal, the coins, the streak, when the next one opens, the share line */
export function DailyDone({ r, day, P, now, onAgain, onMenu }: { r: DailyResult; day: Daily; P: Save; now: number; onAgain: (t: DailyTier) => void; onMenu: () => void }) {
  const tier: DailyTier = day.tier === 'champions' ? 'champions' : 'standard';
  const ds = tier === 'champions' ? P.champDaily : P.daily;
  const today = sgDate(now), res = ds?.days[r.date], again = isPaid(ds, today);
  const pts = r.paid ? r.coins - r.bonus - r.goalBonus - r.stall - (r.bus || 0) : 0;
  // the buttons wake after a moment, so a Space still held or mashed from the match can't skip the result
  const [live, setLive] = useState(false);
  useEffect(() => { const t = setTimeout(() => { setLive(true); requestAnimationFrame(() => document.getElementById('dAgain')?.focus({ preventScroll: true })); }, 1200); return () => clearTimeout(t); }, []);
  return <>
    <h2 id="dTitle">{r.won ? `You win ${r.us}–${r.them}!` : `The ${day.club.short} win ${r.them}–${r.us}.`}</h2>
    <p className="tk-dintro">{tier === 'champions' ? 'Champions daily' : 'Daily rally'} · {dayName(r.date)} · {day.club.name} · {r.paid ? 'today’s go' : 'practice'}</p>
    <p className={`tk-twist tk-chal${r.goal ? ' tk-chal-ok' : ''}`} id="dGoalRes"><strong>Goal</strong> {day.goal.txt} {r.goal ? `Done!${r.paid ? ` +${r.goalBonus} coins.` : ''}` : day.goal.stat === 'margin' ? `Not this time (${r.won ? `won by ${r.us - r.them}` : 'a loss'}).` : `Not this time: ${Math.min(r.got, r.n)} of ${r.n}.`}</p>
    <p className="tk-dcoins" id="dCoins">{r.paid ? `You earned ${r.coins} coins: ${pts} for points, ${r.bonus} for the ${r.won ? 'win' : 'loss'}${r.goalBonus ? `, ${r.goalBonus} for the goal` : ''}${r.stall ? `, ${r.stall} from the kopi stall` : ''}${r.bus ? `, ${r.bus} from the team bus` : ''}.` : `Practice: no coins.${r.top ? ' Your best score today.' : ''}`}</p>
    <Streak P={P} today={today} tier={tier} />
    {res && <Share line={shareLine(day, res, streakNow(ds, r.date === today ? today : r.date))} label={r.paid ? undefined : 'Your go today'} />}
    <div className="tk-row tk-dbtns"><button className="tk-go" type="button" id="dAgain" disabled={!live} onClick={() => onAgain(tier)}>{again ? (today === r.date ? 'Play today’s go' : 'Play the new daily') : 'Practise again'}</button><button type="button" id="rM" disabled={!live} onClick={onMenu}>Menu</button><Next now={now} /></div>
  </>;
}

'use client'
import {useEffect,useRef} from 'react'
import {mount} from './scene'
import './game.css'

export default function NineLivesHigh() {
 const root=useRef<HTMLElement>(null)
 useEffect(()=>mount(root.current!),[])
 return <div className="nl-stage">
<main ref={root} aria-label="Nine Lives High">
<canvas id="street" width="1672" height="941" tabIndex={0} aria-label="Rescue board. Use arrow keys to aim, Space to place, Enter to end turn. Press H for help."></canvas>
<div className="hud"><div className="panel">
<svg viewBox="0 0 48 48" fill="#372c48"><rect x="3" y="7" width="42" height="38" rx="5"/><rect x="7" y="17" width="34" height="24" rx="2" fill="#ffeacb"/><path stroke="#372c48" strokeWidth="5" strokeLinecap="round" d="M13 3v8M35 3v8"/><path stroke="#372c48" strokeWidth="5" strokeDasharray="5 5" d="M11 23h26M11 30h26M11 37h16"/></svg>
<span id="turn"></span><i></i>
<svg viewBox="0 0 72 46" id="bus"><g stroke="#46260c" strokeWidth="3.6" fill="#ffb814"><path d="M3 33V9Q3 3 10 3H55Q64 3 66 12L69 27V36H3Z"/><path fill="#fff7d7" d="M4 9H62L66 21H4ZM20 9v12M40 9v12M54 9v12"/><circle cx="17" cy="36" r="6" fill="#ffecca"/><circle cx="55" cy="36" r="6" fill="#ffecca"/></g></svg>
<span id="counter"></span></div>
<button className="gold" id="end" title="End turn (Enter)">END TURN</button></div>
<div id="hint" role="status"></div>
<div className="tools" aria-label="Rescue tools">
<button aria-label="Laser" title="Laser · Move the closest paw (1)"><img src="/nine-lives-high/s3.webp" alt=""/></button>
<button aria-label="Sardine" title="Sardine · Lure both paws once (2)"><img src="/nine-lives-high/s4.webp" alt=""/></button>
<button aria-label="Box" title="Box · Shield one route tile permanently (3)"><img src="/nine-lives-high/s5.webp" alt=""/></button></div>
<a href="/" className="back">← ARCADE</a><div className="minor"><button id="undo" title="Undo (Z)" aria-label="Undo"><svg viewBox="0 0 24 24"><path d="M9 4 3 10l6 6M4 10h10a7 7 0 0 1 6 10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
<button id="sound" title="Sound" aria-label="Sound" aria-pressed="true"></button><button id="help" title="How to play (H)" aria-label="How to play">?</button></div>
<dialog id="modal" aria-labelledby="heading"></dialog>
</main></div>
}

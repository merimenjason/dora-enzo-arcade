'use client';
// Hawker Heights (game 140): the markup. ui.ts wires it up. Docs: docs/hawker-heights.md.
import { useEffect, useRef } from 'react';
import { mount } from './ui';
import './hawker-heights.css';

export default function HawkerHeightsPage() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => mount(root.current!), []);
  return (
    <main ref={root} className="hh" aria-label="Hawker Heights">
      <div id="hh-app">
        <div id="hh-hud">
          <div className="chip" id="hh-cash" />
          <div className="chip" id="hh-day"><span id="hh-dayt" /><i id="hh-dayb" /></div>
          <button className="chip" id="hh-pts" aria-label="Hearts, open training" />
          <div className="chip" id="hh-star"><span id="hh-start" /><i id="hh-starb" /></div>
        </div>
        <div id="hh-top"><a href="/" id="hh-back" aria-label="Back to the arcade">←</a><button id="hh-goal" /></div>
        <div id="hh-view"><canvas id="hh-c" aria-label="The hawker centre. The Stalls panel lists the same stalls as buttons." role="img" /><canvas id="hh-o" aria-hidden="true" /><div id="hh-toast" role="status" aria-live="polite" /></div>
        <div id="hh-bar" />
        <nav id="hh-menu" aria-label="Game menu">
          <button data-go="stalls" id="hh-m-stalls" /><button data-go="centre" id="hh-m-centre" /><button data-go="book" id="hh-m-book" /><button data-go="more" id="hh-m-more" />
        </nav>
        <div id="hh-shade" hidden>
          <div id="hh-sheet" role="dialog" aria-modal="true" aria-labelledby="hh-sh"><header><h2 id="hh-sh" /><button id="hh-x" aria-label="Close">×</button></header><div id="hh-body" /></div>
        </div>
      </div>
    </main>
  );
}

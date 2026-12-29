'use client';
// Block 88: the markup. ui.ts wires it up. Docs: docs/block-88.md.
import { useEffect, useRef } from 'react';
import { mount } from './ui';
import './block-88.css';

export default function Block88Page() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => mount(root.current!), []);
  return (
    <main ref={root} className="b88" aria-label="Block 88">
      <canvas id="b88-c" role="img" aria-label="Block 88, cut open so you can see every flat. Drag families into flats, or use the arrow keys and Space." />
      <aside id="b88-col" hidden>
        <section id="b88-side" aria-label="Today"><h2 id="b88-day" /><ul id="b88-goals" /><div id="b88-trips" /><div id="b88-times" role="group" aria-label="The three times of day"><button data-hour="0" title="Who is busy or resting then. Key: 1" /><button data-hour="1" title="Who is busy or resting then. Key: 2" /><button data-hour="2" title="Who is busy or resting then. Key: 3" /></div></section>
        <section id="b88-who" hidden aria-label="What you know about them" />
        <div id="b88-dora" role="status" aria-live="polite" hidden />
        <nav id="b88-tools" aria-label="Settings"><a href="/">← Arcade</a><button id="b88-help">Help</button><button id="b88-snd" /><button id="b88-calm" /><button id="b88-new2">New block</button></nav>
        <div id="b88-acts"><button id="b88-shop" title="Key: S" hidden>The council will pay for one thing</button><button id="b88-book" title="Everybody on one page. Key: B">Notebook</button><button id="b88-eve" /></div>
      </aside>
      <div id="b88-say" role="status" aria-live="polite" hidden />
      <div id="b88-toast" role="status" aria-live="polite" />
      <div id="b88-card" role="dialog" aria-modal="true" hidden />
      <div id="b88-title"><h1>Block 88</h1><p>Fourteen families, sixteen flats.<br />Work out who belongs next door to whom.</p><div><button id="b88-go" className="big" /><button id="b88-new" hidden>Start another block</button><a href="/">← Arcade</a></div><small>Mouse, or arrow keys and Space. The block plays music as it fills, but you can play with the sound off.</small></div>
      <div id="b88-cap" role="status" aria-live="polite" hidden />
      <div id="b88-prog" hidden><i /><span /></div>
      <button id="b88-skip" hidden>Skip</button>
    </main>
  );
}

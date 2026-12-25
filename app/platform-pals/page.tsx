'use client';
import { useEffect, useRef } from 'react';
import { mount } from './ui';
import './platform-pals.css';

export default function PlatformPalsPage() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => mount(root.current!), []);
  return (
    <main className="pp" ref={root} aria-label="Platform Pals">
      <div id="app">
        <div className="stats">
          <button id="cash" aria-label="Accounts" data-act="accounts"></button>
          <button id="day" aria-label="Forecast" data-act="forecast"></button>
          <button
            id="hearts"
            aria-label="Staff and hearts"
            data-act="staff"
          ></button>
          <button
            id="stars"
            aria-label="Station rating"
            data-act="rating"
          ></button>
        </div>
        <div className="goal">
          {/* Full navigation lets the arcade record the last game played. */}
          {/* oxlint-disable-next-line next/no-html-link-for-pages */}
          <a href="/" aria-label="Back to the arcade">
            ←
          </a>
          <button id="mission" aria-label="Objectives" data-act="quest">
            <span id="quest"></span>
            <span id="reward"></span>
          </button>
        </div>
        <div id="world">
          <canvas
            width="900"
            height="954"
            aria-label="Tap a plot, shop or commuter to inspect it. The Shops menu lists all plots."
          ></canvas>
          <button
            id="wing"
            aria-label="Switch station wing"
            className="tab"
            data-act="switch"
            hidden
          ></button>
          <output id="toast" />
        </div>
        <div className="pp-console">
          <div className="controls">
            <button id="status" aria-label="Shift details"></button>
            <button
              className="sq"
              id="clockBtn"
              aria-label="Pause"
              data-act="pause"
            ></button>
            <button className="sq" id="speed" data-act="speed">
              1×
            </button>
            <button
              className="sq"
              id="audio"
              data-act="audio"
              aria-label="Sound"
            ></button>
          </div>
          <button
            className="action"
            id="main"
            aria-label="Start shift"
          ></button>
          <nav id="nav"></nav>
        </div>
      </div>
      <dialog aria-labelledby="title">
        <header>
          <span id="title"></span>
          <button id="close" data-act="close" aria-label="Close">
            ×
          </button>
        </header>
        <div id="inside"></div>
      </dialog>
    </main>
  );
}

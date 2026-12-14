'use client';
import { useEffect, useRef } from 'react';
import { mount } from './stage';

export default function ShadowParade() {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => mount(stage.current), []);
  return <div ref={stage} />;
}

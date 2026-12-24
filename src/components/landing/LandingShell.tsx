'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { mountStory } from './scene/story';

/** Runs the scroll story over server-rendered markup. State classes (run, open, story, talk, flat) go on this element. */
export default function LandingShell({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let unmount: (() => void) | undefined;
    // Deferred so Strict Mode's mount, unmount, mount starts the 3D scene once, not twice.
    const timer = setTimeout(() => { unmount = mountStory(root.current!); });
    return () => { clearTimeout(timer); unmount?.(); };
  }, []);
  return <div ref={root}>{children}</div>;
}

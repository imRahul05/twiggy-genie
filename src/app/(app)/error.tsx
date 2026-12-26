'use client';
import { useEffect } from 'react';
import './app.css';

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="page narrow">
      <h1>Something went wrong</h1>
      <p className="who">Your cart and orders are safe. Nothing was ordered by this error.</p>
      <button type="button" className="btn wide" onClick={() => retry()}>Try again</button>
      <a className="btn ghost wide" href="/orders">See my orders</a>
    </main>
  );
}

'use client';

import { useState } from 'react';

interface DemoAuthButtonProps {
  onError?: (message: string) => void;
}

export default function DemoAuthButton({ onError }: DemoAuthButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  async function handleDemoLogin() {
    setIsLoading(true);
    onError?.('');
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError?.(body?.error?.message || 'Could not start demo session.');
        setIsLoading(false);
        return;
      }
      window.location.href = '/app';
    } catch {
      onError?.('Could not start demo session. Please try again.');
      setIsLoading(false);
    }
  }

  return (
    <button type="button" className="cf-pill-soft" disabled={isLoading} onClick={handleDemoLogin}>
      {isLoading ? <span className="spin" /> : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F25C2A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      )}
      <span>{isLoading ? 'Starting demo…' : 'Try Instant Demo'}</span>
    </button>
  );
}

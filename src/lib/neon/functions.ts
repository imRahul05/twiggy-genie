import { functionBaseUrl } from '@neon/env';

export function getHelloFunctionUrl(): string {
  return functionBaseUrl('hello');
}

export async function invokeHelloFunction(): Promise<{ url: string; status: number; body: string }> {
  const url = getHelloFunctionUrl();
  const res = await fetch(url, { cache: 'no-store' });
  const body = await res.text();
  return { url, status: res.status, body };
}

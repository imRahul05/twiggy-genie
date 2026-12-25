const S = ({ children, w = 1.9 }: { children: React.ReactNode; w?: number }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const Icon = {
  mic: <S w={2}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></S>,
  send: <S w={2.2}><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" /></S>,
  x: <S w={2.2}><path d="M6 6l12 12M18 6L6 18" /></S>,
  kb: <S w={2}><rect x="3" y="6" width="18" height="12" rx="3" /><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" /></S>,
  bag: <S><path d="M6 7h12l1 13H5L6 7z" /><path d="M9 7V6a3 3 0 0 1 6 0v1" /></S>,
  chat: <S><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1.1-4.5A8 8 0 1 1 21 12z" /></S>,
  orders: <S><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" /><path d="M9.5 8h5M9.5 12h5" /></S>,
  user: <S><circle cx="12" cy="8" r="4" /><path d="M5 20a7 7 0 0 1 14 0" /></S>,
  pin: <S><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.4" /></S>,
  fresh: <S><path d="M12 5v14M5 12h14" /></S>,
};

import { createContext, useContext } from 'react';

/** What cards need beyond their own data: the order as it moves, and whether their buttons still mean anything. */
export interface Live {
  order: any | null;
  /** Hash of the cart whose bill is waiting for a yes, if the cart hasn't changed since. */
  pending: string | null;
  busy: boolean;
  /** This message is the newest one from Genie. */
  latest: boolean;
}
export const LiveContext = createContext<Live>({ order: null, pending: null, busy: false, latest: false });
export const useLive = () => useContext(LiveContext);

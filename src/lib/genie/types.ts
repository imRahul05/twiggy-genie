export type GenieEvent =
  | { t: 'status'; state: 'thinking' | 'working' | 'talking' }
  | { t: 'text'; delta: string }
  | { t: 'tool_call'; id: string; name: string; args: Record<string, unknown> }
  | { t: 'tool_result'; id: string; name: string; ok: boolean; summary: string; ms: number }
  | { t: 'cart'; cart: any }
  | { t: 'preview'; preview: any }
  | { t: 'order'; order: any }
  | { t: 'dishes'; dishes: DishCard[] }
  | { t: 'options'; options: string[] }
  /** The whole OpenUI Lang program for this reply so far. A later one replaces it. */
  | { t: 'ui'; ui: string }
  | { t: 'done'; stats: TurnStats; /** Cart hash of the bill still waiting for a yes. */ pending: string | null }
  | { t: 'error'; message: string };

export interface DishCard { id: string; name: string; restaurant: string; restaurant_id: string; price: number; eta_minutes: number; spice_level: number; veg_type: string; rating: number; cuisine?: string; /** One line on why it is suggested. */ note?: string }
export interface TurnStats { provider: string; model: string; tool_calls: number; ms: number; tokens_in: number; tokens_out: number; cost_usd: number; asked_question: boolean; placed_order: boolean; blocked: string[]; /** The model failed or timed out, and the offline planner finished the turn. */ fell_back?: boolean }

export interface Pending { confirmation_id: string; total: number; subtotal: number; needs_second_ok: boolean; over_budget: boolean; shown_turn: number; cart_hash?: string; first_yes_turn?: number; expires_at: string }
export interface GenieState {
  turn: number;
  pending?: Pending;
  constraints: { allergens: string[]; maxTotal?: number; maxEta?: number };
  lastAdded?: string;
  lastOrderId?: string;
  offered?: DishCard[];
  offeredQty?: number;
  /** The model suggested these dishes in its own words, rather than the offline planner's numbered list. */
  offeredByModel?: boolean;
  /** The follow-up question Genie asked last turn, with the answers it offered. */
  asked?: { question: string; choices: { label: string; dish_id?: string; about?: string }[]; /** The food the question was about. */ topic?: { words: string[]; cuisine?: string }; /** Dishes shown for this topic so far. */ shown?: string[] };
  /** Questions in a row without a dish on the bill. */
  asks?: number;
  /** The dish Genie chose itself for an open request. The next pick replaces it instead of adding to it. */
  picked?: string;
  retry?: { text: string; maxTotal: number };
  awaiting?: 'clarify' | 'confirm' | 'second_confirm' | 'pick' | null;
  /** Genie just asked "Are you okay?". */
  checkIn?: boolean;
  lastAsk?: string;
  hinglish?: boolean;
}
export interface ChatLine { role: 'user' | 'assistant'; text: string; at: string; /** OpenUI Lang for the cards under the text. */ ui?: string; meta?: Record<string, unknown> }

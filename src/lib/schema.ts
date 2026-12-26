// Database schema. Works on Postgres (Neon) and on PGlite (embedded Postgres for local runs and tests).
export const SCHEMA_SQL = `
create table if not exists users (
  id text primary key,
  email text unique not null,
  password_hash text,
  name text not null default '',
  address text not null default '',
  city text not null,
  lat double precision not null,
  lng double precision not null,
  diet text not null check (diet in ('veg','jain','eggetarian','nonveg')),
  allergens jsonb not null default '[]',
  budget integer not null default 500 check (budget > 0),
  is_eval boolean not null default false,
  created_at timestamptz not null default now()
);
alter table users add column if not exists needs_setup boolean not null default false;
alter table users add column if not exists needs_location boolean not null default false;
alter table users add column if not exists email_verified boolean not null default false;
create table if not exists rate_limits (
  key text primary key,
  n integer not null,
  resets_at timestamptz not null
);
create table if not exists tokens (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text unique not null,
  kind text not null check (kind in ('session','mcp','eval')),
  label text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists tokens_user on tokens(user_id);
create table if not exists restaurants (
  id text primary key,
  name text not null,
  city text not null,
  cuisine text not null,
  description text not null default '',
  lat double precision not null,
  lng double precision not null,
  rating real not null,
  open_hours text not null,
  is_open boolean not null,
  price_band integer not null
);
create index if not exists restaurants_city on restaurants(city);
create table if not exists dishes (
  id text primary key,
  restaurant_id text not null references restaurants(id),
  name text not null,
  veg_type text not null check (veg_type in ('veg','egg','nonveg')),
  jain_friendly boolean not null,
  spice_level integer not null,
  allergens jsonb not null default '[]',
  price integer not null,
  prep_minutes integer not null,
  rating real not null
);
create index if not exists dishes_restaurant on dishes(restaurant_id);
create table if not exists carts (
  user_id text primary key references users(id) on delete cascade,
  restaurant_id text references restaurants(id),
  version integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists cart_items (
  user_id text not null references users(id) on delete cascade,
  dish_id text not null references dishes(id),
  quantity integer not null check (quantity between 1 and 50),
  added_at timestamptz not null default now(),
  primary key (user_id, dish_id)
);
create table if not exists confirmations (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  cart_hash text not null,
  total integer not null,
  needs_second_ok boolean not null,
  over_budget boolean not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create table if not exists orders (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  restaurant_id text not null references restaurants(id),
  items jsonb not null,
  subtotal integer not null,
  delivery_fee integer not null,
  platform_fee integer not null,
  taxes integer not null,
  total integer not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  prep_minutes integer not null,
  travel_minutes integer not null,
  eta_minutes integer not null,
  confirmation_id text unique not null references confirmations(id),
  placed_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancel_reason text
);
create index if not exists orders_user on orders(user_id, placed_at desc);
create table if not exists genie_sessions (
  user_id text primary key references users(id) on delete cascade,
  messages jsonb not null default '[]',
  state jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
`;

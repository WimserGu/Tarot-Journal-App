import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20260721181912_create_custom_spreads_and_reading_snapshots.sql'),
  'utf8',
).toLowerCase();

describe('custom spread migration security contract', () => {
  it('creates constrained RLS tables with explicit read-only grants', () => {
    expect(sql).toContain('create table public.custom_spreads');
    expect(sql).toContain('create table public.custom_spread_positions');
    expect(sql).toContain('custom_spreads_card_count_check');
    expect(sql).toContain('enable row level security');
    expect(sql).toContain('grant select on table public.custom_spreads to authenticated');
    expect(sql).not.toContain('grant insert on table public.custom_spreads to authenticated');
  });

  it('uses atomic RPCs, a per-user transaction lock and hardened execute grants', () => {
    expect(sql).toContain('create function public.save_custom_spread');
    expect(sql).toContain('pg_advisory_xact_lock');
    expect(sql).toContain("raise exception 'custom spread limit reached'");
    expect(sql).toContain('security definer set search_path=\'\'');
    expect(sql).toContain('revoke all on function public.save_custom_spread');
    expect(sql).toContain('grant execute on function public.save_custom_spread');
  });

  it('stores a deletion-safe Reading snapshot without changing built-in spread ids', () => {
    expect(sql).toContain('add column custom_spread_id uuid');
    expect(sql).toContain('add column custom_spread_snapshot jsonb');
    expect(sql).toContain('on delete set null');
    expect(sql).toContain('p_custom_spread_snapshot jsonb');
    expect(sql).toContain('readings_protect_custom_spread_snapshot');
    expect(sql).toContain('custom spread snapshot is immutable');
    expect(sql).not.toContain("spread_id in ('single-card','three-cards','situation','open','custom')");
  });
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20260713163935_draw_session_persistence.sql'),
  'utf8',
);
const atomicSql = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20260716133600_atomic_draw_session_persistence.sql'),
  'utf8',
);
const responseFixSql = readFileSync(
  resolve(
    process.cwd(),
    'supabase/migrations/20260717063607_fix_draw_session_rpc_card_response.sql',
  ),
  'utf8',
);

describe('DrawSession migration', () => {
  it('creates isolated session and card tables with one active draft per user', () => {
    expect(sql).toMatch(/create table public\.draw_sessions/i);
    expect(sql).toMatch(/create table public\.draw_session_cards/i);
    expect(sql).toMatch(/draw_sessions_one_draft_per_user_idx/i);
    expect(sql).toMatch(/enable row level security/i);
  });

  it('does not alter the existing Reading schema', () => {
    expect(sql).not.toMatch(/alter table public\.readings/i);
    expect(sql).not.toMatch(/alter table public\.reading_cards/i);
  });
});

describe('atomic DrawSession migration', () => {
  it('adds only an internal optimistic version and the two approved RPCs', () => {
    expect(atomicSql).toMatch(/add column version bigint not null default 0/i);
    expect(atomicSql).toMatch(/internal optimistic concurrency field/i);
    expect(atomicSql).toMatch(/create function public\.persist_draw_session_draft/i);
    expect(atomicSql).toMatch(/create function public\.finalize_draw_session/i);
    expect(atomicSql).not.toMatch(/create table .*mutation/i);
    expect(atomicSql).not.toMatch(/save_draw_session_draft/i);
    expect(atomicSql).not.toMatch(/upsert_draw_session_draft/i);
  });

  it('makes child mutation draft-only and removes obsolete direct writes', () => {
    expect(atomicSql).toMatch(/draw_session_cards_enforce_lifecycle/i);
    expect(atomicSql).toMatch(/v_parent_status <> 'draft'/i);
    expect(atomicSql).toMatch(/grant select, delete on table public\.draw_sessions/i);
    expect(atomicSql).toMatch(/grant select on table public\.draw_session_cards/i);
    expect(atomicSql).toMatch(/drop policy if exists draw_sessions_update_own/i);
    expect(atomicSql).toMatch(/drop policy if exists draw_session_cards_delete_own/i);
  });

  it('hardens RPC ownership and keeps Reading behavior out of scope', () => {
    expect(atomicSql).toMatch(/security definer\s+set search_path = ''/i);
    expect(atomicSql).toMatch(/v_user_id uuid := \(select auth\.uid\(\)\)/i);
    expect(atomicSql).toMatch(/grant execute on function public\.persist_draw_session_draft/i);
    expect(atomicSql).toMatch(/revoke all on function public\.finalize_draw_session/i);
    expect(atomicSql).not.toMatch(/alter table public\.readings/i);
    expect(atomicSql).not.toMatch(/alter table public\.reading_cards/i);
  });

  it('documents canonical equality as internal and not user-visible', () => {
    expect(atomicSql).toMatch(/canonical equality are internal/i);
    expect(atomicSql).toMatch(/must never be shown in product ui/i);
  });
});

describe('DrawSession RPC card response fix', () => {
  it('preserves the atomic implementations behind non-callable core functions', () => {
    expect(responseFixSql).toMatch(/rename to persist_draw_session_draft_core/i);
    expect(responseFixSql).toMatch(/rename to finalize_draw_session_core/i);
    expect(responseFixSql).toMatch(
      /revoke all on function public\.persist_draw_session_draft_core/i,
    );
    expect(responseFixSql).toMatch(/revoke all on function public\.finalize_draw_session_core/i);
  });

  it('returns complete persisted card identities from both public RPCs', () => {
    expect(responseFixSql).toMatch(/create function public\.draw_session_card_response/i);
    expect(responseFixSql).toMatch(/'id', card\.id/i);
    expect(responseFixSql).toMatch(/'draw_session_id', card\.draw_session_id/i);
    expect(
      responseFixSql.match(/public\.draw_session_card_response\(v_session_id\)/gi),
    ).toHaveLength(2);
  });

  it('keeps the response adapter private and restores only authenticated RPC access', () => {
    expect(responseFixSql).toMatch(
      /revoke all on function public\.draw_session_card_response\(uuid\)/i,
    );
    expect(responseFixSql).toMatch(/grant execute on function public\.persist_draw_session_draft/i);
    expect(responseFixSql).toMatch(/grant execute on function public\.finalize_draw_session/i);
  });
});

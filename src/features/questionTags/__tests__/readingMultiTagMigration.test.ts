import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
  join(
    process.cwd(),
    'supabase',
    'migrations',
    '20260731120000_reading_multiple_question_tags.sql',
  ),
  'utf8',
);

describe('Reading multiple question tags migration', () => {
  it('creates an owned many-to-many table with RLS and explicit privileges', () => {
    expect(sql).toContain('create table public.reading_question_tags');
    expect(sql).toContain('primary key (reading_id, question_tag_id)');
    expect(sql).toContain('foreign key (reading_id, topic_id, user_id)');
    expect(sql).toContain('foreign key (question_tag_id, topic_id, user_id)');
    expect(sql).toContain('alter table public.reading_question_tags enable row level security');
    expect(sql).toContain('grant select, insert, delete on public.reading_question_tags');
    expect(sql).toContain('revoke all on public.reading_question_tags from anon');
  });

  it('backfills the legacy single tag without deleting the compatibility field', () => {
    expect(sql).toContain('where question_tag_id is not null and topic_id is not null');
    expect(sql).not.toContain('drop column question_tag_id');
  });

  it('uses atomic RPCs for create, update, and batch append', () => {
    expect(sql).toContain('create function public.create_reading_with_cards_multi_tag');
    expect(sql).toContain('create function public.update_reading_with_cards_multi_tag');
    expect(sql).toContain('create function public.add_question_tags_to_readings');
    expect(sql).toContain('on conflict (reading_id, question_tag_id) do nothing');
  });

  it('keeps legacy single-tag writers synchronized without collapsing new multi-tag writes', () => {
    expect(sql).toContain('create function public.sync_legacy_reading_question_tag()');
    expect(sql).toContain('create trigger readings_sync_legacy_question_tag_insert');
    expect(sql).toContain('create trigger readings_sync_legacy_question_tag_update');
    expect(sql).toContain("set_config('app.multi_tag_write', 'on', true)");
    expect(sql).toContain('deferrable initially deferred');
    expect(sql).toContain('array_agg(tag_id order by first_ordinal)');
  });
});

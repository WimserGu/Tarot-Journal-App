-- Standardize user-authored journal prose at 250 characters.
-- NOT VALID preserves historical text that may already exceed the new product limit,
-- while PostgreSQL still enforces the constraint for new and updated rows.

alter table public.topics
  drop constraint if exists topics_description_check,
  add constraint topics_description_check
    check (description is null or char_length(description) <= 250) not valid;

alter table public.readings
  drop constraint if exists readings_interpretation_check,
  drop constraint if exists readings_feedback_check,
  add constraint readings_interpretation_check
    check (interpretation is null or char_length(interpretation) <= 250) not valid,
  add constraint readings_feedback_check
    check (reality_feedback is null or char_length(reality_feedback) <= 250) not valid;

alter table public.reading_cards
  drop constraint if exists reading_cards_interpretation_check,
  add constraint reading_cards_interpretation_check
    check (interpretation is null or char_length(interpretation) <= 250) not valid;

alter table public.reading_follow_ups
  drop constraint if exists reading_follow_ups_reflection_check,
  add constraint reading_follow_ups_reflection_check
    check (reflection is null or char_length(reflection) <= 250) not valid;

alter table public.reviews
  drop constraint if exists reviews_summary_check,
  add constraint reviews_summary_check
    check (personal_summary is null or char_length(personal_summary) <= 250) not valid;

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  MOCK_QUESTION_IDS,
  MOCK_TOPIC_IDS,
  mockQuestionTemplates,
  mockReadingCards,
  mockReadings,
  mockTopics,
} from '../../../domain/mockData';
import { tarotCards } from '../../../domain/tarotCards';
import type { HomeDataInput } from '../homeData';
import {
  buildHomeFocusPickerOptions,
  resolveHomeFocusModel,
} from '../homeFocusModel';

const timeZone = 'Africa/Nairobi';

function input(overrides: Partial<HomeDataInput> = {}): HomeDataInput {
  return {
    now: new Date('2026-07-10T12:00:00.000Z'),
    time_zone: timeZone,
    topics: mockTopics,
    question_templates: mockQuestionTemplates,
    readings: mockReadings,
    reading_cards: mockReadingCards,
    tarot_cards: tarotCards,
    ...overrides,
  };
}

describe('home focus model', () => {
  it('defaults to the latest completed Reading and handles a new-user empty state', () => {
    const latest = resolveHomeFocusModel({ mode: 'latest-reading' }, input());
    expect(latest.content).toMatchObject({
      kind: 'latest-reading',
      reading: { reading: { id: mockReadings[0]?.id } },
    });

    const empty = resolveHomeFocusModel(
      { mode: 'latest-reading' },
      input({ readings: [], reading_cards: [] }),
    );
    expect(empty.content).toEqual({ kind: 'latest-reading', reading: null });
  });

  it('shows a selected daily question before it has a Reading today', () => {
    const model = resolveHomeFocusModel(
      {
        mode: 'daily-question',
        questionTemplateId: MOCK_QUESTION_IDS.thesisProgress,
      },
      input(),
    );

    expect(model.content).toMatchObject({
      kind: 'daily-question',
      questionTemplate: { id: MOCK_QUESTION_IDS.thesisProgress },
      todayReading: null,
    });
  });

  it('uses the latest formal Reading for the selected question on the local day', () => {
    const base = mockReadings[0]!;
    const earlier = {
      ...base,
      id: 'today-earlier',
      reading_at: '2026-07-10T09:00:00.000Z',
    };
    const latestFormal = {
      ...base,
      id: 'today-latest-formal',
      reading_at: '2026-07-10T11:00:00.000Z',
    };
    const laterDraft = {
      ...base,
      id: 'today-later-draft',
      reading_at: '2026-07-10T11:30:00.000Z',
      status: 'draft' as const,
    };
    const model = resolveHomeFocusModel(
      {
        mode: 'daily-question',
        questionTemplateId: base.question_template_id!,
      },
      input({ readings: [earlier, latestFormal, laterDraft] }),
    );

    expect(model.content).toMatchObject({
      kind: 'daily-question',
      todayReading: { reading: { id: 'today-latest-formal' } },
    });
  });

  it('uses the configured timezone instead of the UTC date boundary', () => {
    const base = mockReadings[0]!;
    const nearMidnight = {
      ...base,
      id: 'nairobi-next-day',
      reading_at: '2026-07-10T22:15:00.000Z',
    };
    const model = resolveHomeFocusModel(
      {
        mode: 'daily-question',
        questionTemplateId: base.question_template_id!,
      },
      input({
        now: new Date('2026-07-10T23:00:00.000Z'),
        readings: [nearMidnight],
      }),
    );

    expect(model.content).toMatchObject({
      kind: 'daily-question',
      todayReading: { reading: { id: 'nairobi-next-day' } },
    });
  });

  it('shows a selected Topic with or without Reading history', () => {
    const withHistory = resolveHomeFocusModel(
      { mode: 'pinned-topic', topicId: MOCK_TOPIC_IDS.thesis },
      input(),
    );
    expect(withHistory.content).toMatchObject({
      kind: 'pinned-topic',
      recordCount: 3,
      latestReading: { reading: { id: mockReadings[0]?.id } },
    });

    const withoutHistory = resolveHomeFocusModel(
      { mode: 'pinned-topic', topicId: MOCK_TOPIC_IDS.career },
      input(),
    );
    expect(withoutHistory.content).toMatchObject({
      kind: 'pinned-topic',
      recordCount: 0,
      latestReading: null,
    });
  });

  it('falls back safely when the selected Topic is deleted', () => {
    const model = resolveHomeFocusModel(
      { mode: 'pinned-topic', topicId: MOCK_TOPIC_IDS.thesis },
      input({
        topics: mockTopics.filter((topic) => topic.id !== MOCK_TOPIC_IDS.thesis),
      }),
    );

    expect(model.fallbackReason).toBe('topic-unavailable');
    expect(model.effectivePreference).toEqual({ mode: 'latest-reading' });
    expect(model.content.kind).toBe('latest-reading');
  });

  it('shows a selected favorite and falls back after un-favorite or deletion', () => {
    const favorite = mockReadings.find((reading) => reading.is_favorite)!;
    const selected = resolveHomeFocusModel(
      { mode: 'pinned-reading', readingId: favorite.id },
      input(),
    );
    expect(selected.content).toMatchObject({
      kind: 'pinned-reading',
      reading: { reading: { id: favorite.id } },
    });

    const unavailable = resolveHomeFocusModel(
      { mode: 'pinned-reading', readingId: favorite.id },
      input({
        readings: mockReadings.map((reading) =>
          reading.id === favorite.id ? { ...reading, is_favorite: false } : reading,
        ),
      }),
    );
    expect(unavailable.fallbackReason).toBe('favorite-reading-unavailable');

    const deleted = resolveHomeFocusModel(
      { mode: 'pinned-reading', readingId: favorite.id },
      input({ readings: mockReadings.filter((reading) => reading.id !== favorite.id) }),
    );
    expect(deleted.fallbackReason).toBe('favorite-reading-unavailable');
  });

  it('keeps an explicitly favorited draft available and shows its status', () => {
    const draft = { ...mockReadings.at(-1)!, is_favorite: true };
    const model = resolveHomeFocusModel(
      { mode: 'pinned-reading', readingId: draft.id },
      input({ readings: [...mockReadings.slice(0, -1), draft] }),
    );

    expect(model.content).toMatchObject({
      kind: 'pinned-reading',
      reading: { reading: { id: draft.id, status: 'draft' } },
    });
  });

  it('offers only valid fixed questions, active Topics, and completed favorites', () => {
    const options = buildHomeFocusPickerOptions(input());

    expect(options.dailyQuestions.every((option) => option.id.length > 0)).toBe(true);
    expect(options.topics.some((option) => option.id === MOCK_TOPIC_IDS.thesis)).toBe(true);
    expect(options.favoriteReadings).toHaveLength(2);
    expect(
      options.favoriteReadings.every((option) =>
        mockReadings.some(
          (reading) =>
            reading.id === option.id &&
            reading.is_favorite,
        ),
      ),
    ).toBe(true);
  });
});

describe('Home focus UI integration', () => {
  const homeSource = readFileSync(resolve(process.cwd(), 'app/(tabs)/index.tsx'), 'utf8');
  const cardSource = readFileSync(
    resolve(process.cwd(), 'src/features/home/components/HomeFocusCard.tsx'),
    'utf8',
  );
  const questionDeckSource = readFileSync(
    resolve(process.cwd(), 'src/features/home/components/TodayQuestionDeck.tsx'),
    'utf8',
  );

  it('keeps the approved Home modules without the pending follow-up window', () => {
    expect(homeSource).toContain('HomeFocusPickerModal');
    expect(homeSource).toContain('TodayQuestionDeck');
    expect(homeSource).toContain('TopicSummaryCard');
    expect(homeSource).not.toContain('usePendingFollowUps');
    expect(homeSource).not.toContain('title="待回顾"');
    expect(homeSource).toContain("t('home.focus.settingsAccessibility')");
    expect(questionDeckSource).toContain('height: cardSize.height');
    expect(questionDeckSource).not.toContain('onEdit={() => undefined}');
    expect(questionDeckSource).toContain('borderBottomWidth: 1');
    expect(questionDeckSource).toContain('borderRightWidth: 1');
    expect(questionDeckSource).not.toContain('{ scale: 1 - depth');
    expect(questionDeckSource).toContain('const MAX_VISIBLE_DECK_LAYERS = 3');
    expect(questionDeckSource).toContain('MAX_VISIBLE_DECK_LAYERS - 1');
    expect(questionDeckSource).toContain('const DECK_HORIZONTAL_LAYER_OFFSET = 5');
    expect(questionDeckSource).toContain('const DECK_VERTICAL_LAYER_OFFSET = 8');
    expect(questionDeckSource).toContain('right: DECK_RIGHT_GUTTER');
    expect(questionDeckSource).not.toContain('translateX.setValue(-distance)');
    expect(questionDeckSource).toContain('Easing.out(Easing.cubic)');
    expect(questionDeckSource).toContain("outputRange: ['-2.6deg', '0deg', '2.6deg']");
    expect(questionDeckSource).toContain('outputRange: [-18, 0, -12]');
    expect(questionDeckSource).not.toContain('previewIndex');
    expect(questionDeckSource).toContain('Animated.delay(30)');
    expect(questionDeckSource).toContain('opacity: cardOpacity');
  });

  it('provides Loading, Empty, Error, and all four action states', () => {
    expect(cardSource).toContain('props.loading');
    expect(cardSource).toContain('props.error');
    expect(cardSource).toContain("t('home.focus.noRecords')");
    expect(cardSource).toContain("t('home.focus.startTodayDraw')");
    expect(cardSource).toContain("'home.focus.openTopic'");
    expect(cardSource).toContain("t('home.focus.openFavorite')");
  });
});

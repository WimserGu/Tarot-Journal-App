import { afterEach, describe, expect, it } from 'vitest';

import {
  createDrawSession,
  drawSessionCardsForReading,
  drawSessionCardsToForm,
  getActiveDrawSession,
  linkActiveDrawSession,
  preferCurrentDrawSession,
  setActiveDrawSession,
} from '../drawSessionStore';
import { DEFAULT_DRAW_CONFIGURATION, type DrawResult, type DrawSession } from '../drawTypes';

const cards = [
  {
    id: 'drawn-1' as const,
    tarotCardId: 0,
    positionIndex: 0,
    spreadPositionId: 'single-card.reflection',
    orientation: 'reversed' as const,
    reversalVariant: 'left' as const,
    source: 'drawn' as const,
  },
];

const result: DrawResult = {
  cards,
  configuration: DEFAULT_DRAW_CONFIGURATION,
  createdAt: '2026-07-13T10:00:00.000Z',
};

afterEach(() => setActiveDrawSession(null));

describe('temporary DrawSession coordination', () => {
  it('creates a serializable session and preserves drawn provenance', () => {
    const session = createDrawSession(result);
    expect(session.createdAt).toBe('2026-07-13T10:00:00.000Z');
    expect(session.cards[0]).toMatchObject({ source: 'drawn', drawSessionId: session.id });
    expect(session.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('maps the session into the existing Reading form card model', () => {
    const session = createDrawSession(result);
    expect(drawSessionCardsToForm(session)[0]).toMatchObject({
      tarot_card_id: 0,
      orientation: 'reversed',
      reversalVariant: 'left',
      source: 'drawn',
      drawSessionId: session.id,
    });
  });
  it('removes free-table position ids when mapping to a Reading without a spread', () => {
    const baseSession = createDrawSession(result);
    const freeTableSession = {
      ...baseSession,
      spreadId: null,
      configuration: {
        ...DEFAULT_DRAW_CONFIGURATION,
        spreadId: 'free-table',
        spreadPositionIds: ['free-table.1'],
      },
      cards: [
        {
          ...baseSession.cards[0]!,
          spreadPositionId: 'free-table.1',
          positionSnapshot: 'Card 1',
        },
      ],
    } satisfies DrawSession;

    expect(drawSessionCardsToForm(freeTableSession)[0]).toMatchObject({
      position_name: 'Card 1',
      spreadPositionId: null,
      source: 'drawn',
      drawSessionId: freeTableSession.cards[0]!.drawSessionId,
    });
  });
  it('restores every drawn card when the form handoff contains only a partial array', () => {
    const baseSession = createDrawSession(result);
    const session = {
      ...baseSession,
      cards: [
        ...baseSession.cards,
        {
          ...baseSession.cards[0]!,
          id: 'drawn-2',
          positionIndex: 1,
          tarotCardId: 1,
        },
      ],
    } satisfies DrawSession;

    const restored = drawSessionCardsForReading(session, drawSessionCardsToForm(session).slice(0, 1));

    expect(restored.map((card) => card.tarot_card_id)).toEqual([0, 1]);
    expect(restored.every((card) => card.source === 'drawn')).toBe(true);
    expect(restored.every((card) => card.drawSessionId === session.id)).toBe(true);
  });

  it('keeps same-card edits while still using the DrawSession card identity', () => {
    const session = createDrawSession(result);
    const formCards = drawSessionCardsToForm(session).map((card) => ({
      ...card,
      position_name: '我在记录中的位置',
      interpretation: '这张牌的补充解释',
    }));

    expect(drawSessionCardsForReading(session, formCards)[0]).toMatchObject({
      tarot_card_id: 0,
      position_name: '我在记录中的位置',
      interpretation: '这张牌的补充解释',
      drawSessionId: session.id,
    });
  });
  it('links the in-memory session after Reading save', () => {
    const session = createDrawSession(result);
    setActiveDrawSession(session);
    linkActiveDrawSession('reading-1');
    expect(getActiveDrawSession(session.id)?.linkedReadingId).toBe('reading-1');
  });
  it('discards an unsaved session without persistence', () => {
    const session = createDrawSession(result);
    setActiveDrawSession(session);
    setActiveDrawSession(null);
    expect(getActiveDrawSession()).toBeNull();
  });

  it('prefers the current draft when the persisted snapshot is briefly stale', () => {
    const persisted = createDrawSession(result);
    const current = {
      ...persisted,
      cards: [
        ...persisted.cards,
        {
          ...persisted.cards[0]!,
          id: 'drawn-2',
          positionIndex: 1,
        },
      ],
    };

    expect(preferCurrentDrawSession(persisted, current)).toBe(current);
    expect(preferCurrentDrawSession({ ...persisted, status: 'saved' }, current)).toEqual(
      expect.objectContaining({ status: 'saved' }),
    );
  });
});

import { describe, expect, it, vi } from 'vitest';

import {
  buildAIPromptText as buildReadingCopyText,
  buildPlainCopyText,
  canCopyRevealedReading,
  COPY_READING_FEEDBACK,
  copyReadingText,
  readingCopyFeedback,
  readingCopyOrientationLabel,
  readingCopySpreadType,
  type BuildReadingCopyTextInput,
  type ReadingCopyCard,
} from '../copyReadingPrompt';

const card = (value: Partial<ReadingCopyCard> = {}): ReadingCopyCard => ({
  cardName: '圣杯十',
  orientation: 'upright',
  reversalVariant: null,
  order: 1,
  ...value,
});

const input = (value: Partial<BuildReadingCopyTextInput> = {}): BuildReadingCopyTextInput => ({
  question: '这件事目前最值得关注什么？',
  spreadType: 'single',
  spreadName: '单牌阵',
  orientationMode: 'standard',
  cards: [card()],
  ...value,
});

describe('reading copy prompt', () => {
  it('classifies the built-in Situation spread as a three-card spread', () => {
    expect(readingCopySpreadType('situation')).toBe('three-card');
  });

  it('builds an English AI template while preserving user-authored text', () => {
    const text = buildReadingCopyText(
      input({
        language: 'en',
        question: '这段关系目前最值得关注什么？',
        spreadType: 'custom',
        spreadName: '关系路径',
        spreadDescription: '观察关系从当下走向下一阶段。',
        overallInterpretation: '我感觉双方都需要放慢节奏。',
        orientationMode: 'dual',
        cards: [
          card({
            cardName: 'Three of Cups',
            interpretation: '这张牌让我想到重新建立信任。',
            orientation: 'reversed',
            positionDescription: 'How the relationship is functioning now.',
            positionName: 'Current dynamic',
            reversalVariant: 'left',
          }),
        ],
      }),
    );

    expect(text).toContain('[TAROT QUESTION]\n这段关系目前最值得关注什么？');
    expect(text).toContain('[SPREAD]\n关系路径');
    expect(text).toContain(
      'Original spread description: 观察关系从当下走向下一阶段。',
    );
    expect(text).toContain(
      '1. Current dynamic: Three of Cups | Left-rotation reversal (upright energy underexpressed)',
    );
    expect(text).toContain('User note: 这张牌让我想到重新建立信任。');
    expect(text).toContain('[OVERALL INTERPRETATION]\n我感觉双方都需要放慢节奏。');
    expect(text).toContain('[INTERPRETATION GUIDELINES]');
    expect(text).toContain('General rules:');
    expect(text).not.toContain('【');
  });

  it('builds English plain copy labels and brief orientation terms', () => {
    const text = buildPlainCopyText(
      input({
        language: 'en',
        question: 'What should I notice?',
        orientationMode: 'dual',
        cards: [
          card({
            cardName: 'The Moon',
            interpretation: 'Notice what remains unclear.',
            orientation: 'reversed',
            positionName: 'Focus',
            reversalVariant: 'right',
          }),
        ],
      }),
    );

    expect(text).toContain('Question:\nWhat should I notice?');
    expect(text).toContain('Focus:\nThe Moon | Right-rotation reversal');
    expect(text).toContain('Interpretation: Notice what remains unclear.');
  });

  it('builds a minimal unpositioned plain copy without AI instructions', () => {
    const text = buildPlainCopyText(
      input({
        question: '看看室友对我的感受',
        orientationMode: 'dual',
        spreadType: 'free',
        cards: [
          card({
            cardName: '圣杯国王',
            orientation: 'reversed',
            reversalVariant: 'left',
            order: 1,
          }),
          card({
            cardName: '宝剑国王',
            orientation: 'reversed',
            reversalVariant: 'right',
            order: 2,
          }),
          card({
            cardName: '倒吊人',
            orientation: 'reversed',
            reversalVariant: 'right',
            order: 3,
          }),
        ],
      }),
    );

    expect(text).toBe(
      [
        '问题：',
        '看看室友对我的感受',
        '',
        '圣杯国王｜左旋逆位',
        '宝剑国王｜右旋逆位',
        '倒吊人｜右旋逆位',
      ].join('\n'),
    );
    expect(text).not.toMatch(/AI|解读|规则|能量|牌阵|说明/);
  });

  it('keeps position names but omits position descriptions in plain copy', () => {
    const text = buildPlainCopyText(
      input({
        question: null,
        spreadType: 'custom',
        cards: [
          card({
            cardName: '圣杯三',
            positionName: '她的真实想法',
            positionDescription: '她目前如何理解这段关系。',
            order: 1,
          }),
          card({
            cardName: '圣杯八',
            positionName: '她的下一步计划',
            positionDescription: '她接下来倾向采取的方向。',
            order: 2,
          }),
        ],
      }),
    );

    expect(text).toBe(
      ['牌阵：单牌阵', '', '她的真实想法：', '圣杯三｜正位', '', '她的下一步计划：', '圣杯八｜正位'].join('\n'),
    );
    expect(text).not.toContain('问题：');
    expect(text).not.toContain('牌位含义');
    expect(text).not.toContain('她目前如何理解这段关系');
  });

  it('builds a single-card prompt in upright-only mode', () => {
    const text = buildReadingCopyText(
      input({
        orientationMode: 'disabled',
        cards: [
          card({
            positionName: '今日指引',
            positionDescription: '今天最值得关注的核心能量。',
          }),
        ],
      }),
    );

    expect(text).toContain('【塔罗问题】\n这件事目前最值得关注什么？');
    expect(text).toContain('本次抽牌仅使用正位');
    expect(text).toContain('1. 今日指引：圣杯十｜正位');
    expect(text).toContain('牌位含义：今天最值得关注的核心能量。');
  });

  it('uses ordinary reversed wording without left/right semantics', () => {
    const text = buildReadingCopyText(
      input({
        cards: [card({ orientation: 'reversed', reversalVariant: 'left' })],
      }),
    );

    expect(text).toContain('圣杯十｜逆位');
    expect(text).not.toContain('左旋逆位（正位能量减弱）');
    expect(text).not.toContain('右旋逆位（正位能量过强）');
    expect(readingCopyOrientationLabel('standard', 'reversed', 'right')).toBe('逆位');
  });

  it('preserves fixed positions and meanings in a three-card spread', () => {
    const text = buildReadingCopyText(
      input({
        spreadType: 'three-card',
        spreadName: '过去／现在／未来',
        cards: [
          card({
            cardName: '愚人',
            positionName: '过去',
            positionDescription: '形成当前情况的背景。',
            order: 1,
          }),
          card({
            cardName: '魔术师',
            positionName: '现在',
            positionDescription: '当前的主要动力。',
            order: 2,
          }),
          card({
            cardName: '星星',
            positionName: '未来',
            positionDescription: '可能的发展方向。',
            order: 3,
          }),
        ],
      }),
    );

    expect(text).toContain('1. 过去：愚人｜正位');
    expect(text).toContain('牌位含义：当前的主要动力。');
    expect(text).toContain('3. 未来：星星｜正位');
  });

  it('uses card order rather than inventing positions for an unpositioned three-card spread', () => {
    const text = buildReadingCopyText(
      input({
        spreadType: 'three-card',
        cards: [
          card({ cardName: '权杖一', order: 1 }),
          card({ cardName: '权杖二', order: 2 }),
          card({ cardName: '权杖三', order: 3 }),
        ],
      }),
    );

    expect(text).toContain('1. 第1张：权杖一｜正位');
    expect(text).toContain('2. 第2张：权杖二｜正位');
    expect(text).not.toContain('过去：');
    expect(text).not.toContain('现在：');
    expect(text).not.toContain('未来：');
  });

  it('preserves custom spread position names and descriptions', () => {
    const text = buildReadingCopyText(
      input({
        spreadType: 'custom',
        spreadName: '关系动态',
        spreadDescription: '观察关系从当下走向下一阶段。',
        cards: [
          card({
            cardName: '圣杯三',
            positionName: '她的真实想法',
            positionDescription: '她目前如何理解这段关系。',
            order: 1,
          }),
          card({
            cardName: '圣杯八',
            positionName: '她的下一步计划',
            positionDescription: '她接下来倾向采取的方向。',
            order: 2,
          }),
        ],
      }),
    );

    expect(text).toContain('【牌阵】\n关系动态');
    expect(text).toContain('牌阵原始说明：观察关系从当下走向下一阶段。');
    expect(text).toContain(
      '牌位说明：\n1. 她的真实想法：她目前如何理解这段关系。\n2. 她的下一步计划：她接下来倾向采取的方向。',
    );
    expect(text).toContain('她的真实想法：圣杯三｜正位');
    expect(text).toContain('牌位含义：她接下来倾向采取的方向。');
  });

  it('builds a five-card free spread without assigning fixed positions', () => {
    const text = buildReadingCopyText(
      input({
        spreadType: 'free',
        spreadName: '自由牌阵',
        cards: ['圣杯三', '圣杯八', '宝剑五', '星币六', '圣杯六'].map((cardName, index) =>
          card({ cardName, order: index + 1 }),
        ),
      }),
    );

    expect(text).toContain('5. 圣杯六｜正位');
    expect(text).toContain('这是自由抽牌，没有预设固定牌位');
    expect(text).not.toContain('过去：');
    expect(text).not.toContain('现在：');
    expect(text).not.toContain('未来：');
  });

  it('describes a dual-mode left reversal as weakened upright energy', () => {
    const text = buildReadingCopyText(
      input({
        orientationMode: 'dual',
        cards: [card({ orientation: 'reversed', reversalVariant: 'left' })],
      }),
    );

    expect(text).toContain('圣杯十｜左旋逆位（正位能量减弱）');
    expect(text).toContain('请优先从“能量不足”理解');
  });

  it('describes a dual-mode right reversal as excessive upright energy', () => {
    const text = buildReadingCopyText(
      input({
        orientationMode: 'dual',
        cards: [card({ orientation: 'reversed', reversalVariant: 'right' })],
      }),
    );

    expect(text).toContain('圣杯十｜右旋逆位（正位能量过强）');
    expect(text).toContain('请优先从“能量过量”理解');
  });

  it('keeps upright, left and right states distinct in one reading', () => {
    const text = buildReadingCopyText(
      input({
        orientationMode: 'dual',
        spreadType: 'free',
        cards: [
          card({ cardName: '太阳', order: 1 }),
          card({
            cardName: '月亮',
            orientation: 'reversed',
            reversalVariant: 'left',
            order: 2,
          }),
          card({
            cardName: '星星',
            orientation: 'reversed',
            reversalVariant: 'right',
            order: 3,
          }),
        ],
      }),
    );

    expect(text).toContain('太阳｜正位');
    expect(text).toContain('月亮｜左旋逆位（正位能量减弱）');
    expect(text).toContain('星星｜右旋逆位（正位能量过强）');
  });

  it('omits the question block when the question is blank', () => {
    const text = buildReadingCopyText(input({ question: '   ' }));

    expect(text).not.toContain('【塔罗问题】');
    expect(text).toContain('【牌阵】');
  });

  it('does not emit an empty position-description line', () => {
    const text = buildReadingCopyText(
      input({
        cards: [card({ positionName: '提示', positionDescription: '   ' })],
      }),
    );

    expect(text).toContain('1. 提示：圣杯十｜正位');
    expect(text).not.toContain('牌位含义：\n');
  });

  it('sorts cards by their saved order without leaking internal identifiers', () => {
    const text = buildReadingCopyText(
      input({
        spreadType: 'free',
        cards: [
          card({ cardName: '第三张', order: 3 }),
          card({ cardName: '第一张', order: 1 }),
          card({ cardName: '第二张', order: 2 }),
        ],
      }),
    );

    expect(text.indexOf('第一张｜')).toBeLessThan(text.indexOf('第二张｜'));
    expect(text.indexOf('第二张｜')).toBeLessThan(text.indexOf('第三张｜'));
    expect(text).not.toMatch(/user_id|session_id|spread_id|tarot_card_id/i);
  });

  it('requires every expected card to be complete and revealed before copying', () => {
    const threeCards = input({
      spreadType: 'three-card',
      cards: [card({ order: 1 }), card({ order: 2 }), card({ order: 3 })],
    });

    expect(canCopyRevealedReading(threeCards, [1, 2], 3)).toBe(false);
    expect(canCopyRevealedReading(threeCards, [1, 2, 3], 3)).toBe(true);
    expect(canCopyRevealedReading(input({ cards: [card({ cardName: '' })] }), [1], 1)).toBe(false);
  });

  it('reports Clipboard success and failure without sending data elsewhere', async () => {
    const write = vi.fn(async (_value: string) => undefined);
    await expect(copyReadingText(input(), buildReadingCopyText, write)).resolves.toBe('success');
    expect(write).toHaveBeenCalledOnce();
    expect(write.mock.calls[0]?.[0]).toContain('【抽牌结果】');
    expect(COPY_READING_FEEDBACK.plainSuccess).toBe('已复制牌面');
    expect(COPY_READING_FEEDBACK.aiSuccess).toBe('已复制 AI 解读内容');
    expect(readingCopyFeedback('en')).toEqual({
      unavailable: 'The cards are not ready to copy',
      plainSuccess: 'Cards copied',
      aiSuccess: 'AI interpretation content copied',
      failure: 'Could not copy. Please try again later',
    });

    const failingWrite = vi.fn(async (_value: string) => {
      throw new Error('Clipboard unavailable');
    });
    await expect(copyReadingText(input(), buildPlainCopyText, failingWrite)).resolves.toBe(
      'failure',
    );
    await expect(copyReadingText(input(), buildPlainCopyText, async () => false)).resolves.toBe(
      'failure',
    );
    expect(COPY_READING_FEEDBACK.failure).toBe('复制失败，请稍后重试');
  });
});

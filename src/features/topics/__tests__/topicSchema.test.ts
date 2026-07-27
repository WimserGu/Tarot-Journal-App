import { describe, expect, it } from 'vitest';

import { topicFormSchema, topicFormSchemaForLanguage } from '../topicSchema';

describe('topicFormSchema', () => {
  it('rejects a name that is only whitespace', () => {
    const result = topicFormSchema.safeParse({
      name: '   ',
      description: '',
      icon: 'book',
      isPinned: false,
    });

    expect(result.success).toBe(false);
  });

  it('trims valid text fields before they reach a repository', () => {
    const result = topicFormSchema.parse({
      name: '  论文进展  ',
      description: '  记录写作节奏。  ',
      icon: 'book',
      isPinned: true,
    });

    expect(result).toEqual({
      name: '论文进展',
      description: '记录写作节奏。',
      icon: 'book',
      isPinned: true,
    });
  });

  it('limits the Topic record description to 250 characters', () => {
    expect(
      topicFormSchema.safeParse({
        name: '长期议题',
        description: '记'.repeat(251),
        icon: 'book',
        isPinned: false,
      }).success,
    ).toBe(false);
  });

  it('returns localized validation messages without changing validation rules', () => {
    const result = topicFormSchemaForLanguage('en').safeParse({
      name: ' ',
      description: '',
      icon: 'book',
      isPinned: false,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('Enter a Topic name.');
    }
  });
});

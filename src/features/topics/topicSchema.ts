import { z } from 'zod';
import { RECORD_TEXT_MAX_LENGTH } from '../../domain/recordText';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

import { topicIconValues } from './topicConstants';

export function topicFormSchemaForLanguage(language: AppLanguage = 'zh-CN') {
  const messages =
    (language === 'en' ? en.topics.form.validation : zhCN.topics.form.validation);
  return z.object({
  name: z.string().trim().min(1, messages.nameRequired).max(120, messages.nameMax),
  description: z
    .string()
    .trim()
    .max(
      RECORD_TEXT_MAX_LENGTH,
      messages.descriptionMax.replace('{{count}}', String(RECORD_TEXT_MAX_LENGTH)),
    ),
  icon: z.enum(topicIconValues),
  isPinned: z.boolean(),
});
}

export const topicFormSchema = topicFormSchemaForLanguage();
export type TopicFormValues = z.infer<ReturnType<typeof topicFormSchemaForLanguage>>;

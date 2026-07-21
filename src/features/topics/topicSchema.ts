import { z } from 'zod';
import { RECORD_TEXT_MAX_LENGTH } from '../../domain/recordText';

import { topicIconValues } from './topicConstants';

export const topicFormSchema = z.object({
  name: z.string().trim().min(1, '请输入议题名称。').max(120, '议题名称不能超过 120 个字符。'),
  description: z
    .string()
    .trim()
    .max(RECORD_TEXT_MAX_LENGTH, `说明不能超过 ${RECORD_TEXT_MAX_LENGTH} 个字符。`),
  icon: z.enum(topicIconValues),
  isPinned: z.boolean(),
});

export type TopicFormValues = z.infer<typeof topicFormSchema>;

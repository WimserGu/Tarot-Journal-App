import { tarotCards } from '../../domain/tarotCards';
import { findTarotCardByName } from '../../domain/readingUtils';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export type ImportWarning = { code: string; message: string; field?: string };
export type ImportCardCandidate = {
  tarotCardId: number | null;
  rawCardName: string;
  orientation: 'upright' | 'reversed' | null;
  reversalVariant: 'left' | 'right' | null;
  warnings: ImportWarning[];
};
export type ImportReadingCandidate = {
  importId: string;
  sourceOrder: number;
  date: string | null;
  topicText: string | null;
  question: string;
  cards: ImportCardCandidate[];
  notes: string | null;
  warnings: ImportWarning[];
  isValid: boolean;
  excluded: boolean;
};
export type ImportParseResult = {
  readings: ImportReadingCandidate[];
  globalWarnings: ImportWarning[];
};
const required = ['Date', 'Topic', 'Question', 'Cards'];
const warningCopy = {
  en: en.importAssistant.warnings,
  'zh-CN': zhCN.importAssistant.warnings,
} as const;
const warningMessage = (
  language: AppLanguage,
  code: keyof (typeof warningCopy)['en'],
  values: Record<string, string> = {},
) =>
  Object.entries(values).reduce(
    (message, [key, value]) => message.replace(`{{${key}}}`, value),
    warningCopy[language][code],
  );
const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00`));
export function parseImportText(input: string, language: AppLanguage = 'zh-CN'): ImportParseResult {
  const text = input.replace(/\r\n/g, '\n').trim();
  if (!text)
    return {
      readings: [],
      globalWarnings: [{ code: 'empty_input', message: warningMessage(language, 'empty_input') }],
    };
  const blocks = text.split(/^\s*\[Reading\]\s*$/m).slice(1);
  if (!blocks.length)
    return {
      readings: [],
      globalWarnings: [{ code: 'format', message: warningMessage(language, 'format') }],
    };
  return {
    globalWarnings: [],
    readings: blocks.map((block, index) => parseBlock(block, index + 1, language)),
  };
}
function parseBlock(block: string, order: number, language: AppLanguage): ImportReadingCandidate {
  const warnings: ImportWarning[] = [];
  const fields = new Map<string, string[]>();
  const fieldOccurrences = new Map<string, number>();
  let current: string | null = null;
  block.split('\n').forEach((raw) => {
    const line = raw.trimEnd();
    const match = /^(Date|Topic|Question|Cards|Notes):\s*(.*)$/.exec(line);
    if (match) {
      current = match[1]!;
      fieldOccurrences.set(current, (fieldOccurrences.get(current) ?? 0) + 1);
      const values = fields.get(current) ?? [];
      values.push(match[2]!);
      fields.set(current, values);
    } else if (current && (current === 'Notes' || current === 'Cards'))
      fields.set(current, [...(fields.get(current) ?? []), line]);
    else if (line.trim())
      warnings.push({
        code: 'unexpected_line',
        message: warningMessage(language, 'unexpected_line', { value: line }),
      });
  });
  required.forEach((name) => {
    if (!fields.has(name))
      warnings.push({
        code: 'missing_field',
        message: warningMessage(language, 'missing_field', { field: name }),
        field: name,
      });
    if ((fieldOccurrences.get(name) ?? 0) > 1)
      warnings.push({
        code: 'duplicate_field',
        message: warningMessage(language, 'duplicate_field', { field: name }),
        field: name,
      });
  });
  const dateRaw = fields.get('Date')?.[0]?.trim() ?? '';
  if (dateRaw && !validDate(dateRaw))
    warnings.push({
      code: 'invalid_date',
      message: warningMessage(language, 'invalid_date'),
      field: 'Date',
    });
  const question = fields.get('Question')?.[0]?.trim() ?? '';
  if (!question)
    warnings.push({
      code: 'missing_question',
      message: warningMessage(language, 'missing_question'),
      field: 'Question',
    });
  const cards = (fields.get('Cards') ?? [])
    .filter((line) => line.trim())
    .map((line) => parseCard(line, language));
  if (!cards.length)
    warnings.push({
      code: 'missing_cards',
      message: warningMessage(language, 'missing_cards'),
      field: 'Cards',
    });
  if (
    cards.some(
      (card) =>
        card.tarotCardId === null ||
        card.orientation === null ||
        (card.orientation === 'upright' && card.reversalVariant !== null),
    )
  )
    warnings.push({
      code: 'invalid_cards',
      message: warningMessage(language, 'invalid_cards'),
      field: 'Cards',
    });
  return {
    importId: `import-${order}`,
    sourceOrder: order,
    date: dateRaw || null,
    topicText: fields.get('Topic')?.[0]?.trim() || null,
    question,
    cards,
    notes: fields.has('Notes') ? (fields.get('Notes') ?? []).join('\n').trim() || null : null,
    warnings,
    isValid: warnings.length === 0,
    excluded: false,
  };
}
function parseCard(line: string, language: AppLanguage): ImportCardCandidate {
  const warnings: ImportWarning[] = [];
  const match = /^\s*-\s*([^|]+?)\s*\|\s*(upright|reversed)(?:\s*\|\s*(left|right))?\s*$/.exec(
    line,
  );
  if (!match)
    return {
      tarotCardId: null,
      rawCardName: line.trim(),
      orientation: null,
      reversalVariant: null,
      warnings: [
        {
          code: 'malformed_card',
          message: warningMessage(language, 'malformed_card', { value: line }),
        },
      ],
    };
  const card = findTarotCardByName(match[1]!, tarotCards);
  const orientation = match[2] as 'upright' | 'reversed';
  const variant = (match[3] ?? null) as ImportCardCandidate['reversalVariant'];
  if (!card)
    warnings.push({
      code: 'unknown_card',
      message: warningMessage(language, 'unknown_card', { value: match[1]!.trim() }),
    });
  if (orientation === 'upright' && variant)
    warnings.push({
      code: 'upright_variant',
      message: warningMessage(language, 'upright_variant'),
    });
  return {
    tarotCardId: card?.id ?? null,
    rawCardName: match[1]!.trim(),
    orientation,
    reversalVariant: variant,
    warnings,
  };
}

export const IMPORT_AI_PROMPT = `请把下面的塔罗记录整理为严格格式。\n\n不要解释。\n不要分析。\n不要总结。\n不要分类。\n不要补充缺失信息。\n不要遗漏任何一次抽牌。\n不要改变问题原意。\n保持原始顺序。\n\n每条记录必须输出为：\n[Reading]\nDate: YYYY-MM-DD\nTopic:\nQuestion:\nCards:\n- 牌名 | upright\n- 牌名 | reversed\n- 牌名 | reversed | left\n- 牌名 | reversed | right\nNotes:\n\n规则：没有日期、Topic 或 Notes 时留空；牌名使用标准中文塔罗牌名，其中使用“愚人”“隐士”“首牌”“侍从”“王后”“国王”；原文只有“逆位”时输出 reversed；原文明示“左旋”时输出 reversed | left；原文明示“右旋”时输出 reversed | right；不得根据牌义猜测左右；只输出整理结果。\n\n示例：\n[Reading]\nDate: 2026-07-13\nTopic: 关系\nQuestion: 她现在想对我说什么？\nCards:\n- 星币国王 | upright\nNotes:`;

const IMPORT_AI_PROMPTS: Record<AppLanguage, string> = {
  'zh-CN': IMPORT_AI_PROMPT,
  en: `Format the tarot records below using the exact structure provided.

Do not interpret, analyze, summarize, categorize, fill in missing information, omit any draw, or change the meaning of any question. Preserve the original order.

Output every record as:
[Reading]
Date: YYYY-MM-DD
Topic:
Question:
Cards:
- Card name | upright
- Card name | reversed
- Card name | reversed | left
- Card name | reversed | right
Notes:

Rules: Leave Date, Topic, or Notes blank when unavailable. Use standard English Rider–Waite–Smith card names. When the source only says reversed, output reversed. When it explicitly says left rotation, output reversed | left. When it explicitly says right rotation, output reversed | right. Never infer left or right rotation from card meaning. Output only the formatted records.

Example:
[Reading]
Date: 2026-07-13
Topic: Relationships
Question: What does she want to tell me right now?
Cards:
- King of Pentacles | upright
Notes:`,
};

const IMPORT_SAMPLES: Record<AppLanguage, string> = {
  'zh-CN': `[Reading]
Date: 2026-07-13
Topic: 关系
Question: 她现在想对我说什么？
Cards:
- 星币国王 | upright
- 权杖七 | reversed
- 星币四 | reversed | left
Notes:
这是多行备注的第一行。
这是第二行。`,
  en: `[Reading]
Date: 2026-07-13
Topic: Relationships
Question: What does she want to tell me right now?
Cards:
- King of Pentacles | upright
- Seven of Wands | reversed
- Four of Pentacles | reversed | left
Notes:
This is the first line of a multi-line note.
This is the second line.`,
};

export const importAiPrompt = (language: AppLanguage) => IMPORT_AI_PROMPTS[language];
export const importSample = (language: AppLanguage) => IMPORT_SAMPLES[language];

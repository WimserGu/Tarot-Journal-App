import type { CardOrientation, ReversalVariant } from '../../domain/types';
import type { ReversalMode } from './drawTypes';

export type ReadingCopySpreadType = 'single' | 'three-card' | 'custom' | 'free';

export type ReadingCopyCard = {
  cardName: string;
  orientation: CardOrientation;
  reversalVariant: ReversalVariant;
  positionName?: string | null;
  positionDescription?: string | null;
  interpretation?: string | null;
  order: number;
};

export type BuildReadingCopyTextInput = {
  question?: string | null;
  spreadType: ReadingCopySpreadType;
  spreadName?: string | null;
  spreadDescription?: string | null;
  overallInterpretation?: string | null;
  orientationMode: ReversalMode;
  cards: readonly ReadingCopyCard[];
};

export type CopyReadingTextResult = 'success' | 'failure';

export const COPY_READING_FEEDBACK = Object.freeze({
  unavailable: '请先揭示全部牌面',
  plainSuccess: '已复制牌面',
  aiSuccess: '已复制 AI 解读内容',
  failure: '复制失败，请稍后重试',
});

const BUILT_IN_POSITION_COPY: Record<string, { name: string; description: string }> = {
  'single-card.reflection': {
    name: '核心信息',
    description: '当前问题中最值得关注的核心信息、状态、影响或建议。',
  },
  'three-cards.past': {
    name: '过去',
    description: '形成当前情况的背景与既有影响。',
  },
  'three-cards.present': {
    name: '现在',
    description: '当前正在发生的状态、动力或关键因素。',
  },
  'three-cards.future': {
    name: '未来',
    description: '按照当前趋势可能发展的方向，而非必然结果。',
  },
  'situation.situation': {
    name: '情境',
    description: '当前需要理解的主要情境。',
  },
  'situation.challenge': {
    name: '挑战',
    description: '当前情境中的阻力、张力或需要面对的部分。',
  },
  'situation.advice': {
    name: '建议',
    description: '在当前情境下值得考虑的态度或行动方向。',
  },
};

const SPREAD_DESCRIPTIONS: Record<ReadingCopySpreadType, string> = {
  single: '这是单张牌解读。请围绕用户的问题，判断这张牌在当前情境中的核心信息、状态、影响或建议。',
  'three-card':
    '这是三张牌解读。请结合三张牌的顺序、相互作用和整体结构进行判断。若牌阵包含固定牌位，请严格按照牌位含义解读；若没有固定牌位，请将三张牌理解为一段连续、完整的叙事，而不是三个彼此分离的答案。',
  custom:
    '这是一个自定义牌阵。每张牌对应特定牌位，请优先依据牌位名称和牌位含义解读，再分析不同牌位之间的联系、因果、张力与整体结构。',
  free: '这是自由抽牌，没有预设固定牌位。请根据抽牌顺序、牌面重复元素、花色分布、数字或宫廷牌结构，以及相邻牌之间的联系，自行识别整组牌可能形成的逻辑。',
};

const SPREAD_REQUIREMENTS: Record<ReadingCopySpreadType, string> = {
  single:
    '请直接回答用户的问题，并说明这张牌在当前问题中的具体含义。不要只罗列通用牌义，也不要脱离问题进行过度扩展。请区分“牌面反映的当前趋势”和“能够确认的现实事实”，避免作绝对化判断。',
  'three-card':
    '请先判断整组三张牌共同表达的核心逻辑，再说明每张牌在其中承担的作用。后面的牌可以补充、限定、解释或推动前面的牌。避免机械地逐张罗列。最后请用一段连贯的话直接回答用户的问题。',
  custom:
    '请严格结合每个牌位的功能进行解读，同时分析牌位之间是否构成因果、过程、矛盾、补充或转折。不要把所有牌都默认解释为同一个人，也不要忽略问题中可能存在的多个主体。最后请综合全部牌位，回答用户真正提出的问题。',
  free: '请不要强行给每张牌分配固定牌位。先寻找整组牌的主线，再判断是否存在开端、发展、转折和落点。相邻的牌可以相互限定，同一张牌也可能描述不同人物、关系互动或现实状态。请明确哪些内容是牌面直接支持的，哪些内容属于结合问题语境作出的推测。',
};

const ORIENTATION_RULES: Record<ReversalMode, string> = {
  disabled: '本次抽牌仅使用正位。请按照牌面的正常、顺畅和相对平衡状态进行解读。',
  standard: [
    '本次抽牌使用传统正逆位：',
    '- 正位：牌面能量以正常、顺畅或较平衡的方式表达。',
    '- 逆位：请结合具体牌义与上下文，判断其可能表现为受阻、内化、延迟、失衡、减弱或过度。不要机械地将逆位等同于负面结果。',
  ].join('\n'),
  dual: [
    '本次抽牌使用双逆位体系：',
    '- 正位：牌面核心能量以正常、顺畅或相对平衡的方式表达。',
    '- 左旋逆位：该牌正位能量减弱、不足、受阻、难以启动，或无法充分表达。请优先从“能量不足”理解，不要直接套用传统逆位的固定负面牌义。',
    '- 右旋逆位：该牌正位能量过强、过度、失衡、被放大，或因强度过高而产生压力与反作用。请优先从“能量过量”理解，不要直接套用传统逆位的固定负面牌义。',
    '',
    '请结合整组牌和问题语境判断能量具体表现，不要只根据单张牌下结论。',
  ].join('\n'),
};

const COMMON_REQUIREMENTS = [
  '请将整组牌解读为一个连贯的整体，并紧扣用户原始问题。',
  '后面的牌可以解释、限定或补充前面的牌；不同牌也可能分别描述提问者、他人、关系互动或现实环境。',
  '牌面可以反映当前心理、关系动力或趋势，但不能确认第三方真实想法、隐私事实或必然发生的未来。',
  '对人物关系问题，请区分可能的内在感受、现实行动和客观事实。',
  '不要擅自添加第三者、出轨、疾病、死亡等牌面没有充分支持的情节。',
  '如存在多种合理解释，请比较其逻辑一致性，并说明更倾向哪一种及原因。',
  '语言应自然、清楚、具体，避免空泛的神秘化表述。',
].join('\n- ');

export function readingCopySpreadType(spreadId: string): ReadingCopySpreadType {
  if (spreadId === 'single-card') return 'single';
  if (spreadId === 'three-cards' || spreadId === 'situation') return 'three-card';
  if (spreadId === 'free-table' || spreadId === 'open') return 'free';
  return 'custom';
}

export function readingCopyPosition(
  spreadPositionId: string,
  fallbackName?: string | null,
  fallbackDescription?: string | null,
): { name: string | null; description: string | null } {
  const builtIn = BUILT_IN_POSITION_COPY[spreadPositionId];
  if (builtIn) return builtIn;
  return {
    name: fallbackName?.trim() || null,
    description: fallbackDescription?.trim() || null,
  };
}

export function readingCopyOrientationLabel(
  mode: ReversalMode,
  orientation: CardOrientation,
  reversalVariant: ReversalVariant,
  includeDualMeaning = true,
): string | null {
  if (orientation === 'upright') return '正位';
  if (mode === 'disabled') return null;
  if (mode === 'standard') return '逆位';
  if (reversalVariant === 'left')
    return includeDualMeaning ? '左旋逆位（正位能量减弱）' : '左旋逆位';
  if (reversalVariant === 'right')
    return includeDualMeaning ? '右旋逆位（正位能量过强）' : '右旋逆位';
  return null;
}

export function canBuildReadingCopyText(input: BuildReadingCopyTextInput): boolean {
  if (input.cards.length === 0) return false;
  const orders = new Set<number>();
  return input.cards.every((card) => {
    if (!card.cardName.trim() || !Number.isInteger(card.order) || card.order < 1) return false;
    if (orders.has(card.order)) return false;
    orders.add(card.order);
    return (
      readingCopyOrientationLabel(input.orientationMode, card.orientation, card.reversalVariant) !==
      null
    );
  });
}

export function canCopyRevealedReading(
  input: BuildReadingCopyTextInput,
  revealedCardOrders: readonly number[],
  requiredCardCount: number,
): boolean {
  if (
    !Number.isInteger(requiredCardCount) ||
    requiredCardCount < 1 ||
    input.cards.length !== requiredCardCount ||
    !canBuildReadingCopyText(input)
  )
    return false;
  const revealed = new Set(revealedCardOrders);
  return input.cards.every((card) => revealed.has(card.order));
}

function sortedCopyCards(input: BuildReadingCopyTextInput): ReadingCopyCard[] {
  return [...input.cards].sort((first, second) => first.order - second.order);
}

function aiResultLine(card: ReadingCopyCard, input: BuildReadingCopyTextInput): string {
  const direction = readingCopyOrientationLabel(
    input.orientationMode,
    card.orientation,
    card.reversalVariant,
  );
  if (!direction) throw new Error('The card orientation is incomplete.');

  const positionName = card.positionName?.trim() || null;
  const fallbackPosition =
    input.spreadType === 'three-card' && !positionName ? `第${card.order}张` : null;
  const positionPrefix = positionName ?? fallbackPosition;
  const firstLine = positionPrefix
    ? `${card.order}. ${positionPrefix}：${card.cardName.trim()}｜${direction}`
    : `${card.order}. ${card.cardName.trim()}｜${direction}`;
  const positionDescription = card.positionDescription?.trim();
  const details = [
    positionDescription ? `   牌位含义：${positionDescription}` : null,
    card.interpretation?.trim() ? `   用户记录：${card.interpretation.trim()}` : null,
  ].filter((value): value is string => Boolean(value));
  return details.length > 0 ? `${firstLine}\n${details.join('\n')}` : firstLine;
}

export function buildPlainCopyText(input: BuildReadingCopyTextInput): string {
  if (!canBuildReadingCopyText(input)) throw new Error('The reading copy data is incomplete.');

  const blocks: string[] = [];
  const question = input.question?.trim();
  if (question) blocks.push(`问题：\n${question}`);
  if (input.spreadType === 'custom') {
    blocks.push(`牌阵：${input.spreadName?.trim() || '自定义牌阵'}`);
  }

  const cards = sortedCopyCards(input);
  const hasPositions = cards.some((card) => Boolean(card.positionName?.trim()));
  const cardText = cards
    .map((card) => {
      const direction = readingCopyOrientationLabel(
        input.orientationMode,
        card.orientation,
        card.reversalVariant,
        false,
      );
      if (!direction) throw new Error('The card orientation is incomplete.');
      const result = `${card.cardName.trim()}｜${direction}`;
      const positionName = card.positionName?.trim();
      const base = positionName ? `${positionName}：\n${result}` : result;
      return card.interpretation?.trim()
        ? `${base}\n解读：${card.interpretation.trim()}`
        : base;
    })
    .join(hasPositions ? '\n\n' : '\n');
  blocks.push(cardText);
  if (input.overallInterpretation?.trim()) {
    blocks.push(`总体解读：\n${input.overallInterpretation.trim()}`);
  }

  return blocks.join('\n\n');
}

export function buildAIPromptText(input: BuildReadingCopyTextInput): string {
  if (!canBuildReadingCopyText(input)) throw new Error('The reading copy data is incomplete.');

  const blocks: string[] = [];
  const cards = sortedCopyCards(input);
  const question = input.question?.trim();
  if (question) blocks.push(`【塔罗问题】\n${question}`);

  const defaultSpreadName: Record<ReadingCopySpreadType, string> = {
    single: '单牌阵',
    'three-card': '三牌阵',
    custom: '自定义牌阵',
    free: '自由牌阵',
  };
  blocks.push(`【牌阵】\n${input.spreadName?.trim() || defaultSpreadName[input.spreadType]}`);
  const savedSpreadDescription = input.spreadDescription?.trim();
  const customPositionDescriptions = input.spreadType === 'custom'
    ? cards
        .map((card) => {
          const description = card.positionDescription?.trim();
          if (!description) return null;
          const name = card.positionName?.trim() || `牌位 ${card.order}`;
          return `${card.order}. ${name}：${description}`;
        })
        .filter((value): value is string => Boolean(value))
    : [];
  blocks.push(
    `【牌阵说明】\n${[
      savedSpreadDescription ? `牌阵原始说明：${savedSpreadDescription}` : null,
      customPositionDescriptions.length > 0
        ? `牌位说明：\n${customPositionDescriptions.join('\n')}`
        : null,
      SPREAD_DESCRIPTIONS[input.spreadType],
    ].filter((value): value is string => Boolean(value)).join('\n')}`,
  );
  blocks.push(`【正逆位规则】\n${ORIENTATION_RULES[input.orientationMode]}`);

  blocks.push(`【抽牌结果】\n${cards.map((card) => aiResultLine(card, input)).join('\n\n')}`);
  if (input.overallInterpretation?.trim()) {
    blocks.push(`【用户总体记录】\n${input.overallInterpretation.trim()}`);
  }
  blocks.push(
    `【解读要求】\n${SPREAD_REQUIREMENTS[input.spreadType]}\n\n通用规则：\n- ${COMMON_REQUIREMENTS}`,
  );
  return blocks.join('\n\n');
}

/** Backward-compatible name for the original AI prompt builder. */
export const buildReadingCopyText = buildAIPromptText;

export async function copyReadingText(
  input: BuildReadingCopyTextInput,
  buildText: (value: BuildReadingCopyTextInput) => string,
  writeText: (value: string) => Promise<boolean | void>,
): Promise<CopyReadingTextResult> {
  try {
    const written = await writeText(buildText(input));
    return written === false ? 'failure' : 'success';
  } catch {
    return 'failure';
  }
}

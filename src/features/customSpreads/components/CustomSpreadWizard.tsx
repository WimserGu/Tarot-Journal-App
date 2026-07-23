import { useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { GlassPanel, MoonButton, MysticHeader, MysticScreen, MysticText, SectionLabel } from '@/components/mystic';
import { useUnsavedChangesGuard } from '@/features/readings/useUnsavedChangesGuard';
import { customSpreadRepository } from '@/repositories/repositoryFactory';
import { CustomSpreadLimitError } from '../customSpreadRepository';
import { ConflictRepositoryError } from '@/repositories/repositoryErrors';
import { useAppTheme } from '@/theme/useAppTheme';
import { defaultCustomSpreadPositions, resizeCustomSpreadPositions } from '../customSpreadLayout';
import { saveCustomSpreadInputSchema } from '../customSpreadSchema';
import type { CustomSpread, CustomSpreadPositionInput, SaveCustomSpreadInput } from '../customSpreadTypes';
import { CustomSpreadPositionModal } from './CustomSpreadPositionModal';
import { CustomSpreadTableEditor } from './CustomSpreadTableEditor';
import { CustomSpreadThumbnail } from './CustomSpreadThumbnail';

type Step = 'basic' | 'design' | 'preview';

function initialInput(spread?: CustomSpread): SaveCustomSpreadInput {
  return spread
    ? { id: spread.id, expectedUpdatedAt: spread.updatedAt, name: spread.name,
        description: spread.description, cardCount: spread.cardCount,
        reversalMode: spread.reversalMode, deckMode: spread.deckMode,
        positions: spread.positions.map((position) => ({ ...position })) }
    : { name: '', description: null, cardCount: 3, reversalMode: 'standard', deckMode: 'full',
        positions: defaultCustomSpreadPositions(3) };
}

export function CustomSpreadWizard({
  onCancel,
  onSaved,
  spread,
}: {
  onCancel(): void;
  onSaved(spread: CustomSpread): void;
  spread?: CustomSpread;
}) {
  const { theme } = useAppTheme();
  const initial = useRef(initialInput(spread));
  const [value, setValue] = useState<SaveCustomSpreadInput>(initial.current);
  const [step, setStep] = useState<Step>('basic');
  const [selected, setSelected] = useState<CustomSpreadPositionInput | null>(null);
  const [tableInteractionActive, setTableInteractionActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(value) !== JSON.stringify(initial.current);
  const { allowNextNavigation } = useUnsavedChangesGuard(dirty, {
    title: '退出创建？', message: '尚未保存的牌阵设置将会丢失。',
    cancel: '继续编辑', discard: '退出',
  });
  const parsed = useMemo(() => saveCustomSpreadInputSchema.safeParse(value), [value]);
  const basicValid = value.name.trim().length > 0 && value.name.trim().length <= 30;
  const updateCount = (count: number) => {
    const apply = () => setValue((current) => ({ ...current, cardCount: count,
      positions: resizeCustomSpreadPositions(current.positions, count) }));
    if (count < value.cardCount) {
      Alert.alert('减少牌数？', `牌位${count + 1}至牌位${value.cardCount}的名称、说明与布局将被删除。`, [
        { text: '取消', style: 'cancel' }, { text: '确认减少', style: 'destructive', onPress: apply },
      ]);
    } else apply();
  };
  const save = async () => {
    if (!parsed.success || saving) return;
    setSaving(true); setError(null);
    try {
      const saved = await customSpreadRepository.save(parsed.data);
      allowNextNavigation();
      onSaved(saved);
    } catch (cause) {
      setError(
        cause instanceof CustomSpreadLimitError
          ? '你已经创建了10个自定义牌阵。'
          : cause instanceof ConflictRepositoryError
            ? '牌阵已在其他位置更新，请重新加载。'
            : '牌阵保存失败，请稍后重试。',
      );
    } finally { setSaving(false); }
  };
  const inputStyle = [styles.input, { backgroundColor: theme.colors.glass,
    borderColor: theme.colors.glassBorder, borderRadius: theme.radii.md, color: theme.colors.textPrimary }];
  const goBack = () => {
    if (step === 'preview') setStep('design');
    else if (step === 'design') setStep('basic');
    else onCancel();
  };
  return (
    <MysticScreen maxWidth={760} scroll scrollEnabled={!tableInteractionActive}>
      <MysticHeader eyebrow={spread ? '编辑牌阵' : '创建牌阵'} onBack={goBack}
        subtitle={step === 'basic' ? '1 / 3 基本设置' : step === 'design' ? '2 / 3 设计牌阵' : '3 / 3 保存前预览'}
        title={step === 'basic' ? '基本设置' : step === 'design' ? '设计牌阵' : '确认牌阵'} />

      {step === 'basic' ? (
        <GlassPanel>
          <SectionLabel title="牌阵名称" />
          <TextInput maxLength={30} onChangeText={(name) => setValue((current) => ({ ...current, name }))}
            placeholder="例如：关系未来发展" placeholderTextColor={theme.colors.textMuted}
            style={inputStyle} value={value.name} />
          {!basicValid && value.name.length > 0 ? <MysticText style={{ color: theme.colors.danger }} variant="caption">请输入 1 至 30 个字符。</MysticText> : null}
          <SectionLabel title="牌阵说明（可选）" />
          <TextInput maxLength={200} multiline onChangeText={(description) => setValue((current) => ({ ...current, description }))}
            placeholder="用于观察这组牌的主题" placeholderTextColor={theme.colors.textMuted}
            style={[inputStyle, styles.multiline]} value={value.description ?? ''} />
          <SectionLabel title="牌的数量" />
          <View style={styles.counter}>
            <MoonButton disabled={value.cardCount <= 1} label="－" onPress={() => updateCount(value.cardCount - 1)} variant="secondary" />
            <MysticText variant="pageTitle">{value.cardCount}</MysticText>
            <MoonButton disabled={value.cardCount >= 10} label="＋" onPress={() => updateCount(value.cardCount + 1)} variant="secondary" />
          </View>
          <SectionLabel title="正逆位模式" />
          <View style={styles.wrap}>{([
            ['disabled', '仅正位'], ['standard', '正常逆位'], ['dual', '双逆位'],
          ] as const).map(([id, label]) => <MoonButton key={id} label={label}
            onPress={() => setValue((current) => ({ ...current, reversalMode: id }))}
            variant={value.reversalMode === id ? 'primary' : 'secondary'} />)}</View>
          <MysticText variant="caption">{value.reversalMode === 'disabled' ? '所有牌均为正位。' : value.reversalMode === 'standard' ? '使用传统正位与逆位。' : '记录正位、左旋逆位和右旋逆位。'}</MysticText>
          <SectionLabel title="使用牌组" />
          <View style={styles.wrap}>{([
            ['full', '全套牌'], ['major', '仅大阿卡那'], ['minor', '仅小阿卡那'],
          ] as const).map(([id, label]) => <MoonButton key={id} label={label}
            onPress={() => setValue((current) => ({ ...current, deckMode: id }))}
            variant={value.deckMode === id ? 'primary' : 'secondary'} />)}</View>
          <MoonButton disabled={!basicValid} label="下一步：设计牌阵" onPress={() => setStep('design')} />
        </GlassPanel>
      ) : null}

      {step === 'design' ? (
        <>
          <CustomSpreadTableEditor positions={value.positions} onEdit={setSelected}
            onInteractionActiveChange={setTableInteractionActive}
            onChange={(positions) => setValue((current) => ({ ...current, positions }))} />
          <View style={styles.actions}>
            <MoonButton label="重新设置牌数" onPress={() => setStep('basic')} variant="secondary" />
            <MoonButton disabled={!parsed.success} label="预览牌阵" onPress={() => setStep('preview')} />
          </View>
        </>
      ) : null}

      {step === 'preview' ? (
        <GlassPanel>
          <MysticText variant="pageTitle">{value.name.trim()}</MysticText>
          {value.description?.trim() ? <MysticText variant="muted">{value.description.trim()}</MysticText> : null}
          <MysticText variant="caption">{value.cardCount} 张牌 · {value.deckMode === 'full' ? '全套牌' : value.deckMode === 'major' ? '仅大阿卡那' : '仅小阿卡那'} · {value.reversalMode === 'disabled' ? '仅正位' : value.reversalMode === 'standard' ? '正常逆位' : '双逆位'}</MysticText>
          <CustomSpreadThumbnail height={260} positions={value.positions} />
          {[...value.positions].sort((a, b) => a.positionIndex - b.positionIndex).map((position) => (
            <View key={position.positionIndex} style={{ gap: theme.spacing.xs }}>
              <MysticText>{position.positionIndex}. {position.title}</MysticText>
              {position.description ? <MysticText variant="caption">{position.description}</MysticText> : null}
            </View>
          ))}
          {error ? <MysticText style={{ color: theme.colors.danger }}>{error}</MysticText> : null}
          <View style={styles.actions}>
            <MoonButton label="返回编辑" onPress={() => setStep('design')} variant="secondary" />
            <MoonButton label="保存牌阵" loading={saving} onPress={save} />
          </View>
        </GlassPanel>
      ) : null}

      <CustomSpreadPositionModal position={selected} onClose={() => setSelected(null)}
        onSave={(position) => {
          setValue((current) => ({ ...current, positions: current.positions.map((item) => item.positionIndex === position.positionIndex ? position : item) }));
          setSelected(null);
        }} />
    </MysticScreen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' },
  counter: { alignItems: 'center', flexDirection: 'row', gap: 24, justifyContent: 'center' },
  input: { borderWidth: 1, fontSize: 16, minHeight: 48, paddingHorizontal: 14, paddingVertical: 12 },
  multiline: { minHeight: 96, textAlignVertical: 'top' }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

import { useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  GlassPanel,
  MoonButton,
  MysticHeader,
  MysticScreen,
  MysticText,
  SectionLabel,
} from '@/components/mystic';
import { useUnsavedChangesGuard } from '@/features/readings/useUnsavedChangesGuard';
import { customSpreadRepository } from '@/repositories/repositoryFactory';
import { CustomSpreadLimitError } from '../customSpreadRepository';
import { ConflictRepositoryError } from '@/repositories/repositoryErrors';
import { useAppTheme } from '@/theme/useAppTheme';
import { defaultCustomSpreadPositions, resizeCustomSpreadPositions } from '../customSpreadLayout';
import { saveCustomSpreadInputSchema } from '../customSpreadSchema';
import type {
  CustomSpread,
  CustomSpreadPositionInput,
  SaveCustomSpreadInput,
} from '../customSpreadTypes';
import { CustomSpreadPositionModal } from './CustomSpreadPositionModal';
import { CustomSpreadTableEditor } from './CustomSpreadTableEditor';
import { CustomSpreadThumbnail } from './CustomSpreadThumbnail';

type Step = 'basic' | 'design' | 'preview';

function initialInput(spread?: CustomSpread): SaveCustomSpreadInput {
  return spread
    ? {
        id: spread.id,
        expectedUpdatedAt: spread.updatedAt,
        name: spread.name,
        description: spread.description,
        cardCount: spread.cardCount,
        reversalMode: spread.reversalMode,
        deckMode: spread.deckMode,
        positions: spread.positions.map((position) => ({ ...position })),
      }
    : {
        name: '',
        description: null,
        cardCount: 3,
        reversalMode: 'standard',
        deckMode: 'full',
        positions: defaultCustomSpreadPositions(3),
      };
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
  const { t } = useTranslation();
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
    title: t('draw.customWizard.unsaved.title'),
    message: t('draw.customWizard.unsaved.message'),
    cancel: t('draw.customWizard.unsaved.cancel'),
    discard: t('draw.customWizard.unsaved.discard'),
  });
  const parsed = useMemo(() => saveCustomSpreadInputSchema.safeParse(value), [value]);
  const basicValid = value.name.trim().length > 0 && value.name.trim().length <= 30;
  const updateCount = (count: number) => {
    const apply = () =>
      setValue((current) => ({
        ...current,
        cardCount: count,
        positions: resizeCustomSpreadPositions(current.positions, count),
      }));
    if (count < value.cardCount) {
      Alert.alert(
        t('draw.customWizard.reduce.title'),
        t('draw.customWizard.reduce.message', {
          from: count + 1,
          to: value.cardCount,
        }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('draw.customWizard.reduce.confirm'), style: 'destructive', onPress: apply },
        ],
      );
    } else apply();
  };
  const save = async () => {
    if (!parsed.success || saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await customSpreadRepository.save(parsed.data);
      allowNextNavigation();
      onSaved(saved);
    } catch (cause) {
      setError(
        cause instanceof CustomSpreadLimitError
          ? t('draw.customWizard.errors.limit')
          : cause instanceof ConflictRepositoryError
            ? t('draw.customWizard.errors.conflict')
            : t('draw.customWizard.errors.save'),
      );
    } finally {
      setSaving(false);
    }
  };
  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.colors.glass,
      borderColor: theme.colors.glassBorder,
      borderRadius: theme.radii.md,
      color: theme.colors.textPrimary,
    },
  ];
  const goBack = () => {
    if (step === 'preview') setStep('design');
    else if (step === 'design') setStep('basic');
    else onCancel();
  };
  return (
    <MysticScreen maxWidth={760} scroll scrollEnabled={!tableInteractionActive}>
      <MysticHeader
        eyebrow={t(`draw.customWizard.eyebrow.${spread ? 'edit' : 'create'}`)}
        onBack={goBack}
        subtitle={t(`draw.customWizard.steps.${step}`)}
        title={t(`draw.customWizard.titles.${step}`)}
      />

      {step === 'basic' ? (
        <GlassPanel>
          <SectionLabel title={t('draw.customWizard.name.label')} />
          <TextInput
            maxLength={30}
            onChangeText={(name) => setValue((current) => ({ ...current, name }))}
            placeholder={t('draw.customWizard.name.placeholder')}
            placeholderTextColor={theme.colors.textMuted}
            style={inputStyle}
            value={value.name}
          />
          {!basicValid && value.name.length > 0 ? (
            <MysticText style={{ color: theme.colors.danger }} variant="caption">
              {t('draw.customWizard.name.validation')}
            </MysticText>
          ) : null}
          <SectionLabel title={t('draw.customWizard.description.label')} />
          <TextInput
            maxLength={200}
            multiline
            onChangeText={(description) => setValue((current) => ({ ...current, description }))}
            placeholder={t('draw.customWizard.description.placeholder')}
            placeholderTextColor={theme.colors.textMuted}
            style={[inputStyle, styles.multiline]}
            value={value.description ?? ''}
          />
          <SectionLabel title={t('draw.customWizard.cardCount')} />
          <View style={styles.counter}>
            <MoonButton
              disabled={value.cardCount <= 1}
              label="－"
              onPress={() => updateCount(value.cardCount - 1)}
              variant="secondary"
            />
            <MysticText variant="pageTitle">{value.cardCount}</MysticText>
            <MoonButton
              disabled={value.cardCount >= 10}
              label="＋"
              onPress={() => updateCount(value.cardCount + 1)}
              variant="secondary"
            />
          </View>
          <SectionLabel title={t('draw.customWizard.reversalMode')} />
          <View style={styles.wrap}>
            {(['disabled', 'standard', 'dual'] as const).map((id) => (
              <MoonButton
                key={id}
                label={t(`draw.reversalOptions.${id}.label`)}
                onPress={() => setValue((current) => ({ ...current, reversalMode: id }))}
                variant={value.reversalMode === id ? 'primary' : 'secondary'}
              />
            ))}
          </View>
          <MysticText variant="caption">
            {t(`draw.reversalOptions.${value.reversalMode}.description`)}
          </MysticText>
          <SectionLabel title={t('draw.customWizard.deckMode')} />
          <View style={styles.wrap}>
            {(['full', 'major', 'minor'] as const).map((id) => (
              <MoonButton
                key={id}
                label={t(`draw.deckModes.${id}`)}
                onPress={() => setValue((current) => ({ ...current, deckMode: id }))}
                variant={value.deckMode === id ? 'primary' : 'secondary'}
              />
            ))}
          </View>
          <MoonButton
            disabled={!basicValid}
            label={t('draw.customWizard.nextDesign')}
            onPress={() => setStep('design')}
          />
        </GlassPanel>
      ) : null}

      {step === 'design' ? (
        <>
          <CustomSpreadTableEditor
            positions={value.positions}
            onEdit={setSelected}
            onInteractionActiveChange={setTableInteractionActive}
            onChange={(positions) => setValue((current) => ({ ...current, positions }))}
          />
          <View style={styles.actions}>
            <MoonButton
              label={t('draw.customWizard.resetCount')}
              onPress={() => setStep('basic')}
              variant="secondary"
            />
            <MoonButton
              disabled={!parsed.success}
              label={t('draw.customWizard.preview')}
              onPress={() => setStep('preview')}
            />
          </View>
        </>
      ) : null}

      {step === 'preview' ? (
        <GlassPanel>
          <MysticText variant="pageTitle">{value.name.trim()}</MysticText>
          {value.description?.trim() ? (
            <MysticText variant="muted">{value.description.trim()}</MysticText>
          ) : null}
          <MysticText variant="caption">
            {t('draw.customWizard.summary', {
              count: value.cardCount,
              deck: t(`draw.deckModes.${value.deckMode}`),
              reversal: t(`draw.reversalOptions.${value.reversalMode}.label`),
            })}
          </MysticText>
          <CustomSpreadThumbnail height={260} positions={value.positions} />
          {[...value.positions]
            .sort((a, b) => a.positionIndex - b.positionIndex)
            .map((position) => (
              <View key={position.positionIndex} style={{ gap: theme.spacing.xs }}>
                <MysticText>
                  {position.positionIndex}. {position.title}
                </MysticText>
                {position.description ? (
                  <MysticText variant="caption">{position.description}</MysticText>
                ) : null}
              </View>
            ))}
          {error ? <MysticText style={{ color: theme.colors.danger }}>{error}</MysticText> : null}
          <View style={styles.actions}>
            <MoonButton
              label={t('draw.customWizard.backEdit')}
              onPress={() => setStep('design')}
              variant="secondary"
            />
            <MoonButton label={t('draw.customWizard.save')} loading={saving} onPress={save} />
          </View>
        </GlassPanel>
      ) : null}

      <CustomSpreadPositionModal
        position={selected}
        onClose={() => setSelected(null)}
        onSave={(position) => {
          setValue((current) => ({
            ...current,
            positions: current.positions.map((item) =>
              item.positionIndex === position.positionIndex ? position : item,
            ),
          }));
          setSelected(null);
        }}
      />
    </MysticScreen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' },
  counter: { alignItems: 'center', flexDirection: 'row', gap: 24, justifyContent: 'center' },
  input: {
    borderWidth: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { GlassPanel, MysticHeader, MysticScreen, MysticText } from '@/components/mystic';
import { CustomSpreadCard } from '@/features/customSpreads/components/CustomSpreadCard';
import { CustomSpreadBackendUnavailableError } from '@/features/customSpreads/customSpreadRepository';
import type { CustomSpread } from '@/features/customSpreads/customSpreadTypes';
import { customSpreadRepository } from '@/repositories/repositoryFactory';
import { useAppTheme } from '@/theme/useAppTheme';

function noticeText(notice: string | undefined): string | null {
  if (notice === 'saved') return '牌阵已保存';
  if (notice === 'updated') return '牌阵已更新';
  return null;
}

export default function CustomSpreadRoute() {
  const router = useRouter();
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const { theme } = useAppTheme();
  const [spreads, setSpreads] = useState<CustomSpread[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(() => noticeText(notice));
  const [openSpreadId, setOpenSpreadId] = useState<string | null>(null);
  const [cardSwipeActive, setCardSwipeActive] = useState(false);
  const [createHovered, setCreateHovered] = useState(false);

  const load = useCallback(async () => {
    try {
      setSpreads(await customSpreadRepository.list());
      setError(null);
      setBackendUnavailable(false);
    } catch (cause) {
      if (cause instanceof CustomSpreadBackendUnavailableError) {
        setBackendUnavailable(true);
        setError(null);
      } else {
        setError('牌阵加载失败，请稍后重试。');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return customSpreadRepository.subscribe(() => void load());
  }, [load]);
  useEffect(() => {
    if (notice) router.setParams({ notice: '' });
  }, [notice, router]);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 2200);
    return () => clearTimeout(timer);
  }, [feedback]);

  const atLimit = spreads.length >= 10;
  const createDisabled = atLimit || backendUnavailable;
  const remove = (spread: CustomSpread) =>
    Alert.alert(
      `删除“${spread.name}”？`,
      '删除后，该牌阵模板将无法恢复。使用该牌阵创建的历史记录不会受到影响。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              await customSpreadRepository.delete(spread.id, spread.updatedAt);
              setOpenSpreadId(null);
              setFeedback('牌阵已删除');
            } catch {
              setError('删除失败，请稍后重试。');
            }
          },
        },
      ],
    );

  return (
    <View style={styles.root}>
      <MysticScreen
        directionalLockEnabled
        maxWidth={760}
        onScrollBeginDrag={() => setOpenSpreadId(null)}
        scroll
        scrollEnabled={!cardSwipeActive}
      >
        <MysticHeader
          eyebrow="CUSTOM SPREADS"
          onBack={() => router.replace('/draw')}
          subtitle="轻触牌阵开始抽牌，左滑可编辑或删除"
          title="自定义牌阵"
        />
        {error ? <MysticText style={{ color: theme.colors.danger }}>{error}</MysticText> : null}
        {backendUnavailable ? (
          <GlassPanel variant="subtle">
            <MysticText variant="subtitle">自定义牌阵暂不可用</MysticText>
            <MysticText variant="muted">数据库更新完成后即可创建和使用自定义牌阵。</MysticText>
          </GlassPanel>
        ) : null}

        {loading ? <ActivityIndicator color={theme.colors.moonlight} /> : null}
        {!loading ? (
          <View style={styles.collection}>
            <View style={styles.collectionHeader}>
              <MysticText variant="sectionTitle">我的牌阵</MysticText>
              <MysticText style={{ color: theme.colors.primarySoft }} variant="caption">
                {spreads.length} / 10
              </MysticText>
            </View>
            <Pressable onPress={() => setOpenSpreadId(null)} style={styles.library}>
              {spreads.map((spread) => (
                <CustomSpreadCard
                  expanded={openSpreadId === spread.id}
                  key={spread.id}
                  onClose={() => setOpenSpreadId((current) => current === spread.id ? null : current)}
                  onDelete={() => remove(spread)}
                  onDraw={() => router.push({
                    pathname: '/draw/custom/[spreadId]/draw',
                    params: { spreadId: spread.id },
                  })}
                  onEdit={() => router.push({
                    pathname: '/draw/custom/[spreadId]/edit',
                    params: { spreadId: spread.id },
                  })}
                  onOpen={() => setOpenSpreadId(spread.id)}
                  onSwipeActiveChange={setCardSwipeActive}
                  spread={spread}
                />
              ))}
            </Pressable>
          </View>
        ) : null}

        {!loading ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: createDisabled }}
            disabled={createDisabled}
            onHoverIn={() => setCreateHovered(true)}
            onHoverOut={() => setCreateHovered(false)}
            onPress={() => {
              setOpenSpreadId(null);
              router.push('/draw/custom/new');
            }}
            style={({ pressed }) => [
              styles.create,
              {
                backgroundColor: createHovered ? theme.colors.glass : theme.colors.glassSubtle,
                borderColor: createHovered ? theme.colors.moonlight : theme.colors.primarySoft,
                borderRadius: theme.radii.lg,
                opacity: createDisabled ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
                transform: [{ scale: pressed ? theme.motion.pressedScale : 1 }],
              },
            ]}
          >
            <View style={[styles.createIcon, { backgroundColor: theme.gradients.glow[0] }]}>
              <Ionicons color={theme.icons.primary} name="add" size={38} />
            </View>
            <MysticText numberOfLines={1} style={styles.createLabel} variant="subtitle">
              {backendUnavailable
                ? '等待数据库更新'
                : atLimit
                  ? '已达到自定义牌阵上限'
                  : spreads.length === 0
                    ? '创建自定义牌阵'
                    : '创建新的自定义牌阵'}
            </MysticText>
            <MysticText variant="caption">{spreads.length} / 10</MysticText>
          </Pressable>
        ) : null}

        {!loading && spreads.length === 0 ? (
          <GlassPanel variant="subtle">
            <MysticText variant="muted">保存后，你的牌阵会显示在这里并可重复使用。</MysticText>
          </GlassPanel>
        ) : null}
      </MysticScreen>

      {feedback ? (
        <View
          accessibilityLiveRegion="polite"
          pointerEvents="none"
          style={[
            styles.toast,
            {
              backgroundColor: theme.colors.glassElevated,
              borderColor: theme.colors.glassBorder,
              borderRadius: theme.radii.pill,
            },
          ]}
        >
          <MysticText variant="caption">{feedback}</MysticText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  collection: { gap: 12 },
  collectionHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  create: { alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, flexDirection: 'row', gap: 14, minHeight: 88, paddingHorizontal: 18, paddingVertical: 14 },
  createIcon: { alignItems: 'center', borderRadius: 24, height: 48, justifyContent: 'center', width: 48 },
  createLabel: { flex: 1 },
  library: { gap: 12 },
  root: { flex: 1 },
  toast: { alignSelf: 'center', borderWidth: 1, bottom: 34, maxWidth: '88%', paddingHorizontal: 16, paddingVertical: 10, position: 'absolute', zIndex: 30 },
});

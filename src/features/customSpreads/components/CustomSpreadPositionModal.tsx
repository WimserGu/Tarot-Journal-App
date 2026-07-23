import { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { MoonButton, MysticText } from '@/components/mystic';
import { useAppTheme } from '@/theme/useAppTheme';
import type { CustomSpreadPositionInput } from '../customSpreadTypes';

export function CustomSpreadPositionModal({
  onClose,
  onSave,
  position,
}: {
  onClose(): void;
  onSave(position: CustomSpreadPositionInput): void;
  position: CustomSpreadPositionInput | null;
}) {
  const { theme } = useAppTheme();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');

  useEffect(() => {
    if (!position) return;
    setTitle(position.title);
    setDescription(position.description ?? '');
    setOrientation(position.orientation);
  }, [position]);

  if (!position) return null;

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  const save = () => {
    Keyboard.dismiss();
    onSave({
      ...position,
      title: title.trim(),
      description: description.trim() || null,
      orientation,
    });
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

  return (
    <Modal animationType="slide" onRequestClose={close} transparent visible>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoider}
      >
        <View style={styles.overlay}>
          <Pressable
            onPress={close}
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.overlay }]}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.backgroundMid,
                borderColor: theme.colors.glassBorder,
                borderTopLeftRadius: theme.radii.xl,
                borderTopRightRadius: theme.radii.xl,
              },
            ]}
          >
            <ScrollView
              contentContainerStyle={[
                styles.sheetContent,
                { gap: theme.spacing.md, padding: theme.spacing.lg },
              ]}
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <MysticText variant="subtitle">牌位 {position.positionIndex}</MysticText>
              <MysticText variant="caption">牌位名称</MysticText>
              <TextInput
                maxLength={30}
                onChangeText={setTitle}
                placeholder="例如：对方的想法"
                placeholderTextColor={theme.colors.textMuted}
                returnKeyType="next"
                style={inputStyle}
                value={title}
              />
              <MysticText variant="caption">牌位说明（可选）</MysticText>
              <TextInput
                maxLength={150}
                multiline
                onChangeText={setDescription}
                placeholder="这个牌位在整组牌中的含义"
                placeholderTextColor={theme.colors.textMuted}
                style={[inputStyle, styles.multiline]}
                value={description}
              />
              <MysticText variant="caption">牌面方向</MysticText>
              <View style={[styles.row, { gap: theme.spacing.sm }]}>
                <MoonButton
                  label="竖向"
                  onPress={() => setOrientation('portrait')}
                  style={styles.flex}
                  variant={orientation === 'portrait' ? 'primary' : 'secondary'}
                />
                <MoonButton
                  label="横向"
                  onPress={() => setOrientation('landscape')}
                  style={styles.flex}
                  variant={orientation === 'landscape' ? 'primary' : 'secondary'}
                />
              </View>
              <MoonButton disabled={!title.trim()} label="完成" onPress={save} />
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  input: {
    borderWidth: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  keyboardAvoider: { flex: 1 },
  multiline: { minHeight: 92, textAlignVertical: 'top' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  row: { flexDirection: 'row' },
  sheet: { borderWidth: 1, maxHeight: '80%', overflow: 'hidden' },
  sheetContent: { flexGrow: 1 },
});

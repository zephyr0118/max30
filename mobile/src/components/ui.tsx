import { ComponentProps, PropsWithChildren, ReactNode, RefObject } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAppPalette } from '../theme';

type ButtonVariant = 'solid' | 'outline' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  compact?: boolean;
}

export function ScreenScrollView({
  children,
  onContentSizeChange,
  onScroll,
  scrollEventThrottle,
  scrollRef,
}: PropsWithChildren<{
  onContentSizeChange?: ComponentProps<typeof ScrollView>['onContentSizeChange'];
  onScroll?: ComponentProps<typeof ScrollView>['onScroll'];
  scrollEventThrottle?: number;
  scrollRef?: RefObject<ScrollView | null>;
}>) {
  const palette = useAppPalette();
  return (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { backgroundColor: palette.background }]}
      onContentSizeChange={onContentSizeChange}
      onScroll={onScroll}
      ref={scrollRef}
      scrollEventThrottle={scrollEventThrottle}
      style={{ flex: 1, backgroundColor: palette.background }}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function SectionCard({
  title,
  subtitle,
  children,
  style,
}: PropsWithChildren<{ title?: string; subtitle?: string; style?: ViewStyle }>) {
  const palette = useAppPalette();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          shadowColor: palette.shadow,
        },
        style,
      ]}
    >
      {title ? <Text style={[styles.cardTitle, { color: palette.text }]}>{title}</Text> : null}
      {subtitle ? <Text style={[styles.cardSubtitle, { color: palette.subtext }]}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

export function MetricPill({
  label,
  value,
  tone = 'primary',
}: {
  label: string;
  value: string;
  tone?: 'primary' | 'accent' | 'warning';
}) {
  const palette = useAppPalette();
  const background =
    tone === 'accent'
      ? `${palette.accent}22`
      : tone === 'warning'
        ? `${palette.secondary}22`
        : `${palette.primary}18`;
  const color = tone === 'accent' ? palette.accent : tone === 'warning' ? palette.warning : palette.primary;

  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[styles.pillLabel, { color: palette.subtext }]}>{label}</Text>
      <Text style={[styles.pillValue, { color }]}>{value}</Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  variant = 'solid',
  icon,
  disabled,
  compact,
}: ButtonProps) {
  const palette = useAppPalette();
  const solid = variant === 'solid';
  const outline = variant === 'outline';
  const borderColor = outline ? palette.border : 'transparent';
  const backgroundColor = solid ? palette.primary : variant === 'ghost' ? 'transparent' : palette.surfaceAlt;
  const textColor = solid ? '#FFF6EE' : palette.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor,
          borderColor,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {icon ? <Ionicons color={textColor} name={icon} size={16} style={{ marginRight: 6 }} /> : null}
      <Text style={[styles.buttonLabel, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export function StatusBadge({ label, tone }: { label: string; tone: 'success' | 'warning' | 'muted' | 'accent' }) {
  const palette = useAppPalette();
  const colors = {
    success: palette.success,
    warning: palette.warning,
    muted: palette.subtext,
    accent: palette.accent,
  };

  return (
    <View style={[styles.badge, { backgroundColor: `${colors[tone]}18` }]}>
      <Text style={[styles.badgeLabel, { color: colors[tone] }]}>{label}</Text>
    </View>
  );
}

export function FieldLabel({ label }: { label: string }) {
  const palette = useAppPalette();
  return <Text style={[styles.fieldLabel, { color: palette.text }]}>{label}</Text>;
}

export function AppTextInput(props: ComponentProps<typeof TextInput>) {
  const palette = useAppPalette();
  return (
    <TextInput
      placeholderTextColor={palette.subtext}
      {...props}
      style={[
        styles.input,
        {
          color: palette.text,
          borderColor: palette.border,
          backgroundColor: palette.surfaceAlt,
        },
        props.style,
      ]}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  const palette = useAppPalette();
  return (
    <View style={[styles.emptyState, { borderColor: palette.border, backgroundColor: palette.surface }]}>
      <Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.emptyDescription, { color: palette.subtext }]}>{description}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 140,
    gap: 16,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  pill: {
    minWidth: 92,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  pillLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  pillValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  button: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: {
    minHeight: 40,
    paddingHorizontal: 12,
  },
  buttonLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  emptyState: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyDescription: {
    fontSize: 14,
    lineHeight: 21,
  },
});

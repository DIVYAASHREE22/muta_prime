import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { colors } from '../theme/colors';

export const MetricCard = ({
  label,
  value,
  unit,
  badgeText,
  badgeType = 'default', // 'success', 'warning', 'danger', 'info'
  icon,
  tooltip,
  subtitle,
  style,
}) => {
  const [showTooltip, setShowTooltip] = React.useState(false);

  const getBadgeStyle = () => {
    switch (badgeType) {
      case 'success':
        return { bg: colors.successMuted, text: colors.success, border: 'rgba(16, 185, 129, 0.4)' };
      case 'warning':
        return { bg: colors.warningMuted, text: colors.warning, border: 'rgba(245, 158, 11, 0.4)' };
      case 'danger':
        return { bg: colors.dangerMuted, text: colors.danger, border: 'rgba(239, 68, 68, 0.4)' };
      case 'info':
        return { bg: colors.cyanMuted, text: colors.cyan, border: 'rgba(6, 182, 212, 0.4)' };
      default:
        return { bg: colors.primaryMuted, text: colors.primary, border: 'rgba(0, 229, 176, 0.4)' };
    }
  };

  const badgeTheme = getBadgeStyle();

  return (
    <View style={[styles.card, style]}>
      <View style={styles.topRow}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <View style={styles.topRightRow}>
          {tooltip ? (
            <Pressable
              onPress={() => setShowTooltip(!showTooltip)}
              hitSlop={8}
              style={styles.infoIconBtn}
            >
              <Text style={styles.infoIconText}>{showTooltip ? '✕' : 'ⓘ'}</Text>
            </Pressable>
          ) : null}
          {badgeText ? (
            <View style={[styles.badge, { backgroundColor: badgeTheme.bg, borderColor: badgeTheme.border }]}>
              <Text style={[styles.badgeText, { color: badgeTheme.text }]}>{badgeText}</Text>
            </View>
          ) : icon || null}
        </View>
      </View>

      <View style={styles.valueRow}>
        <Text style={styles.value}>{value}</Text>
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>

      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

      {showTooltip && tooltip ? (
        <View style={styles.tooltipBox}>
          <Text style={styles.tooltipText}>{tooltip}</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flex: 1,
    minWidth: 130,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
    flex: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    marginLeft: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  value: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  unit: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
    marginLeft: 4,
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  infoIconBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  infoIconText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 4,
  },
  tooltipBox: {
    marginTop: 8,
    padding: 8,
    backgroundColor: colors.backgroundInput,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderHighlight,
  },
  tooltipText: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 15,
  },
});

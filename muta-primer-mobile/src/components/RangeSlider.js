import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { colors } from '../theme/colors';

export const RangeSlider = ({
  label,
  minValue,
  maxValue,
  minLimit = 10,
  maxLimit = 100,
  unit = '',
  isRange = true,
  singleValue,
  onRangeChange,
  onSingleChange,
  step = 1,
}) => {
  const displayValue = isRange ? `${minValue} - ${maxValue}` : `${singleValue}`;

  const handleMinStep = (direction) => {
    if (!isRange) return;
    const next = minValue + direction * step;
    if (next >= minLimit && next < maxValue) {
      onRangeChange && onRangeChange(next, maxValue);
    }
  };

  const handleMaxStep = (direction) => {
    if (!isRange) return;
    const next = maxValue + direction * step;
    if (next <= maxLimit && next > minValue) {
      onRangeChange && onRangeChange(minValue, next);
    }
  };

  const handleSingleStep = (direction) => {
    if (isRange) return;
    const next = singleValue + direction * step;
    if (next >= minLimit && next <= maxLimit) {
      onSingleChange && onSingleChange(next);
    }
  };

  // Calculate track fill percentage
  const totalRange = maxLimit - minLimit;
  const leftPct = isRange ? Math.max(0, Math.min(100, ((minValue - minLimit) / totalRange) * 100)) : 0;
  const rightPct = isRange
    ? Math.max(0, Math.min(100, ((maxValue - minLimit) / totalRange) * 100))
    : Math.max(0, Math.min(100, ((singleValue - minLimit) / totalRange) * 100));
  const widthPct = Math.max(4, rightPct - leftPct);

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.valueText}>
          {displayValue} {unit}
        </Text>
      </View>

      {/* Visual Slider Bar matching screenshots */}
      <View style={styles.sliderTrackContainer}>
        <View style={styles.trackBackground} />
        <View
          style={[
            styles.trackActive,
            {
              left: `${leftPct}%`,
              width: `${widthPct}%`,
            },
          ]}
        />
        {isRange ? (
          <>
            <View style={[styles.thumb, { left: `${Math.max(0, leftPct - 2)}%` }]} />
            <View style={[styles.thumb, { left: `${Math.min(94, rightPct - 2)}%` }]} />
          </>
        ) : (
          <View style={[styles.thumb, { left: `${Math.min(94, rightPct - 2)}%` }]} />
        )}
      </View>

      {/* Increment / Decrement Controls */}
      <View style={styles.controlsRow}>
        {isRange ? (
          <>
            <View style={styles.subControlGroup}>
              <Text style={styles.subLabel}>Min: {minValue}</Text>
              <View style={styles.btnRow}>
                <Pressable onPress={() => handleMinStep(-1)} style={styles.stepBtn}>
                  <Text style={styles.stepBtnText}>-</Text>
                </Pressable>
                <Pressable onPress={() => handleMinStep(1)} style={styles.stepBtn}>
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.subControlGroup}>
              <Text style={styles.subLabel}>Max: {maxValue}</Text>
              <View style={styles.btnRow}>
                <Pressable onPress={() => handleMaxStep(-1)} style={styles.stepBtn}>
                  <Text style={styles.stepBtnText}>-</Text>
                </Pressable>
                <Pressable onPress={() => handleMaxStep(1)} style={styles.stepBtn}>
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
            </View>
          </>
        ) : (
          <View style={[styles.subControlGroup, { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
            <Text style={styles.subLabel}>Value: {singleValue}</Text>
            <View style={styles.btnRow}>
              <Pressable onPress={() => handleSingleStep(-1)} style={styles.stepBtn}>
                <Text style={styles.stepBtnText}>-</Text>
              </Pressable>
              <Pressable onPress={() => handleSingleStep(1)} style={styles.stepBtn}>
                <Text style={styles.stepBtnText}>+</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  valueText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  sliderTrackContainer: {
    height: 24,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  trackBackground: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderHighlight,
    width: '100%',
  },
  trackActive: {
    position: 'absolute',
    height: 4,
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.backgroundCard,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 3,
    elevation: 3,
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  subControlGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepBtn: {
    width: 28,
    height: 26,
    borderRadius: 6,
    backgroundColor: colors.backgroundInput,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepBtnText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});

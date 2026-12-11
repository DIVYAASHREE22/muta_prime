import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Svg, { Rect, Line, Text as SvgText, G, Circle } from 'react-native-svg';
import { colors } from '../theme/colors';

/**
 * Professional Bioinformatics Robustness Score Histogram
 * Features:
 * - Real analysis data bins (0-49, 50-59, 60-69, 70-79, 80-89, 90-100)
 * - Visual threshold marker (dashed line + label) indicating the application criterion (e.g. >=90%)
 * - Color-coded tiers: Robust (Mint Teal >= threshold), Medium (Amber 70-89), High Risk (Coral Red <70)
 * - Interactive bar inspection (press bar to display count, percentage, and classification details)
 * - Empty-state and missing-value guard
 */
export const ScoreHistogram = ({
  histogram = [],
  threshold = 90,
  totalCandidates = 0,
}) => {
  const [selectedBinIndex, setSelectedBinIndex] = useState(null);

  // Fallback default bins ensuring safe rendering even on empty/missing data
  const defaultBins = [
    { range: '0-49',   label: '<50',   count: 0, percent: 0.0, min: 0,  max: 49,  is_robust: false },
    { range: '50-59',  label: '50-59', count: 0, percent: 0.0, min: 50, max: 59,  is_robust: false },
    { range: '60-69',  label: '60-69', count: 0, percent: 0.0, min: 60, max: 69,  is_robust: false },
    { range: '70-79',  label: '70-79', count: 0, percent: 0.0, min: 70, max: 79,  is_robust: false },
    { range: '80-89',  label: '80-89', count: 0, percent: 0.0, min: 80, max: 89,  is_robust: false },
    { range: '90-100', label: '90-100',count: 0, percent: 0.0, min: 90, max: 100, is_robust: true },
  ];

  const bins = defaultBins.map((def, idx) => {
    const item = histogram[idx];
    if (!item) return def;
    const count = Number(item.count) || 0;
    const minVal = item.min !== undefined ? item.min : def.min;
    const isRobust = minVal >= threshold;
    return {
      ...def,
      ...item,
      count,
      is_robust: isRobust,
    };
  });

  const totalCalculated = bins.reduce((sum, b) => sum + b.count, 0);
  const total = totalCandidates > 0 ? totalCandidates : totalCalculated;

  // Compute maximum count for proportional vertical scaling
  const maxCount = Math.max(1, ...bins.map((b) => b.count));
  // Y-axis grid tick marks (0, half, max)
  const yTicks = [
    maxCount,
    Math.round(maxCount / 2),
    0,
  ];

  const chartHeight = 160;
  const chartWidth = 320; // Proportional SVG canvas viewBox width
  const padLeft = 36;
  const padBottom = 28;
  const padTop = 18;
  const padRight = 12;

  const innerWidth = chartWidth - padLeft - padRight;
  const innerHeight = chartHeight - padTop - padBottom;
  const binWidth = innerWidth / bins.length;
  const barWidth = Math.max(12, binWidth - 10);

  // Helper for determining bar color based on score tier
  const getBarColor = (bin) => {
    if (bin.count === 0) return colors.border;
    if (bin.min >= threshold) return colors.primary; // Mint Teal - Robust
    if (bin.min >= 70) return colors.warning;       // Amber - Medium
    return colors.danger;                           // Coral - High Risk
  };

  const selectedBin = selectedBinIndex !== null ? bins[selectedBinIndex] : null;

  // Threshold x-coordinate position on SVG
  // Locate which bin corresponds to the threshold
  const thresholdBinIdx = bins.findIndex((b) => b.min >= threshold);
  const thresholdX =
    thresholdBinIdx !== -1
      ? padLeft + thresholdBinIdx * binWidth
      : padLeft + innerWidth;

  return (
    <View style={styles.container}>
      {/* Chart Canvas */}
      <View style={styles.svgContainer}>
        <Svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
          <G>
            {/* Background Grid Lines & Y-Axis Labels */}
            {yTicks.map((val, idx) => {
              const y = padTop + (idx / (yTicks.length - 1)) * innerHeight;
              return (
                <G key={`grid-${idx}`}>
                  <Line
                    x1={padLeft}
                    y1={y}
                    x2={chartWidth - padRight}
                    y2={y}
                    stroke={colors.border}
                    strokeDasharray="3 3"
                    strokeWidth={0.8}
                  />
                  <SvgText
                    x={padLeft - 6}
                    y={y + 3}
                    fill={colors.textMuted}
                    fontSize={9}
                    fontWeight="500"
                    textAnchor="end"
                  >
                    {val}
                  </SvgText>
                </G>
              );
            })}

            {/* X-Axis Base Line */}
            <Line
              x1={padLeft}
              y1={padTop + innerHeight}
              x2={chartWidth - padRight}
              y2={padTop + innerHeight}
              stroke={colors.borderHighlight}
              strokeWidth={1.2}
            />

            {/* Threshold Visual Indicator (Vertical Dashed Line) */}
            {thresholdX > padLeft && thresholdX <= chartWidth - padRight && (
              <G>
                <Line
                  x1={thresholdX}
                  y1={padTop - 8}
                  x2={thresholdX}
                  y2={padTop + innerHeight}
                  stroke={colors.primary}
                  strokeDasharray="4 2"
                  strokeWidth={1.5}
                />
                <SvgText
                  x={Math.min(chartWidth - padRight - 28, thresholdX + 2)}
                  y={padTop - 3}
                  fill={colors.primary}
                  fontSize={8}
                  fontWeight="700"
                >
                  ≥{threshold}%
                </SvgText>
              </G>
            )}

            {/* Histogram Bars */}
            {bins.map((bin, idx) => {
              const barHeight = bin.count > 0 ? Math.max(4, (bin.count / maxCount) * innerHeight) : 2;
              const x = padLeft + idx * binWidth + (binWidth - barWidth) / 2;
              const y = padTop + innerHeight - barHeight;
              const isSelected = selectedBinIndex === idx;
              const barColor = getBarColor(bin);

              return (
                <G key={`bar-${idx}`}>
                  {/* Bar Rectangle */}
                  <Rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={3}
                    fill={barColor}
                    fillOpacity={bin.count === 0 ? 0.25 : isSelected ? 1 : 0.85}
                    stroke={isSelected ? '#FFFFFF' : barColor}
                    strokeWidth={isSelected ? 1.5 : 0}
                  />

                  {/* Value Above Bar */}
                  {bin.count > 0 && (
                    <SvgText
                      x={x + barWidth / 2}
                      y={y - 4}
                      fill={isSelected ? '#FFFFFF' : barColor}
                      fontSize={9}
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {bin.count}
                    </SvgText>
                  )}

                  {/* X-Axis Bin Label */}
                  <SvgText
                    x={x + barWidth / 2}
                    y={padTop + innerHeight + 14}
                    fill={bin.min >= threshold ? colors.primary : colors.textMuted}
                    fontSize={8.5}
                    fontWeight={bin.min >= threshold ? '700' : '500'}
                    textAnchor="middle"
                  >
                    {bin.label}
                  </SvgText>
                </G>
              );
            })}
          </G>
        </Svg>
      </View>

      {/* Axis Titles */}
      <View style={styles.axisTitleRow}>
        <Text style={styles.axisTitleY}>Candidates (Count)</Text>
        <Text style={styles.axisTitleX}>Robustness Score Interval (%)</Text>
      </View>

      {/* Interactive Bin Selection Row */}
      <View style={styles.interactSection}>
        <Text style={styles.interactPrompt}>
          Tap any interval to inspect candidate distribution:
        </Text>
        <View style={styles.chipsRow}>
          {bins.map((b, idx) => {
            const isSel = selectedBinIndex === idx;
            const bColor = getBarColor(b);
            return (
              <Pressable
                key={`chip-${idx}`}
                onPress={() => setSelectedBinIndex(isSel ? null : idx)}
                style={[
                  styles.chip,
                  isSel && { borderColor: bColor, backgroundColor: 'rgba(255, 255, 255, 0.08)' },
                ]}
              >
                <View style={[styles.chipDot, { backgroundColor: bColor }]} />
                <Text style={[styles.chipText, isSel && { color: colors.textPrimary, fontWeight: '700' }]}>
                  {b.label}: {b.count}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Selected Bin Detail Card / Tooltip */}
        {selectedBin ? (
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={[styles.statusTag, { backgroundColor: getBarColor(selectedBin) + '22', borderColor: getBarColor(selectedBin) }]}>
                <Text style={[styles.statusTagText, { color: getBarColor(selectedBin) }]}>
                  {selectedBin.min >= threshold ? '✓ Robust Tier' : selectedBin.min >= 70 ? '⚠ Medium Tier' : '✕ High Risk'}
                </Text>
              </View>
              <Text style={styles.detailRange}>Score Interval: {selectedBin.range}%</Text>
            </View>
            <View style={styles.detailBody}>
              <Text style={styles.detailStat}>
                <Text style={styles.detailBold}>{selectedBin.count}</Text> candidates (
                <Text style={styles.detailBold}>
                  {total > 0 ? ((selectedBin.count / total) * 100).toFixed(1) : '0.0'}%
                </Text>{' '}
                of total {total})
              </Text>
              <Text style={styles.detailExpl}>
                {selectedBin.min >= threshold
                  ? `Exceeds the application-defined robustness threshold of ≥${threshold}%. Primer binding and specificity are optimal.`
                  : selectedBin.min >= 70
                  ? `Moderately robust. Below the ≥${threshold}% criterion due to minor secondary structures or mild Tm offset.`
                  : `High risk for mispriming or hairpin dimer formation. Manual review is recommended.`}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* Scientific Legend & Threshold Indicator */}
      <View style={styles.legendContainer}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSquare, { backgroundColor: colors.primary }]} />
          <Text style={styles.legendText}>
            Robust (≥{threshold}%)
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendSquare, { backgroundColor: colors.warning }]} />
          <Text style={styles.legendText}>Medium (70–{threshold - 1}%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendSquare, { backgroundColor: colors.danger }]} />
          <Text style={styles.legendText}>High Risk (&lt;70%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.legendDashed} />
          <Text style={styles.legendText}>Threshold Line</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
  },
  svgContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  axisTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 4,
    marginBottom: 10,
  },
  axisTitleY: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '500',
  },
  axisTitleX: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
  },
  interactSection: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  interactPrompt: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundInput,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 5,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chipText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  detailCard: {
    backgroundColor: colors.backgroundInput,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderHighlight,
    marginBottom: 10,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  detailRange: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  detailBody: {
    gap: 4,
  },
  detailStat: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  detailBold: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  detailExpl: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSquare: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendDashed: {
    width: 14,
    height: 0,
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  legendText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});

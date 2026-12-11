import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { colors } from '../theme/colors';

export const DonutChart = ({
  highCount = 17,
  mediumCount = 0,
  lowCount = 0,
  avgScore = 100.0,
  size = 140,
  strokeWidth = 16,
}) => {
  const total = highCount + mediumCount + lowCount || 1;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const highPct = (highCount / total) * 100;
  const medPct = (mediumCount / total) * 100;
  const lowPct = (lowCount / total) * 100;

  const highDash = (highPct / 100) * circumference;
  const medDash = (medPct / 100) * circumference;
  const lowDash = (lowPct / 100) * circumference;

  return (
    <View style={styles.container}>
      {/* SVG Donut */}
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size}>
          <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {/* Background Circle */}
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={colors.border}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {/* High Segment (Green) */}
            {highDash > 0 ? (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={colors.success}
                strokeWidth={strokeWidth}
                strokeDasharray={`${highDash} ${circumference}`}
                fill="none"
              />
            ) : null}
            {/* Medium Segment (Yellow) */}
            {medDash > 0 ? (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={colors.warning}
                strokeWidth={strokeWidth}
                strokeDasharray={`${medDash} ${circumference}`}
                strokeDashoffset={-highDash}
                fill="none"
              />
            ) : null}
            {/* Low Segment (Red) */}
            {lowDash > 0 ? (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={colors.danger}
                strokeWidth={strokeWidth}
                strokeDasharray={`${lowDash} ${circumference}`}
                strokeDashoffset={-(highDash + medDash)}
                fill="none"
              />
            ) : null}
          </G>
        </Svg>

        {/* Center Text */}
        <View style={styles.centerTextContainer}>
          <Text style={styles.centerValue}>{Number(avgScore).toFixed(1)}%</Text>
          <Text style={styles.centerLabel}>avg</Text>
        </View>
      </View>

      {/* Legend matching Screenshot 6 */}
      <View style={styles.legend}>
        <View style={styles.legendRow}>
          <View style={[styles.dot, { backgroundColor: colors.success }]} />
          <Text style={styles.legendLabel}>High (≥80%)</Text>
          <Text style={[styles.legendValue, { color: colors.success }]}>
            {highPct.toFixed(1)}% ({highCount})
          </Text>
        </View>

        <View style={styles.legendRow}>
          <View style={[styles.dot, { backgroundColor: colors.warning }]} />
          <Text style={styles.legendLabel}>Medium (68-79%)</Text>
          <Text style={[styles.legendValue, { color: colors.warning }]}>
            {medPct.toFixed(1)}% ({mediumCount})
          </Text>
        </View>

        <View style={styles.legendRow}>
          <View style={[styles.dot, { backgroundColor: colors.danger }]} />
          <Text style={styles.legendLabel}>Low (&lt;68%)</Text>
          <Text style={[styles.legendValue, { color: colors.danger }]}>
            {lowPct.toFixed(1)}% ({lowCount})
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  centerTextContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  centerLabel: {
    fontSize: 11,
    color: colors.textMuted,
  },
  legend: {
    flex: 1,
    marginLeft: 16,
    gap: 10,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  legendLabel: {
    flex: 1,
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  legendValue: {
    fontSize: 11,
    fontWeight: '700',
  },
});

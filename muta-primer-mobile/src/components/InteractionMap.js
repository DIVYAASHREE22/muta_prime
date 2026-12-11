import React from 'react';
import { View, ScrollView, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Line, Text as SvgText, G } from 'react-native-svg';
import { colors } from '../theme/colors';

// Resistome Navigator soft bioinformatics palette
const RN_THEME = {
  bgSurface: '#0D1B2A',
  bgCard: '#112236',
  border: '#1E3450',
  borderBright: '#2A4A70',
  lightRed: '#E57373',      // G≡C triple bond (soft light rose-red)
  lightOrange: '#FFB74D',   // A=T double bond (soft light amber-orange)
  lightYellow: '#FFF176',   // G•T wobble pair (soft light butter-yellow)
  textPrimary: '#E8F0FA',
  textSecondary: '#8BA8C8',
  textMuted: '#4A6080',
};

export const InteractionMap = ({ sequence = 'ATGCGTACGTTAGCTAGCTA', sequence2 = null }) => {
  const bases = sequence.split('');
  // In dimer formation, bottom strand anneals in anti-parallel (3' to 5')
  const bottomBases = sequence2
    ? sequence2.split('').reverse()
    : sequence.split('').reverse();

  const maxLen = Math.max(bases.length, bottomBases.length);
  const chipWidth = 22;
  const chipHeight = 24;
  const spacingX = 28;
  const paddingLeft = 45;
  const totalWidth = Math.max(360, paddingLeft + maxLen * spacingX + 25);
  const yTop = 38;
  const yBottom = 118;

  const getBaseColor = (base) => {
    return colors.bases[base] || '#3D8EF0';
  };

  const getBondInfo = (b1, b2) => {
    if (!b1 || !b2) return null;
    if ((b1 === 'G' && b2 === 'C') || (b1 === 'C' && b2 === 'G')) {
      return { type: 'GC', lines: 3, color: RN_THEME.lightRed, label: '3 H-bonds (G≡C)' };
    }
    if ((b1 === 'A' && b2 === 'T') || (b1 === 'T' && b2 === 'A')) {
      return { type: 'AT', lines: 2, color: RN_THEME.lightOrange, label: '2 H-bonds (A=T)' };
    }
    if ((b1 === 'G' && b2 === 'T') || (b1 === 'T' && b2 === 'G')) {
      return { type: 'WOBBLE', lines: 1, color: RN_THEME.lightYellow, label: 'Wobble pair (G•T)' };
    }
    return null;
  };

  // Calculate stats
  let totalBonds = 0;
  let gcCount = 0;
  let atCount = 0;
  bases.forEach((b1, idx) => {
    const bond = getBondInfo(b1, bottomBases[idx]);
    if (bond) {
      totalBonds++;
      if (bond.type === 'GC') gcCount++;
      if (bond.type === 'AT') atCount++;
    }
  });

  return (
    <View style={styles.container}>
      {/* Resistome Navigator Card Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.ctAccent} />
          <View>
            <Text style={styles.title}>Anti-Parallel Hybridization Alignment</Text>
            <Text style={styles.subtitle}>
              Top Strand (5′→3′) Annealed to Bottom Strand (3′→5′)
            </Text>
          </View>
        </View>

        {/* Bond Count Summary Badge */}
        <View style={styles.badgeWrap}>
          <Text style={styles.badgeText}>
            {totalBonds} / {maxLen} bp Paired
          </Text>
        </View>
      </View>

      {/* Alignment Track SVG Canvas */}
      <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.scroll}>
        <Svg width={totalWidth} height={175}>
          {/* Top Strand 5' Label */}
          <SvgText x={14} y={yTop + 16} fill={RN_THEME.textSecondary} fontSize="11" fontWeight="bold" fontFamily="monospace">
            5′
          </SvgText>

          {/* Bottom Strand 3' Label (Anti-parallel) */}
          <SvgText x={14} y={yBottom + 16} fill={RN_THEME.textSecondary} fontSize="11" fontWeight="bold" fontFamily="monospace">
            3′
          </SvgText>

          {/* End Markers on Right */}
          <SvgText
            x={paddingLeft + maxLen * spacingX + 4}
            y={yTop + 16}
            fill={RN_THEME.textMuted}
            fontSize="10"
            fontFamily="monospace"
          >
            3′
          </SvgText>
          <SvgText
            x={paddingLeft + maxLen * spacingX + 4}
            y={yBottom + 16}
            fill={RN_THEME.textMuted}
            fontSize="10"
            fontFamily="monospace"
          >
            5′
          </SvgText>

          {/* Vertical Hydrogen Bonding Lines */}
          {bases.map((base, idx) => {
            const x = paddingLeft + idx * spacingX + chipWidth / 2;
            const bBase = bottomBases[idx];
            const bond = getBondInfo(base, bBase);
            if (!bond) return null;

            const y1 = yTop + chipHeight + 2;
            const y2 = yBottom - 2;

            if (bond.type === 'GC') {
              // Triple hydrogen bond (3 parallel lines)
              return (
                <G key={`bond-${idx}`}>
                  <Line x1={x - 3} y1={y1} x2={x - 3} y2={y2} stroke={bond.color} strokeWidth={1.5} />
                  <Line x1={x} y1={y1} x2={x} y2={y2} stroke={bond.color} strokeWidth={1.5} />
                  <Line x1={x + 3} y1={y1} x2={x + 3} y2={y2} stroke={bond.color} strokeWidth={1.5} />
                </G>
              );
            }

            if (bond.type === 'AT') {
              // Double hydrogen bond (2 parallel lines)
              return (
                <G key={`bond-${idx}`}>
                  <Line x1={x - 2} y1={y1} x2={x - 2} y2={y2} stroke={bond.color} strokeWidth={1.5} />
                  <Line x1={x + 2} y1={y1} x2={x + 2} y2={y2} stroke={bond.color} strokeWidth={1.5} />
                </G>
              );
            }

            // Wobble pair (1 dashed line)
            return (
              <Line
                key={`bond-${idx}`}
                x1={x}
                y1={y1}
                x2={x}
                y2={y2}
                stroke={bond.color}
                strokeWidth={1.5}
                strokeDasharray="2,2"
              />
            );
          })}

          {/* Top Strand Nucleotide Rectangular Chips (No dice dots) */}
          {bases.map((base, idx) => {
            const x = paddingLeft + idx * spacingX;
            const color = getBaseColor(base);
            return (
              <G key={`top-${idx}`}>
                {/* Position Index Number above */}
                <SvgText
                  x={x + chipWidth / 2}
                  y={yTop - 6}
                  fill={RN_THEME.textMuted}
                  fontSize="8"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {idx + 1}
                </SvgText>

                {/* Flat Rectangular Nucleotide Alignment Tile */}
                <Rect
                  x={x}
                  y={yTop}
                  width={chipWidth}
                  height={chipHeight}
                  rx={4}
                  ry={4}
                  fill={color}
                  stroke="rgba(255, 255, 255, 0.15)"
                  strokeWidth={1}
                />
                <SvgText
                  x={x + chipWidth / 2}
                  y={yTop + 16}
                  fill="#FFFFFF"
                  fontSize="12"
                  fontWeight="bold"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {base}
                </SvgText>
              </G>
            );
          })}

          {/* Bottom Strand Nucleotide Rectangular Chips (Anti-parallel, No dice dots) */}
          {bottomBases.map((bBase, idx) => {
            const x = paddingLeft + idx * spacingX;
            const color = getBaseColor(bBase);
            return (
              <G key={`bottom-${idx}`}>
                {/* Flat Rectangular Nucleotide Alignment Tile */}
                <Rect
                  x={x}
                  y={yBottom}
                  width={chipWidth}
                  height={chipHeight}
                  rx={4}
                  ry={4}
                  fill={color}
                  stroke="rgba(255, 255, 255, 0.15)"
                  strokeWidth={1}
                />
                <SvgText
                  x={x + chipWidth / 2}
                  y={yBottom + 16}
                  fill="#FFFFFF"
                  fontSize="12"
                  fontWeight="bold"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {bBase}
                </SvgText>

                {/* Position Index Number below */}
                <SvgText
                  x={x + chipWidth / 2}
                  y={yBottom + chipHeight + 12}
                  fill={RN_THEME.textMuted}
                  fontSize="8"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {idx + 1}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </ScrollView>

      {/* Alignment Legend Bar with Light Red-Orange-Yellow Colors */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendBarSample, { backgroundColor: RN_THEME.lightRed }]} />
          <Text style={styles.legendText}>G≡C Strong ({gcCount})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendBarSample, { backgroundColor: RN_THEME.lightOrange }]} />
          <Text style={styles.legendText}>A=T Moderate ({atCount})</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendBarSample, { backgroundColor: RN_THEME.lightYellow }]} />
          <Text style={styles.legendText}>Wobble (G•T)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendBarSample, { backgroundColor: RN_THEME.bgSurface, borderWidth: 1, borderColor: RN_THEME.border }]} />
          <Text style={styles.legendText}>Mismatch Gap</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: RN_THEME.bgCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: RN_THEME.border,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: RN_THEME.border,
    paddingBottom: 10,
    gap: 8,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  ctAccent: {
    width: 3.5,
    height: 18,
    borderRadius: 2,
    backgroundColor: RN_THEME.lightRed,
  },
  title: {
    color: RN_THEME.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: RN_THEME.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  badgeWrap: {
    backgroundColor: 'rgba(0, 212, 180, 0.12)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 212, 180, 0.3)',
  },
  badgeText: {
    color: '#00D4B4',
    fontSize: 11,
    fontWeight: '700',
  },
  scroll: {
    marginVertical: 4,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: RN_THEME.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendBarSample: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendText: {
    color: RN_THEME.textSecondary,
    fontSize: 11,
  },
});

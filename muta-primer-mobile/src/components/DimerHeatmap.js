import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import Svg, { Rect, Text as SvgText, G } from 'react-native-svg';
import { colors } from '../theme/colors';
import { Ionicons } from '@expo/vector-icons';

// Theme tokens directly modeled from Resistome Navigator with soft, light, non-glaring tones
const RN_THEME = {
  bgSurface: '#0D1B2A',
  bgCard: '#112236',
  border: '#1E3450',
  borderBright: '#2A4A70',
  // Soft, light Red-Orange-Yellow spectrum (publication-grade, non-glaring)
  lightRed: '#E57373',       // Soft light rose-red (G≡C strong duplex)
  lightOrange: '#FFB74D',    // Soft light amber-orange (A=T moderate duplex)
  lightYellow: '#FFF176',    // Soft light butter-yellow (G•T wobble pair)
  mismatchBg: '#0D1B2A',     // Deep navy background for non-hybridized positions
  accentTeal: '#00D4B4',     // Resistome mint teal accent
  accentBlue: '#3D8EF0',     // Resistome soft cobalt
  textPrimary: '#E8F0FA',
  textSecondary: '#8BA8C8',
  textMuted: '#4A6080',
};

export const DimerHeatmap = ({ sequence1, sequence2 = null }) => {
  const [selectedCell, setSelectedCell] = useState(null);
  const [highlightDiagonal, setHighlightDiagonal] = useState(true);

  const seq1Bases = useMemo(() => (sequence1 || 'ATGC').split(''), [sequence1]);
  // Anti-parallel hybridization: Top strand 5'->3', Bottom strand 3'->5'
  const seq2Bases = useMemo(() => {
    return sequence2
      ? sequence2.split('').reverse()
      : (sequence1 || 'ATGC').split('').reverse();
  }, [sequence1, sequence2]);

  // Pairwise affinity model using soft, light Red-Orange-Yellow spectrum
  const getPairAffinity = (b1, b2) => {
    if ((b1 === 'G' && b2 === 'C') || (b1 === 'C' && b2 === 'G')) {
      return {
        score: 3,
        type: 'Watson-Crick',
        label: 'G≡C Triple Bond',
        deltaG: -2.4,
        color: RN_THEME.lightRed, // Soft Light Rose-Red (#E57373)
      };
    }
    if ((b1 === 'A' && b2 === 'T') || (b1 === 'T' && b2 === 'A')) {
      return {
        score: 2,
        type: 'Watson-Crick',
        label: 'A=T Double Bond',
        deltaG: -1.2,
        color: RN_THEME.lightOrange, // Soft Light Honey-Orange (#FFB74D)
      };
    }
    if ((b1 === 'G' && b2 === 'T') || (b1 === 'T' && b2 === 'G')) {
      return {
        score: 1,
        type: 'Wobble',
        label: 'G•T Wobble Pair',
        deltaG: -0.4,
        color: RN_THEME.lightYellow, // Soft Light Butter-Yellow (#FFF176)
      };
    }
    return {
      score: 0,
      type: 'Mismatch',
      label: 'Non-hybridized Mismatch',
      deltaG: +0.6,
      color: RN_THEME.mismatchBg, // Deep navy surface (#0D1B2A)
    };
  };

  const getBaseColor = (base) => {
    return colors.bases[base] || RN_THEME.accentTeal;
  };

  // Identify the longest contiguous diagonal duplex stem (dot-plot alignment)
  const maxDuplex = useMemo(() => {
    let maxLen = 0;
    let maxStart = null;
    let totalPairs = 0;

    for (let i = 0; i < seq1Bases.length; i++) {
      for (let j = 0; j < seq2Bases.length; j++) {
        const info = getPairAffinity(seq1Bases[i], seq2Bases[j]);
        if (info.score >= 2) {
          totalPairs++;
          let len = 0;
          while (
            i + len < seq1Bases.length &&
            j + len < seq2Bases.length &&
            getPairAffinity(seq1Bases[i + len], seq2Bases[j + len]).score >= 2
          ) {
            len++;
          }
          if (len > maxLen) {
            maxLen = len;
            maxStart = { i, j, len };
          }
        }
      }
    }
    return { maxLen, maxStart, totalPairs };
  }, [seq1Bases, seq2Bases]);

  const isCellInMaxDuplex = (i, j) => {
    if (!highlightDiagonal || !maxDuplex.maxStart || maxDuplex.maxLen < 2) return false;
    const { i: startI, j: startJ, len } = maxDuplex.maxStart;
    return i >= startI && i < startI + len && j === startJ + (i - startI);
  };

  // Seamless SVG Matrix sizing
  const cellSize = 19;
  const leftAxisWidth = 36;
  const topAxisHeight = 36;
  const totalSvgWidth = leftAxisWidth + seq1Bases.length * cellSize + 15;
  const totalSvgHeight = topAxisHeight + seq2Bases.length * cellSize + 15;

  return (
    <View style={styles.rnCard}>
      {/* Resistome Navigator Card Header with Accent Bar */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.ctAccent} />
          <View>
            <Text style={styles.title}>Thermodynamic Hybridization Dot-Plot</Text>
            <Text style={styles.subtitle}>
              Anti-Parallel Affinity Raster · Top (5′→3′) vs Bottom (3′→5′)
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => setHighlightDiagonal(!highlightDiagonal)}
          style={[styles.toggleBtn, highlightDiagonal && styles.toggleBtnActive]}
        >
          <Ionicons
            name="sparkles-outline"
            size={12}
            color={highlightDiagonal ? RN_THEME.accentTeal : RN_THEME.textSecondary}
          />
          <Text style={[styles.toggleBtnText, highlightDiagonal && styles.toggleBtnTextActive]}>
            Duplex Trace
          </Text>
        </Pressable>
      </View>

      {/* Resistome Navigator Stat Chips */}
      <View style={styles.statsRow}>
        <View style={styles.statChip}>
          <View style={styles.scIconWrap}>
            <Ionicons name="link-outline" size={14} color={RN_THEME.lightRed} />
          </View>
          <View>
            <Text style={[styles.scVal, { color: maxDuplex.maxLen >= 4 ? RN_THEME.lightRed : RN_THEME.accentTeal }]}>
              {maxDuplex.maxLen} bp
            </Text>
            <Text style={styles.scLabel}>{maxDuplex.maxLen >= 4 ? 'High Dimer Risk' : 'Low Dimer Risk'}</Text>
          </View>
        </View>

        <View style={styles.statChip}>
          <View style={styles.scIconWrap}>
            <Ionicons name="pie-chart-outline" size={14} color={RN_THEME.lightOrange} />
          </View>
          <View>
            <Text style={styles.scVal}>
              {Math.round((maxDuplex.totalPairs / (seq1Bases.length * seq2Bases.length)) * 100)}%
            </Text>
            <Text style={styles.scLabel}>Pairing Frequency</Text>
          </View>
        </View>

        <View style={styles.statChip}>
          <View style={styles.scIconWrap}>
            <Ionicons name="git-compare-outline" size={14} color={RN_THEME.accentBlue} />
          </View>
          <View>
            <Text style={styles.scVal}>Anti-Parallel</Text>
            <Text style={styles.scLabel}>5′:3′ Annealing</Text>
          </View>
        </View>
      </View>

      {/* Selected Cell Inspection Banner */}
      {selectedCell ? (
        <View style={styles.inspectorBanner}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <View style={[styles.cellDot, { backgroundColor: selectedCell.info.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.inspectorTitle}>
                Top #{selectedCell.i + 1} ({selectedCell.b1}) × Bottom #{selectedCell.j + 1} ({selectedCell.b2})
              </Text>
              <Text style={styles.inspectorDetails}>
                {selectedCell.info.label} • Predicted free energy contribution:{' '}
                <Text style={styles.accentText}>{selectedCell.info.deltaG} kcal/mol</Text>
              </Text>
            </View>
          </View>
          <Pressable onPress={() => setSelectedCell(null)} style={{ padding: 4 }}>
            <Ionicons name="close-circle-outline" size={18} color={RN_THEME.textSecondary} />
          </Pressable>
        </View>
      ) : (
        <View style={styles.promptBanner}>
          <Ionicons name="finger-print-outline" size={13} color={RN_THEME.textMuted} />
          <Text style={styles.promptText}>
            Click any coordinate in the continuous raster to inspect nucleotide free energy
          </Text>
        </View>
      )}

      {/* Seamless Continuous SVG Heatmap Canvas */}
      <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.gridScroll}>
        <Svg width={totalSvgWidth} height={totalSvgHeight}>
          {/* Axis Corner Origin Label */}
          <SvgText
            x={12}
            y={20}
            fill={RN_THEME.textMuted}
            fontSize="9"
            fontWeight="bold"
            fontFamily="monospace"
          >
            3′↵5′
          </SvgText>

          {/* Top Axis: Column Base Names & Position Numbers (Top Strand 5' -> 3') */}
          {seq1Bases.map((b1, i) => {
            const x = leftAxisWidth + i * cellSize + cellSize / 2;
            const colColor = getBaseColor(b1);
            return (
              <G key={`col-lbl-${i}`}>
                <SvgText
                  x={x}
                  y={12}
                  fill={RN_THEME.textMuted}
                  fontSize="7.5"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {i + 1}
                </SvgText>
                <SvgText
                  x={x}
                  y={26}
                  fill={colColor}
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  {b1}
                </SvgText>
              </G>
            );
          })}

          {/* Left Axis: Row Base Names & Position Numbers (Bottom Strand 3' -> 5') */}
          {seq2Bases.map((b2, j) => {
            const y = topAxisHeight + j * cellSize + cellSize / 2;
            const rowColor = getBaseColor(b2);
            return (
              <G key={`row-lbl-${j}`}>
                <SvgText
                  x={12}
                  y={y + 3}
                  fill={RN_THEME.textMuted}
                  fontSize="7.5"
                  fontFamily="monospace"
                >
                  {j + 1}
                </SvgText>
                <SvgText
                  x={24}
                  y={y + 4}
                  fill={rowColor}
                  fontSize="11"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {b2}
                </SvgText>
              </G>
            );
          })}

          {/* Seamless Continuous Matrix Cells (Flat, Zero-Gap Color Tiles) */}
          {seq2Bases.map((b2, j) =>
            seq1Bases.map((b1, i) => {
              const x = leftAxisWidth + i * cellSize;
              const y = topAxisHeight + j * cellSize;
              const info = getPairAffinity(b1, b2);
              const isSelected = selectedCell?.i === i && selectedCell?.j === j;
              const inDuplex = isCellInMaxDuplex(i, j);

              return (
                <Rect
                  key={`cell-${i}-${j}`}
                  x={x}
                  y={y}
                  width={cellSize}
                  height={cellSize}
                  fill={info.color}
                  stroke={
                    isSelected
                      ? '#FFFFFF'
                      : inDuplex
                      ? '#FFFFFF'
                      : 'rgba(30, 52, 80, 0.4)'
                  }
                  strokeWidth={isSelected ? 2 : inDuplex ? 1.5 : 0.5}
                  onPress={() => setSelectedCell(isSelected ? null : { i, j, b1, b2, info })}
                />
              );
            })
          )}
        </Svg>
      </ScrollView>

      {/* Resistome Navigator Style Legend Bar */}
      <View style={styles.scaleContainer}>
        <Text style={styles.scaleTitle}>Thermodynamic Affinity Spectrum:</Text>

        <View style={styles.gradientBarWrap}>
          <View style={styles.gradientBar}>
            <View style={[styles.gradSeg, { backgroundColor: RN_THEME.lightRed }]} />
            <View style={[styles.gradSeg, { backgroundColor: RN_THEME.lightOrange }]} />
            <View style={[styles.gradSeg, { backgroundColor: RN_THEME.lightYellow }]} />
            <View style={[styles.gradSeg, { backgroundColor: RN_THEME.mismatchBg }]} />
          </View>
          <View style={styles.gradLabels}>
            <Text style={styles.gradLabelText}>-2.4 (G≡C)</Text>
            <Text style={styles.gradLabelText}>-1.2 (A=T)</Text>
            <Text style={styles.gradLabelText}>-0.4 (Wobble)</Text>
            <Text style={styles.gradLabelText}>+0.6 kcal/mol (Mismatch)</Text>
          </View>
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendBox, { backgroundColor: RN_THEME.lightRed }]} />
            <Text style={styles.legendText}>Light Red: G≡C Strong (-2.4 kcal)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendBox, { backgroundColor: RN_THEME.lightOrange }]} />
            <Text style={styles.legendText}>Light Orange: A=T Moderate (-1.2 kcal)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendBox, { backgroundColor: RN_THEME.lightYellow }]} />
            <Text style={styles.legendText}>Light Yellow: G•T Wobble (-0.4 kcal)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendBox, { backgroundColor: RN_THEME.mismatchBg, borderWidth: 1, borderColor: RN_THEME.border }]} />
            <Text style={styles.legendText}>Deep Surface: Mismatch</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  rnCard: {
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
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: RN_THEME.bgSurface,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: RN_THEME.border,
  },
  toggleBtnActive: {
    backgroundColor: 'rgba(0, 212, 180, 0.12)',
    borderColor: RN_THEME.accentTeal,
  },
  toggleBtnText: {
    color: RN_THEME.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  toggleBtnTextActive: {
    color: RN_THEME.accentTeal,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  statChip: {
    flex: 1,
    minWidth: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: RN_THEME.bgSurface,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: RN_THEME.border,
  },
  scIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scVal: {
    color: RN_THEME.textPrimary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  scLabel: {
    color: RN_THEME.textMuted,
    fontSize: 9.5,
    fontWeight: '500',
  },
  promptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  promptText: {
    color: RN_THEME.textMuted,
    fontSize: 11,
    fontStyle: 'italic',
  },
  inspectorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: RN_THEME.bgSurface,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderLeftWidth: 3.5,
    borderColor: RN_THEME.border,
    borderLeftColor: RN_THEME.lightRed,
    gap: 8,
  },
  cellDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  inspectorTitle: {
    color: RN_THEME.textPrimary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  inspectorDetails: {
    color: RN_THEME.textSecondary,
    fontSize: 10.5,
    marginTop: 2,
  },
  accentText: {
    color: RN_THEME.accentRed,
    fontWeight: '700',
  },
  gridScroll: {
    maxHeight: 330,
    borderRadius: 8,
    backgroundColor: RN_THEME.bgSurface,
    borderWidth: 1,
    borderColor: RN_THEME.border,
    padding: 6,
  },
  scaleContainer: {
    backgroundColor: RN_THEME.bgSurface,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: RN_THEME.border,
    gap: 8,
  },
  scaleTitle: {
    color: RN_THEME.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  gradientBarWrap: {
    gap: 4,
  },
  gradientBar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  gradSeg: {
    flex: 1,
  },
  gradLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gradLabelText: {
    color: RN_THEME.textMuted,
    fontSize: 9,
    fontFamily: 'monospace',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: RN_THEME.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendBox: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendText: {
    color: RN_THEME.textSecondary,
    fontSize: 10,
    fontWeight: '500',
  },
});

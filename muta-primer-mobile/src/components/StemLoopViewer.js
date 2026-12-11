import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import Svg, { Rect, Circle, Line, Text as SvgText, Path, G } from 'react-native-svg';
import { colors } from '../theme/colors';
import { findStemLoop } from '../utils/bioUtils';

// SVG Icons to eliminate any missing web font glyphs
const LinearStrandIcon = ({ color, size = 14 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Line x1="3" y1="12" x2="21" y2="12" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    <Circle cx="6" cy="12" r="2.5" fill={color} />
    <Circle cx="12" cy="12" r="2.5" fill={color} />
    <Circle cx="18" cy="12" r="2.5" fill={color} />
  </Svg>
);

const StemLoopIcon = ({ color, size = 14 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7 20V12C7 7.5 10.5 4 15 4C19.5 4 23 7.5 23 12C23 16.5 19.5 20 15 20C12.5 20 10.5 18.8 9.5 17"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      transform="scale(0.8) translate(1, 1)"
    />
    <Line x1="4" y1="13" x2="7.5" y2="13" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Line x1="4" y1="17" x2="7.5" y2="17" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </Svg>
);

const InfoIcon = ({ color, size = 13 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
    <Line x1="12" y1="11" x2="12" y2="17" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Circle cx="12" cy="7.5" r="1.2" fill={color} />
  </Svg>
);

const CheckCircleIcon = ({ color, size = 16 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
    <Path d="M8 12L11 15L16 9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const CloseCircleIcon = ({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
    <Line x1="15" y1="9" x2="9" y2="15" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Line x1="9" y1="9" x2="15" y2="15" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </Svg>
);

export const StemLoopViewer = ({
  sequence = 'ATGCGTACGTTAGCTAGCTAGCTA',
  deltaG = 0,
  isStable = false,
  width = 340,
  height = 380,
}) => {
  const [conformationMode, setConformationMode] = useState('predicted'); // 'predicted' | 'schematic'
  const [selectedBaseIdx, setSelectedBaseIdx] = useState(null);

  const structure = findStemLoop(sequence);

  if (!structure) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>Sequence too short for 2D structure analysis.</Text>
      </View>
    );
  }

  const { pairs, loopBases, pairedCount, dotBracketStr, baseMap } = structure;
  
  // A secondary structure is thermodynamically folded if isStable is true OR deltaG < -1.5 kcal/mol with paired bases
  const isActuallyFolded = isStable === true || (typeof deltaG === 'number' && deltaG < -1.5 && pairedCount > 0);
  
  // In 'predicted' mode: if not stable, show the linear unfolded single strand
  // In 'schematic' mode: always show the 2D stem-loop folded schematic
  const isLinearPredicted = conformationMode === 'predicted' && !isActuallyFolded;

  const cx = width / 2;
  const cyLoop = 90;
  const loopRadius = 55;
  const stemSpacingY = 32;
  const stemWidth = 110;
  const leftX = cx - stemWidth / 2;
  const rightX = cx + stemWidth / 2;
  const nodeRadius = 14;

  const getBaseColor = (base) => {
    return colors.bases[base] || colors.primary;
  };

  const getBaseFullName = (b) => {
    switch (b) {
      case 'A': return 'Adenine';
      case 'T': return 'Thymine';
      case 'G': return 'Guanine';
      case 'C': return 'Cytosine';
      default: return 'Nucleotide';
    }
  };

  // Generate loop coordinates in an arc
  const loopCoords = loopBases.map((item, idx) => {
    const total = loopBases.length;
    const angle = Math.PI - (Math.PI / (total + 1)) * (idx + 1);
    const x = cx + loopRadius * Math.cos(angle);
    const y = cyLoop - loopRadius * Math.sin(angle);
    return { ...item, x, y };
  });

  // Selected base inspection info
  const selectedInfo = selectedBaseIdx !== null ? baseMap[selectedBaseIdx] : null;

  // Linear layout coordinates
  const linearNodeRadius = 12;
  const linearSpacingX = 28;
  const linearPaddingX = 35;
  const linearTotalWidth = Math.max(width, linearPaddingX + sequence.length * linearSpacingX + 25);
  const linearY = 70;

  const [showNotationHelp, setShowNotationHelp] = useState(false);

  return (
    <View style={styles.container}>
      {/* Conformation Mode Switcher */}
      <View style={styles.conformationBar}>
        <Pressable
          onPress={() => setConformationMode('predicted')}
          style={[styles.conformationTab, conformationMode === 'predicted' && styles.conformationTabActive]}
        >
          <LinearStrandIcon
            size={16}
            color={conformationMode === 'predicted' ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.conformationTabText, conformationMode === 'predicted' && styles.conformationTabTextActive]}>
            Predicted Native State
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setConformationMode('schematic')}
          style={[styles.conformationTab, conformationMode === 'schematic' && styles.conformationTabActive]}
        >
          <StemLoopIcon
            size={16}
            color={conformationMode === 'schematic' ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.conformationTabText, conformationMode === 'schematic' && styles.conformationTabTextActive]}>
            Stem-Loop Schematic
          </Text>
        </Pressable>
      </View>

      {/* Secondary Structure State & Vienna Dot-Bracket Card */}
      <View style={styles.dotBracketBox}>
        <View style={styles.dotBracketHeader}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.dotBracketLabel}>Secondary Structure Status</Text>
            <Text style={styles.conformationMainText}>
              {conformationMode === 'predicted'
                ? (isLinearPredicted
                    ? 'Linear / Completely Unfolded'
                    : 'Intramolecular Stem-Loop Folded')
                : 'Intramolecular Stem-Loop Schematic'}
            </Text>
            <Text style={styles.conformationSubText}>
              {conformationMode === 'predicted'
                ? (isLinearPredicted
                    ? `✓ Unfolded in solution (ΔG = ${deltaG > 0 ? '+' : ''}${deltaG} kcal/mol) — Optimal for high-efficiency PCR binding`
                    : `⚠️ Stable secondary structure (ΔG = ${deltaG} kcal/mol) — Competes with template annealing`)
                : (pairedCount > 0
                    ? `2D folding schematic showing ${pairedCount} bp paired stem and ${loopBases.length} nt loop`
                    : '0 complementary stem pairs detected')}
            </Text>
          </View>
          <Pressable
            onPress={() => setShowNotationHelp(!showNotationHelp)}
            style={styles.helpPill}
          >
            <InfoIcon size={13} color={colors.primary} />
            <Text style={styles.helpPillText}>{showNotationHelp ? 'Hide Guide' : 'What is Dot-Bracket?'}</Text>
          </Pressable>
        </View>

        {showNotationHelp && (
          <View style={styles.notationHelpCard}>
            <Text style={styles.notationHelpTitle}>Vienna Dot-Bracket Standard Notation:</Text>
            <Text style={styles.notationHelpItem}>
              • <Text style={styles.boldText}>'.' (Dot):</Text> Unpaired nucleotide (free single strand or loop). All dots mean the primer stays completely unfolded in solution.
            </Text>
            <Text style={styles.notationHelpItem}>
              • <Text style={styles.boldText}>'(' and ')' (Parentheses):</Text> Complementary base pair forming a double-stranded hairpin stem (e.g. 5'-G paired with 3'-C).
            </Text>
            <Text style={styles.notationHelpFooter}>
              Universal bioinformatics standard used by Primer3, NCBI Primer-BLAST, and ViennaRNA packages.
            </Text>
          </View>
        )}

        <View style={styles.notationDivider} />

        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.notationLabel}>5′ → 3′ Base Sequence & Pairing Vector:</Text>
            <Text style={styles.notationLegend}>'.' = Free base | '()' = Duplex</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monoScroll}>
            <View>
              <Text style={styles.dotBracketMono}>
                Seq:   {sequence.split('').join(' ')}
              </Text>
              <Text style={[styles.dotBracketMono, { color: isLinearPredicted ? colors.textMuted : colors.primary, marginTop: 2 }]}>
                Dot:   {isLinearPredicted ? '. '.repeat(sequence.length) : dotBracketStr.split('').join(' ')}
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>

      {/* SVG Canvas */}
      {isLinearPredicted ? (
        /* Linear Unfolded Single-Strand Visualization */
        <View style={styles.linearWrapper}>
          <View style={styles.linearNotice}>
            <CheckCircleIcon size={16} color={colors.success} />
            <Text style={styles.linearNoticeText}>
              ΔG = {deltaG > 0 ? '+' : ''}{deltaG} kcal/mol — Predicted Native State: Unfolded Random Coil (High PCR Efficiency)
            </Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Svg width={linearTotalWidth} height={140}>
              {/* Backbone line */}
              <Line
                x1={linearPaddingX}
                y1={linearY}
                x2={linearPaddingX + (sequence.length - 1) * linearSpacingX}
                y2={linearY}
                stroke={colors.borderHighlight}
                strokeWidth={2}
              />

              {/* 5' label */}
              <SvgText x={12} y={linearY + 4} fill={colors.textSecondary} fontSize="12" fontWeight="bold">
                5'
              </SvgText>

              {/* 3' label */}
              <SvgText
                x={linearPaddingX + sequence.length * linearSpacingX + 6}
                y={linearY + 4}
                fill={colors.textSecondary}
                fontSize="12"
                fontWeight="bold"
              >
                3'
              </SvgText>

              {/* Base nodes */}
              {sequence.split('').map((base, idx) => {
                const x = linearPaddingX + idx * linearSpacingX;
                const isSelected = selectedBaseIdx === idx;
                const color = getBaseColor(base);

                return (
                  <G key={`linear-${idx}`} onPress={() => setSelectedBaseIdx(isSelected ? null : idx)}>
                    {isSelected && (
                      <Rect
                        x={x - linearNodeRadius - 3}
                        y={linearY - linearNodeRadius - 3}
                        width={(linearNodeRadius + 3) * 2}
                        height={(linearNodeRadius + 3) * 2}
                        rx={6}
                        ry={6}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    )}
                    <Rect
                      x={x - linearNodeRadius}
                      y={linearY - linearNodeRadius}
                      width={linearNodeRadius * 2}
                      height={linearNodeRadius * 2}
                      rx={4}
                      ry={4}
                      fill={color}
                      stroke="rgba(255, 255, 255, 0.15)"
                      strokeWidth={1}
                    />
                    <SvgText
                      x={x}
                      y={linearY + 4}
                      fill="#FFFFFF"
                      fontSize="10"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {base}
                    </SvgText>
                    {/* Index numbers */}
                    <SvgText
                      x={x}
                      y={linearY + 22}
                      fill={colors.textMuted}
                      fontSize="9"
                      textAnchor="middle"
                    >
                      {idx + 1}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>
          </ScrollView>
        </View>
      ) : (
        /* Folded Hairpin Stem-Loop Visualization */
        <Svg width={width} height={height}>
          {/* Background Arc connecting top of stems through the loop */}
          <Path
            d={`M ${leftX} ${cyLoop} A ${loopRadius} ${loopRadius} 0 0 1 ${rightX} ${cyLoop}`}
            fill="none"
            stroke={colors.borderHighlight}
            strokeWidth="2"
            strokeDasharray="4,4"
          />

          {/* Stem Base Pairing Bonds */}
          {pairs.map((p, idx) => {
            const y = cyLoop + (idx + 1) * stemSpacingY;
            return (
              <React.Fragment key={`pair-${idx}`}>
                <Line
                  x1={leftX + nodeRadius}
                  y1={y}
                  x2={rightX - nodeRadius}
                  y2={y}
                  stroke={p.isPaired ? colors.primary : colors.border}
                  strokeWidth={p.isPaired ? 2.5 : 1}
                  strokeDasharray={p.isPaired ? 'none' : '3,3'}
                />
              </React.Fragment>
            );
          })}

          {/* Left Stem Nodes */}
          {pairs.map((p, idx) => {
            const y = cyLoop + (idx + 1) * stemSpacingY;
            const color = getBaseColor(p.leftBase);
            const isSelected = selectedBaseIdx === p.leftIndex;
            return (
              <G
                key={`left-node-${idx}`}
                onPress={() => setSelectedBaseIdx(isSelected ? null : p.leftIndex)}
              >
                {isSelected && (
                  <Rect
                    x={leftX - nodeRadius - 3}
                    y={y - nodeRadius - 3}
                    width={(nodeRadius + 3) * 2}
                    height={(nodeRadius + 3) * 2}
                    rx={6}
                    ry={6}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                )}
                <Rect
                  x={leftX - nodeRadius}
                  y={y - nodeRadius}
                  width={nodeRadius * 2}
                  height={nodeRadius * 2}
                  rx={4}
                  ry={4}
                  fill={color}
                  stroke="rgba(255, 255, 255, 0.18)"
                  strokeWidth={1}
                />
                <SvgText
                  x={leftX}
                  y={y + 4}
                  fill="#FFFFFF"
                  fontSize="12"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {p.leftBase}
                </SvgText>
              </G>
            );
          })}

          {/* Right Stem Nodes */}
          {pairs.map((p, idx) => {
            const y = cyLoop + (idx + 1) * stemSpacingY;
            const color = getBaseColor(p.rightBase);
            const isSelected = selectedBaseIdx === p.rightIndex;
            return (
              <G
                key={`right-node-${idx}`}
                onPress={() => setSelectedBaseIdx(isSelected ? null : p.rightIndex)}
              >
                {isSelected && (
                  <Rect
                    x={rightX - nodeRadius - 3}
                    y={y - nodeRadius - 3}
                    width={(nodeRadius + 3) * 2}
                    height={(nodeRadius + 3) * 2}
                    rx={6}
                    ry={6}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                )}
                <Rect
                  x={rightX - nodeRadius}
                  y={y - nodeRadius}
                  width={nodeRadius * 2}
                  height={nodeRadius * 2}
                  rx={4}
                  ry={4}
                  fill={color}
                  stroke="rgba(255, 255, 255, 0.18)"
                  strokeWidth={1}
                />
                <SvgText
                  x={rightX}
                  y={y + 4}
                  fill="#FFFFFF"
                  fontSize="12"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {p.rightBase}
                </SvgText>
              </G>
            );
          })}

          {/* Loop Nodes */}
          {loopCoords.map((item, idx) => {
            const color = getBaseColor(item.base);
            const isSelected = selectedBaseIdx === item.index;
            return (
              <G
                key={`loop-node-${idx}`}
                onPress={() => setSelectedBaseIdx(isSelected ? null : item.index)}
              >
                {isSelected && (
                  <Rect
                    x={item.x - nodeRadius - 3}
                    y={item.y - nodeRadius - 3}
                    width={(nodeRadius + 3) * 2}
                    height={(nodeRadius + 3) * 2}
                    rx={6}
                    ry={6}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                )}
                <Rect
                  x={item.x - nodeRadius}
                  y={item.y - nodeRadius}
                  width={nodeRadius * 2}
                  height={nodeRadius * 2}
                  rx={4}
                  ry={4}
                  fill={color}
                  stroke="rgba(255, 255, 255, 0.18)"
                  strokeWidth={1}
                />
                <SvgText
                  x={item.x}
                  y={item.y + 4}
                  fill="#FFFFFF"
                  fontSize="12"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {item.base}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      )}

      {/* Interactive Nucleotide Tap Inspector Card */}
      {selectedInfo ? (
        <View style={styles.inspectorCard}>
          <View style={styles.inspectorHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.legendDot, { backgroundColor: getBaseColor(selectedInfo.base) }]} />
              <Text style={styles.inspectorTitle}>
                Position #{selectedInfo.index + 1}: {getBaseFullName(selectedInfo.base)} ({selectedInfo.base})
              </Text>
            </View>
            <Pressable onPress={() => setSelectedBaseIdx(null)}>
              <CloseCircleIcon size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.inspectorBody}>
            <Text style={styles.inspectorText}>
              • <Text style={styles.boldText}>Structural Region:</Text> {selectedInfo.role === 'stem' ? 'Duplex Stem' : 'Unpaired Loop'}
            </Text>
            <Text style={styles.inspectorText}>
              • <Text style={styles.boldText}>Pairing Status:</Text>{' '}
              {selectedInfo.isPaired
                ? `Watson-Crick Bond with #${selectedInfo.pairedWith + 1} ${getBaseFullName(selectedInfo.oppBase)} (${selectedInfo.base}=${selectedInfo.oppBase})`
                : 'Unpaired (Steric loop strain)'}
            </Text>
          </View>
        </View>
      ) : (
        <Text style={styles.tapPrompt}>Tap any nucleotide bead to inspect pairing & position details</Text>
      )}

      {/* Legend matching Screenshot 13 */}
      <View style={styles.legendContainer}>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.bases.A }]} />
            <Text style={styles.legendText}>A - Adenine</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.bases.T }]} />
            <Text style={styles.legendText}>T - Thymine</Text>
          </View>
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.bases.G }]} />
            <Text style={styles.legendText}>G - Guanine</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.bases.C }]} />
            <Text style={styles.legendText}>C - Cytosine</Text>
          </View>
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendLine, { backgroundColor: colors.primary }]} />
            <Text style={styles.legendText}>Paired base</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendLine, { backgroundColor: colors.borderHighlight, borderStyle: 'dashed' }]} />
            <Text style={styles.legendText}>Unpaired</Text>
          </View>
        </View>
      </View>

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    width: '100%',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  conformationBar: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundInput,
    borderRadius: 24,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    width: '100%',
    gap: 6,
  },
  conformationTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  conformationTabActive: {
    backgroundColor: colors.backgroundCardElevated,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  conformationTabText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  conformationTabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  dotBracketBox: {
    backgroundColor: colors.backgroundInput,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    width: '100%',
    marginBottom: 12,
    gap: 6,
  },
  dotBracketHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  dotBracketLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  conformationMainText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  conformationSubText: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  helpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.backgroundCardElevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  helpPillText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '600',
  },
  notationHelpCard: {
    backgroundColor: colors.backgroundCardElevated,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 6,
    gap: 4,
  },
  notationHelpTitle: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  notationHelpItem: {
    color: colors.textSecondary,
    fontSize: 10.5,
    lineHeight: 15,
  },
  notationHelpFooter: {
    color: colors.textMuted,
    fontSize: 10,
    fontStyle: 'italic',
    marginTop: 2,
  },
  notationDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  notationLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  notationLegend: {
    color: colors.textMuted,
    fontSize: 9.5,
    fontFamily: 'monospace',
  },
  monoScroll: {
    width: '100%',
  },
  dotBracketMono: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: colors.textPrimary,
    letterSpacing: 1,
  },
  linearWrapper: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 10,
  },
  linearNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.successMuted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  linearNoticeText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '600',
  },
  tapPrompt: {
    color: colors.textMuted,
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'center',
  },
  inspectorCard: {
    backgroundColor: colors.backgroundCardElevated,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    width: '100%',
    marginTop: 10,
    marginBottom: 6,
    gap: 6,
  },
  inspectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 6,
  },
  inspectorTitle: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  inspectorBody: {
    gap: 4,
  },
  inspectorText: {
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  boldText: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  legendContainer: {
    marginTop: 12,
    width: '100%',
    paddingHorizontal: 20,
    gap: 8,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 120,
    gap: 8,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendLine: {
    width: 18,
    height: 3,
    borderRadius: 2,
  },
  legendText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  schematicNotice: {
    marginTop: 14,
    marginHorizontal: 10,
    padding: 10,
    backgroundColor: colors.backgroundInput,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  schematicNoticeText: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 15,
    fontStyle: 'italic',
  },
});

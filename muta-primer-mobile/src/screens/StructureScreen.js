import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { colors } from '../theme/colors';
import { HeaderBar } from '../components/HeaderBar';
import { StemLoopViewer } from '../components/StemLoopViewer';
import { MetricCard } from '../components/MetricCard';
import { primerService } from '../api/primerService';
import { estimateStructureThermodynamics } from '../utils/bioUtils';

// SVG Icons to eliminate any missing web font glyphs
const AlertCircleIcon = ({ color, size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
    <Line x1="12" y1="8" x2="12" y2="12" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Circle cx="12" cy="16" r="1.2" fill={color} />
  </Svg>
);

const InfoIcon = ({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
    <Line x1="12" y1="11" x2="12" y2="17" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Circle cx="12" cy="7.5" r="1.2" fill={color} />
  </Svg>
);

const ChevronUpIcon = ({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M18 15L12 9L6 15" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const ChevronDownIcon = ({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 9L12 15L18 9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const StructureScreen = ({ currentJob, selectedPrimer }) => {
  // Sync sequence directly with selectedPrimer from navigation
  const currentSeq = selectedPrimer?.sequence || 'ATGCGTACGTTAGCTAGCTAGCTA';
  const [sequence, setSequence] = useState(currentSeq);
  const [loading, setLoading] = useState(false);
  const [thermoData, setThermoData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showExplanation, setShowExplanation] = useState(false);

  // Keep sequence state synchronized when selectedPrimer changes
  useEffect(() => {
    if (selectedPrimer?.sequence && selectedPrimer.sequence !== sequence) {
      setSequence(selectedPrimer.sequence);
    }
  }, [selectedPrimer?.sequence]);

  const jobId = currentJob?.id || 1;

  // Fetch thermodynamic ΔG upon sequence change
  const fetchThermodynamics = async () => {
    if (!sequence || sequence.trim().length === 0) {
      setErrorMsg('Sequence is empty.');
      setThermoData(null);
      return;
    }

    // Validate DNA alphabet
    const cleanSeq = sequence.trim().toUpperCase();
    if (!/^[ATGC]+$/.test(cleanSeq)) {
      setErrorMsg('Invalid DNA sequence. Only canonical bases (A, T, G, C) are supported.');
      setThermoData(null);
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const data = await primerService.calculateStructureThermodynamics(cleanSeq, 37.0, 50.0);
      setThermoData(data);
    } catch (err) {
      // Gracefully fall back to client-side thermodynamic estimation
      const fallback = estimateStructureThermodynamics(cleanSeq, 37.0, 50.0);
      setThermoData(fallback);
      setErrorMsg('');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThermodynamics();
  }, [sequence]);

  const hairpin = thermoData?.hairpin;
  const dimer = thermoData?.dimer;

  // Determine hairpin stability color
  const hairpinDeltaG = hairpin?.delta_g;
  const hairpinAvailable = typeof hairpinDeltaG === 'number';
  const isHairpinStable = hairpin?.is_stable; // True if delta_g < -1.5 kcal/mol

  const getDeltaGBadge = () => {
    if (!hairpinAvailable) return { text: 'ΔG: Unavailable', type: 'default', color: colors.textMuted };
    if (hairpinDeltaG < -2.0) {
      return { text: `ΔG: ${hairpinDeltaG} kcal/mol (Stable Hairpin)`, type: 'danger', color: colors.danger };
    }
    if (hairpinDeltaG < 0.0) {
      return { text: `ΔG: ${hairpinDeltaG} kcal/mol (Mild Hairpin)`, type: 'warning', color: colors.warning };
    }
    return { text: `ΔG: +${hairpinDeltaG} kcal/mol (Unfolded)`, type: 'success', color: colors.success };
  };

  const badgeInfo = getDeltaGBadge();

  return (
    <View style={styles.screen}>
      <HeaderBar title="2D Structure" jobId={jobId} onRefresh={fetchThermodynamics} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Structure Metadata Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Structure Metadata</Text>
            {loading && <ActivityIndicator size="small" color={colors.primary} />}
          </View>

          <View style={styles.badgeRow}>
            <View style={[styles.metaBadge, { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: colors.success }]}>
              <Text style={[styles.metaBadgeText, { color: colors.success }]}>
                {selectedPrimer ? `Primer #${selectedPrimer.id || 1}` : 'Top Candidate'}
              </Text>
            </View>

            <View style={[styles.metaBadge, { backgroundColor: badgeInfo.color + '22', borderColor: badgeInfo.color }]}>
              <Text style={[styles.metaBadgeText, { color: badgeInfo.color }]}>{badgeInfo.text}</Text>
            </View>

            <View style={[styles.metaBadge, { backgroundColor: 'rgba(139, 92, 246, 0.15)', borderColor: colors.secondary }]}>
              <Text style={[styles.metaBadgeText, { color: colors.secondary }]}>Stem-Loop / Hairpin</Text>
            </View>

            <View style={[styles.metaBadge, { backgroundColor: 'rgba(59, 130, 246, 0.15)', borderColor: colors.blue }]}>
              <Text style={[styles.metaBadgeText, { color: colors.blue }]}>Job #{jobId}</Text>
            </View>
          </View>

          <Text style={styles.metaSeqLabel}>Active Oligonucleotide ({sequence.length} nt):</Text>
          <Text style={styles.metaSeqText} numberOfLines={2}>
            {sequence}
          </Text>
        </View>

        {/* Thermodynamic Free Energy KPI Cards */}
        {hairpinAvailable ? (
          <View style={styles.metricsGrid}>
            <View style={styles.metricRow}>
              <MetricCard
                label="Hairpin ΔG"
                value={`${hairpinDeltaG}`}
                unit="kcal/mol"
                subtitle="Intramolecular Stem-Loop"
                badgeText={isHairpinStable ? 'Stable' : 'Unstable'}
                badgeType={isHairpinStable ? 'danger' : 'success'}
                tooltip="Gibbs free energy of unimolecular hairpin formation at 37°C, 50 mM [Na+]. More negative ΔG indicates a more stable stem-loop that competitively impairs primer-target hybridization."
              />
              <MetricCard
                label="Self-Dimer ΔG"
                value={`${dimer?.delta_g ?? 'N/A'}`}
                unit="kcal/mol"
                subtitle="Intermolecular Homodimer"
                badgeText={dimer?.is_stable ? 'High Dimer' : 'Low Dimer'}
                badgeType={dimer?.is_stable ? 'danger' : 'success'}
                tooltip="Gibbs free energy of intermolecular homodimer (primer-primer duplex) binding at 37°C. Distinct from unimolecular hairpin ΔG: intermolecular binding requires primer-primer encounter."
              />
            </View>
          </View>
        ) : null}

        {/* Error / Unavailable Notice Card */}
        {errorMsg ? (
          <View style={styles.errorCard}>
            <AlertCircleIcon size={20} color={colors.danger} />
            <View style={styles.errorBody}>
              <Text style={styles.errorTitle}>ΔG Unavailable</Text>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          </View>
        ) : null}

        {/* Scientific Thermodynamic Interpretation & Assumptions Card */}
        {hairpinAvailable && (
          <View style={styles.card}>
            <Pressable
              onPress={() => setShowExplanation(!showExplanation)}
              style={styles.accordionHeader}
            >
              <View style={styles.accordionTitleRow}>
                <InfoIcon size={18} color={colors.primary} />
                <Text style={styles.accordionTitle}>Thermodynamic Basis & Assumptions</Text>
              </View>
              {showExplanation ? (
                <ChevronUpIcon size={18} color={colors.textSecondary} />
              ) : (
                <ChevronDownIcon size={18} color={colors.textSecondary} />
              )}
            </Pressable>

            {showExplanation && (
              <View style={styles.explanationContent}>
                <Text style={styles.explParagraph}>
                  <Text style={styles.boldText}>• Calculation Model:</Text> Nearest-Neighbor unified thermodynamic parameter set with sodium salt correction.
                </Text>
                <Text style={styles.explParagraph}>
                  <Text style={styles.boldText}>• Conditions:</Text> Evaluated at <Text style={styles.accentText}>37.0°C</Text> in <Text style={styles.accentText}>50 mM [Na⁺]</Text> monovalent cation concentration.
                </Text>
                <Text style={styles.explParagraph}>
                  <Text style={styles.boldText}>• Interpretation:</Text> More negative ΔG values indicate greater thermodynamic stability of the secondary structure. A hairpin with <Text style={styles.accentText}>ΔG &lt; -1.5 kcal/mol</Text> can competitively impede target annealing during PCR extension.
                </Text>
                <Text style={styles.explParagraph}>
                  <Text style={styles.boldText}>• Hairpin vs Dimer Distinction:</Text> Unimolecular hairpins (intra-strand) have distinct thermodynamic initiation kinetics from intermolecular primer-dimers (inter-strand). Both are calculated and displayed independently above.
                </Text>
                {hairpin?.explanation && (
                  <View style={styles.calloutBox}>
                    <Text style={styles.calloutText}>{hairpin.explanation}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* 2D Structure Visualization Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>2D Structure Visualization</Text>
          <Text style={styles.visSeq}>{sequence}</Text>

          <StemLoopViewer
            sequence={sequence}
            deltaG={typeof hairpinDeltaG === 'number' ? hairpinDeltaG : 0}
            isStable={isHairpinStable}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  metaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  metaBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaSeqLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  metaSeqText: {
    color: colors.primary,
    fontFamily: 'monospace',
    fontSize: 13,
    letterSpacing: 0.8,
  },
  metricsGrid: {
    marginBottom: 16,
  },
  metricRow: {
    flexDirection: 'row',
    gap: 12,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    marginBottom: 16,
    gap: 10,
  },
  errorBody: {
    flex: 1,
  },
  errorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
    marginBottom: 2,
  },
  errorText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  accordionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accordionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  explanationContent: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 8,
  },
  explParagraph: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  boldText: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  accentText: {
    color: colors.primary,
    fontWeight: '600',
  },
  calloutBox: {
    marginTop: 6,
    padding: 10,
    backgroundColor: colors.backgroundInput,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderHighlight,
  },
  calloutText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontStyle: 'italic',
    lineHeight: 15,
  },
  visSeq: {
    color: colors.primary,
    fontFamily: 'monospace',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 10,
  },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { colors } from '../theme/colors';
import { HeaderBar } from '../components/HeaderBar';
import { MetricCard } from '../components/MetricCard';
import { InteractionMap } from '../components/InteractionMap';
import { DimerHeatmap } from '../components/DimerHeatmap';
import { AiInsightCard } from '../components/AiInsightCard';
import { generateAiReasoning } from '../utils/bioUtils';
import { Ionicons } from '@expo/vector-icons';

import { primerService } from '../api/primerService';

export const DimerAnalysisScreen = ({ currentJob, selectedPrimer }) => {
  const [primerSeq, setPrimerSeq] = useState(
    selectedPrimer?.sequence || 'ATGCGTACGTTAGCTAGCTAGCTA'
  );
  const [dimerMode, setDimerMode] = useState('homo'); // 'homo' (Self-Dimer) | 'hetero' (Cross-Dimer)
  const [reverseSeq, setReverseSeq] = useState('TGACAAGCTTCCCGTTCTCAGC');
  const [fwdCandidates, setFwdCandidates] = useState([]);
  const [revCandidates, setRevCandidates] = useState([]);
  const [activeTab, setActiveTab] = useState('2D Interaction'); // '2D Interaction' | 'Heatmap Matrix'
  const [analyzing, setAnalyzing] = useState(false);

  const [metrics, setMetrics] = useState({
    deltaG: 0.0,
    complementarity: 0,
    stabilityScore: 95,
    riskLevel: 'Low Risk',
  });

  const [aiInsight, setAiInsight] = useState(
    generateAiReasoning({
      type: 'dimer',
      sequence: primerSeq,
      results: { deltaG: 0.0, complementarity: 0 },
    })
  );

  const jobId = currentJob?.id || 1;

  // Sync selected primer from Primers table navigation
  React.useEffect(() => {
    if (selectedPrimer?.sequence && selectedPrimer.sequence !== primerSeq) {
      setPrimerSeq(selectedPrimer.sequence);
      handleAnalyzeSequence(selectedPrimer.sequence, reverseSeq, dimerMode);
    }
  }, [selectedPrimer?.sequence]);

  // Fetch primers for current job to populate candidate lists
  React.useEffect(() => {
    let isMounted = true;
    const fetchPrimers = async () => {
      try {
        const primers = await primerService.getPrimers(jobId);
        if (isMounted && Array.isArray(primers) && primers.length > 0) {
          const fwds = primers.filter((p) => p.strand === 'forward' || p.type === 'fwd' || (!p.strand && !p.type));
          const revs = primers.filter((p) => p.strand === 'reverse' || p.type === 'rev');
          setFwdCandidates(fwds);
          setRevCandidates(revs);
          if (revs.length > 0 && revs[0]?.sequence) {
            setReverseSeq(revs[0].sequence);
          }
        }
      } catch {
        // Fallback to default
      }
    };
    fetchPrimers();
    return () => {
      isMounted = false;
    };
  }, [jobId]);

  const handleAnalyzeSequence = async (seq1ToAnalyze, seq2ToAnalyze, mode) => {
    const seq1 = seq1ToAnalyze || primerSeq;
    const currentMode = mode || dimerMode;
    const seq2 = currentMode === 'hetero' ? (seq2ToAnalyze || reverseSeq) : null;
    if (!seq1 || seq1.trim().length === 0) return;

    setAnalyzing(true);
    try {
      const data = await primerService.calculateStructureThermodynamics(
        seq1.trim().toUpperCase(),
        37.0,
        50.0,
        seq2 ? seq2.trim().toUpperCase() : null
      );
      const dimer = data?.dimer;
      const dG = dimer?.delta_g ?? 0.0;
      const comp = dimer?.overlap_bp ?? 0;
      const isHigh = dimer?.is_stable;
      const risk = isHigh ? 'High Risk' : dG < -2.5 ? 'Moderate' : 'Low Risk';
      const score = Math.max(10, Math.min(99, Math.round(100 - Math.abs(dG) * 3.5)));

      const newMetrics = {
        deltaG: dG,
        complementarity: comp,
        stabilityScore: score,
        riskLevel: risk,
      };
      setMetrics(newMetrics);
      setAiInsight(
        generateAiReasoning({
          type: currentMode === 'hetero' ? 'cross_dimer' : 'dimer',
          sequence: seq1,
          parameters: { reverseSeq: seq2 },
          results: { deltaG: dG, complementarity: comp },
        })
      );
    } catch {
      // Fallback
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyze = () => {
    handleAnalyzeSequence(primerSeq, reverseSeq, dimerMode);
  };

  return (
    <View style={styles.screen}>
      <HeaderBar title="Dimer Analysis" jobId={jobId} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Mode Selector matching UI design */}
        <View style={styles.modeBar}>
          <Pressable
            onPress={() => {
              setDimerMode('homo');
              handleAnalyzeSequence(primerSeq, reverseSeq, 'homo');
            }}
            style={[styles.modeTab, dimerMode === 'homo' && styles.modeTabActive]}
          >
            <Ionicons
              name="git-commit-outline"
              size={14}
              color={dimerMode === 'homo' ? colors.primary : colors.textSecondary}
            />
            <Text style={[styles.modeTabText, dimerMode === 'homo' && styles.modeTabTextActive]}>
              Self-Dimer
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setDimerMode('hetero');
              handleAnalyzeSequence(primerSeq, reverseSeq, 'hetero');
            }}
            style={[styles.modeTab, dimerMode === 'hetero' && styles.modeTabActive]}
          >
            <Ionicons
              name="git-compare-outline"
              size={14}
              color={dimerMode === 'hetero' ? colors.primary : colors.textSecondary}
            />
            <Text style={[styles.modeTabText, dimerMode === 'hetero' && styles.modeTabTextActive]}>
              Cross-Dimer (Fwd + Rev)
            </Text>
          </Pressable>
        </View>

        {/* Candidate Selector Bar */}
        {fwdCandidates.length > 0 && (
          <View style={styles.candidateSelectorCard}>
            <Text style={styles.candidateSelectorTitle}>
              Select Forward Primer Candidate:
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {fwdCandidates.slice(0, 8).map((p, idx) => {
                const isSelected = p.sequence === primerSeq;
                return (
                  <Pressable
                    key={`fwd-cand-${p.id || idx}`}
                    onPress={() => {
                      setPrimerSeq(p.sequence);
                      handleAnalyzeSequence(p.sequence, reverseSeq, dimerMode);
                    }}
                    style={[styles.candidateChip, isSelected && styles.candidateChipActive]}
                  >
                    <Text style={[styles.candidateChipText, isSelected && styles.candidateChipTextActive]}>
                      Fwd #{p.id || idx + 1} ({p.tm}°C)
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {dimerMode === 'hetero' && revCandidates.length > 0 && (
              <>
                <Text style={[styles.candidateSelectorTitle, { marginTop: 8 }]}>
                  Select Reverse Primer Candidate:
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {revCandidates.slice(0, 8).map((p, idx) => {
                    const isSelected = p.sequence === reverseSeq;
                    return (
                      <Pressable
                        key={`rev-cand-${p.id || idx}`}
                        onPress={() => {
                          setReverseSeq(p.sequence);
                          handleAnalyzeSequence(primerSeq, p.sequence, 'hetero');
                        }}
                        style={[styles.candidateChip, styles.candidateChipRev, isSelected && styles.candidateChipRevActive]}
                      >
                        <Text style={[styles.candidateChipText, isSelected && styles.candidateChipTextActive]}>
                          Rev #{p.id || idx + 1} ({p.tm}°C)
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            )}
          </View>
        )}

        {/* Primer Selector Card matching Screenshot 11 */}
        <View style={styles.primerSelectorCard}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.primerLabel}>
              {dimerMode === 'hetero' ? 'Forward Primer (5′ → 3′)' : 'Oligonucleotide (5′ → 3′)'}
            </Text>
            <Text style={styles.primerText} numberOfLines={2}>
              {primerSeq}
            </Text>
            {dimerMode === 'hetero' && (
              <>
                <Text style={[styles.primerLabel, { marginTop: 6 }]}>
                  Reverse Primer (5′ → 3′)
                </Text>
                <Text style={styles.primerText} numberOfLines={2}>
                  {reverseSeq}
                </Text>
              </>
            )}
          </View>
          <Pressable onPress={handleAnalyze} disabled={analyzing} style={styles.analyzeBtn}>
            {analyzing ? (
              <ActivityIndicator color="#080D17" size="small" />
            ) : (
              <Text style={styles.analyzeBtnText}>Analyze</Text>
            )}
          </Pressable>
        </View>

        {/* 4 Metric Cards matching Screenshot 11 */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricRow}>
            <MetricCard
              label="ΔG Value"
              value={`${metrics.deltaG}`}
              unit="kcal/mol"
              badgeType="danger"
              style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}
            />
            <MetricCard
              label="Complementarity"
              value={`${metrics.complementarity}`}
              unit="bp"
              badgeType="warning"
              style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}
            />
          </View>

          <View style={styles.metricRow}>
            <MetricCard
              label="Stability Score"
              value={`${metrics.stabilityScore}/100`}
              badgeType="info"
              style={{ borderColor: 'rgba(59, 130, 246, 0.4)' }}
            />
            <MetricCard
              label="Risk Level"
              value={metrics.riskLevel}
              badgeText="Alert"
              badgeType="danger"
              style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}
            />
          </View>
        </View>

        {/* Visualizer Card with Tabs matching Screenshot 11 */}
        <View style={styles.card}>
          {/* Tabs */}
          <View style={styles.tabBar}>
            <Pressable
              onPress={() => setActiveTab('2D Interaction')}
              style={[styles.tab, activeTab === '2D Interaction' && styles.tabActive]}
            >
              <Text style={[styles.tabText, activeTab === '2D Interaction' && styles.tabTextActive]}>
                2D Interaction
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('Heatmap Matrix')}
              style={[styles.tab, activeTab === 'Heatmap Matrix' && styles.tabActive]}
            >
              <Text style={[styles.tabText, activeTab === 'Heatmap Matrix' && styles.tabTextActive]}>
                Heatmap Matrix
              </Text>
            </Pressable>
          </View>

          {/* Tab Content */}
          {activeTab === '2D Interaction' ? (
            <InteractionMap
              sequence={primerSeq}
              sequence2={dimerMode === 'hetero' ? reverseSeq : null}
            />
          ) : (
            <DimerHeatmap
              sequence1={primerSeq}
              sequence2={dimerMode === 'hetero' ? reverseSeq : null}
            />
          )}
        </View>

        {/* AI Dimer Analysis Card matching Screenshots 11 & 12 */}
        <AiInsightCard title="AI Dimer Analysis" content={aiInsight} />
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
  modeBar: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundCard,
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  modeTabActive: {
    backgroundColor: colors.backgroundCardElevated,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  modeTabText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  modeTabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  candidateSelectorCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    gap: 8,
  },
  candidateSelectorTitle: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  candidateChip: {
    backgroundColor: colors.backgroundInput,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  candidateChipActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  candidateChipRev: {
    borderColor: colors.secondaryMuted,
  },
  candidateChipRevActive: {
    backgroundColor: colors.secondaryMuted,
    borderColor: colors.secondary,
  },
  candidateChipText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  candidateChipTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  primerLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  primerSelectorCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  primerText: {
    flex: 1,
    color: colors.primary,
    fontFamily: 'monospace',
    fontSize: 13,
    letterSpacing: 0.8,
  },
  analyzeBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyzeBtnText: {
    color: '#080D17',
    fontSize: 13,
    fontWeight: '700',
  },
  metricsGrid: {
    gap: 12,
    marginBottom: 16,
  },
  metricRow: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 16,
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  heatmapPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
    backgroundColor: colors.backgroundCardElevated,
    borderRadius: 12,
  },
  heatmapTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
  },
  heatmapSub: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
});

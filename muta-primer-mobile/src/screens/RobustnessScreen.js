import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { colors } from '../theme/colors';
import { HeaderBar } from '../components/HeaderBar';
import { MetricCard } from '../components/MetricCard';
import { DonutChart } from '../components/DonutChart';
import { ScoreHistogram } from '../components/ScoreHistogram';
import { primerService } from '../api/primerService';
import { Ionicons } from '@expo/vector-icons';

export const RobustnessScreen = ({ currentJob }) => {
  const [loading, setLoading] = useState(false);
  const [robustness, setRobustness] = useState(null);
  const [threshold, setThreshold] = useState(90);
  const [showCriteriaModal, setShowCriteriaModal] = useState(false);

  const jobId = currentJob?.id || 1;
  const sequence = currentJob?.sequence || 'ATGCGTACGTTAGCTAGCTAGCTAGCGAGCTAGCTAGC';

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await primerService.getRobustness(jobId, threshold, sequence);
      setRobustness(data);
    } catch (err) {
      console.warn('Robustness load error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch immediately when currentJob, sequence, or threshold changes
  useEffect(() => {
    loadData();
  }, [jobId, threshold, currentJob?.sequence, currentJob?.primerCount]);

  const totalPrimers = Number(robustness?.total ?? 0);
  // Guarantee robust primers cannot exceed total primers
  const robustPrimers = Math.min(totalPrimers, Number(robustness?.robust_count ?? 0));
  const robustPercent = totalPrimers > 0 ? ((robustPrimers / totalPrimers) * 100).toFixed(1) : '0.0';

  return (
    <View style={styles.screen}>
      <HeaderBar
        title="Robustness"
        jobId={jobId}
        onRefresh={loadData}
        rightAction={
          <Pressable
            onPress={() => setShowCriteriaModal(!showCriteriaModal)}
            style={styles.criteriaBadge}
          >
            <Ionicons name="information-circle-outline" size={14} color={colors.primary} />
            <Text style={styles.criteriaBadgeText}>Threshold: ≥{threshold}%</Text>
          </Pressable>
        }
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Threshold & Criteria Context Banner */}
        {showCriteriaModal ? (
          <View style={styles.criteriaCard}>
            <View style={styles.criteriaHeader}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
              <Text style={styles.criteriaTitle}>Robustness Evaluation Criteria</Text>
              <Pressable onPress={() => setShowCriteriaModal(false)}>
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.criteriaDesc}>
              <Text style={styles.boldText}>Application-Defined Metric:</Text> A primer candidate is classified as{' '}
              <Text style={styles.accentText}>Robust</Text> if its composite quality score is{' '}
              <Text style={styles.boldText}>≥ {threshold}%</Text>.
            </Text>
            <Text style={styles.criteriaNote}>
              * Note: This score is calculated via thermodynamic rules (optimal GC 40-60%, Tm 55-65°C, self-complementarity ≤8.0, and homopolymer penalties). This represents an application-defined screening criterion rather than a peer-validated single biological constant.
            </Text>

            {/* Threshold Selector Chips */}
            <View style={styles.thresholdRow}>
              <Text style={styles.thresholdLabel}>Screening Strictness:</Text>
              {[80, 85, 90, 95].map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setThreshold(t)}
                  style={[styles.tChip, threshold === t && styles.tChipActive]}
                >
                  <Text style={[styles.tChipText, threshold === t && styles.tChipTextActive]}>
                    ≥{t}%
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* Empty State when no candidates generated */}
        {totalPrimers === 0 && !loading ? (
          <View style={styles.emptyCard}>
            <Ionicons name="flask-outline" size={42} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Primer Candidates Found</Text>
            <Text style={styles.emptySub}>
              {robustness?.message ||
                'No unique primer candidates matched your current sequence and design filters. Try adjusting the GC range or melting temperature constraints in the Design tab.'}
            </Text>
          </View>
        ) : null}

        {/* 4 Metric Cards in 2x2 Grid */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricRow}>
            <MetricCard
              label="Total Primers"
              value={totalPrimers}
              subtitle="All unique candidates"
              tooltip="Total count of distinct candidate oligonucleotides generated from this amplicon sequence satisfying basic length and Tm bounds."
              badgeText="All Unique"
              badgeType="default"
            />
            <MetricCard
              label="Robust Primers"
              value={robustPrimers}
              subtitle={`${robustPercent}% of candidates`}
              tooltip={`Unique candidates meeting the application-defined robustness threshold (Score ≥ ${threshold}%). Evaluates GC stability, melting window, and dimer suppression.`}
              badgeText={`≥${threshold}%`}
              badgeType="success"
            />
          </View>

          <View style={styles.metricRow}>
            <MetricCard
              label="Avg Score"
              value={`${robustness?.avg_score ?? 0.0}%`}
              subtitle="Mean quality rating"
              tooltip="Average composite score across all unique generated primers in this analysis run."
              badgeType="info"
            />
            <MetricCard
              label="High Risk"
              value={robustness?.high_risk_count ?? 0}
              subtitle="Score < 70%"
              tooltip="Primers with elevated hairpin/dimer propensity or out-of-spec GC/Tm requiring manual review."
              badgeText="Alert"
              badgeType="danger"
            />
          </View>
        </View>

        {/* Robustness Distribution Donut Chart Card */}
        <View style={styles.chartCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Robustness Distribution</Text>
            <Text style={styles.cardHeaderSub}>By Score Category</Text>
          </View>
          <DonutChart
            highCount={robustness?.distribution?.high?.count ?? robustPrimers}
            mediumCount={robustness?.distribution?.medium?.count ?? 0}
            lowCount={robustness?.distribution?.low?.count ?? 0}
            avgScore={robustness?.avg_score ?? 0.0}
          />
        </View>

        {/* Score Distribution Histogram Bar Chart Card */}
        <View style={styles.chartCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Robustness Score Distribution</Text>
            <Text style={styles.cardHeaderSub}>Real Candidate Scores (0-100%)</Text>
          </View>
          <ScoreHistogram
            histogram={robustness?.histogram ?? []}
            threshold={threshold}
            totalCandidates={totalPrimers}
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
  metricsGrid: {
    gap: 12,
    marginBottom: 16,
  },
  metricRow: {
    flexDirection: 'row',
    gap: 12,
  },
  criteriaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.3)',
  },
  criteriaBadgeText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
  },
  criteriaCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderHighlight,
    marginBottom: 16,
  },
  criteriaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  criteriaTitle: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  criteriaDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
    marginBottom: 6,
  },
  criteriaNote: {
    fontSize: 11,
    color: colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 15,
    marginBottom: 10,
  },
  boldText: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  accentText: {
    fontWeight: '700',
    color: colors.primary,
  },
  thresholdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  thresholdLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  tChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.backgroundInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tChipActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  tChipText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  tChipTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 12,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
    maxWidth: 320,
  },
  chartCard: {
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
  cardHeaderSub: {
    fontSize: 11,
    color: colors.textMuted,
  },
});

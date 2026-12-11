import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { HeaderBar } from '../components/HeaderBar';
import { MetricCard } from '../components/MetricCard';
import { primerService } from '../api/primerService';
import { Ionicons } from '@expo/vector-icons';

export const PrimersTableScreen = ({ currentJob, onSelectPrimer }) => {
  const [loading, setLoading] = useState(false);
  const [primers, setPrimers] = useState([]);
  const [top5, setTop5] = useState([]);
  const [summary, setSummary] = useState(null);
  const [search, setSearch] = useState('');

  const jobId = currentJob?.id || 1;
  const sequence = currentJob?.sequence || 'ATGCGTACGTTAGCTAGCTAGCTAGCGAGCTAGCTAGC';

  const loadData = async () => {
    setLoading(true);
    try {
      const [allPrimers, top5List, summaryData] = await Promise.all([
        primerService.getPrimers(jobId, 100, sequence),
        primerService.getTop5Primers(jobId, sequence),
        primerService.getPrimerSummary(jobId, sequence),
      ]);

      setPrimers(allPrimers || []);
      setTop5(top5List || []);
      setSummary(summaryData);
    } catch (err) {
      console.warn('Primers load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [jobId, currentJob?.sequence, currentJob?.primerCount]);

  const filteredPrimers = primers.filter((p) =>
    p.sequence.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.screen}>
      <HeaderBar title="Primers Table" jobId={jobId} onRefresh={loadData} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Quick Analysis Cards */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Analysis</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.summaryRow}>
            <MetricCard
              label="Hairpins"
              value={summary?.hairpins ?? 0}
              badgeText={summary?.hairpins > 0 ? `${summary.hairpins} Detected` : 'None'}
              badgeType={summary?.hairpins > 0 ? 'warning' : 'success'}
            />
            <MetricCard
              label="Self Dimers"
              value={summary?.self_dimers ?? 0}
              badgeText={summary?.self_dimers > 0 ? `${summary.self_dimers} Detected` : 'None'}
              badgeType={summary?.self_dimers > 0 ? 'warning' : 'success'}
            />
            <MetricCard
              label="Cross Dimers"
              value={summary?.cross_dimers ?? 0}
              badgeText={summary?.cross_dimers > 0 ? `${summary.cross_dimers} Detected` : 'None'}
              badgeType={summary?.cross_dimers > 0 ? 'warning' : 'success'}
            />
            <MetricCard
              label="ΔG Value"
              value={`${summary?.avg_delta_g ?? 0}`}
              unit="kcal"
              badgeText={Number(summary?.avg_delta_g || 0) < -4 ? 'Stable' : 'Optimal'}
              badgeType="info"
            />
          </ScrollView>
        </View>

        {/* Top 5 Robust Primers matching Screenshot 5 */}
        <View style={styles.section}>
          <View style={styles.cardHeader}>
            <Ionicons name="trophy-outline" size={16} color={colors.primary} />
            <Text style={styles.cardTitle}>Top 5 Robust Primers</Text>
          </View>

          <View style={styles.top5Card}>
            {top5.map((p, idx) => (
              <Pressable
                key={p.id || idx}
                onPress={() => onSelectPrimer && onSelectPrimer(p)}
                style={styles.top5Row}
              >
                <View style={styles.rankBadge}>
                  <Text style={styles.rankText}>{idx + 1}</Text>
                </View>
                <View style={[styles.strandBadge, p.strand === 'reverse' ? styles.strandRev : styles.strandFwd, { marginRight: 6 }]}>
                  <Text style={[styles.strandText, p.strand === 'reverse' ? styles.strandRevText : styles.strandFwdText]}>
                    {p.strand === 'reverse' ? 'Rev' : 'Fwd'}
                  </Text>
                </View>
                <Text style={styles.top5Seq} numberOfLines={1}>
                  {p.sequence}
                </Text>
                <View style={styles.scoreBadge}>
                  <Text style={styles.scoreText}>{p.robustness_score || 100}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Primer Table */}
        <View style={styles.section}>
          <View style={styles.searchRow}>
            <Ionicons name="search-outline" size={16} color={colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search sequence..."
              placeholderTextColor={colors.textPlaceholder}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 32 }]}>#</Text>
            <Text style={[styles.th, { width: 60 }]}>Type</Text>
            <Text style={[styles.th, { flex: 2.2, textAlign: 'left', paddingLeft: 14 }]}>Sequence</Text>
            <Text style={[styles.th, { width: 34 }]}>Len</Text>
            <Text style={[styles.th, { width: 44 }]}>GC%</Text>
            <Text style={[styles.th, { width: 44 }]}>Tm</Text>
            <Text style={[styles.th, { width: 32 }]}>SC</Text>
            <Text style={[styles.th, { width: 32 }]}>3'C</Text>
            <Text style={[styles.th, { width: 44 }]}>Score</Text>
          </View>

          {loading ? (
            <ActivityIndicator style={{ margin: 20 }} color={colors.primary} />
          ) : (
            filteredPrimers.map((p, idx) => (
              <Pressable
                key={p.id || idx}
                onPress={() => onSelectPrimer && onSelectPrimer(p)}
                style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
              >
                <Text style={[styles.td, { width: 32, color: colors.textMuted }]}>{idx + 1}</Text>
                <View style={{ width: 60, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={[styles.strandBadge, p.strand === 'reverse' ? styles.strandRev : styles.strandFwd]}>
                    <Text style={[styles.strandText, p.strand === 'reverse' ? styles.strandRevText : styles.strandFwdText]}>
                      {p.strand === 'reverse' ? 'Rev' : 'Fwd'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.td, styles.tdSeq, { flex: 2.2, paddingLeft: 14 }]} numberOfLines={1}>
                  {p.sequence}
                </Text>
                <Text style={[styles.td, { width: 34 }]}>{p.length}</Text>
                <Text style={[styles.td, { width: 44 }]}>{p.gc_percent}%</Text>
                <Text style={[styles.td, { width: 44 }]}>{p.tm}°C</Text>
                <Text style={[styles.td, { width: 32 }]}>{p.self_comp}</Text>
                <Text style={[styles.td, { width: 32 }]}>{p.three_comp}</Text>
                <View style={[styles.scoreBadgeSmall, { width: 44 }]}>
                  <Text style={styles.scoreTextSmall}>{p.robustness_score || 100}</Text>
                </View>
              </Pressable>
            ))
          )}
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
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  top5Card: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 8,
  },
  top5Row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundInput,
    padding: 10,
    borderRadius: 8,
    gap: 10,
  },
  rankBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 229, 176, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  top5Seq: {
    flex: 1,
    color: colors.textPrimary,
    fontFamily: 'monospace',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  scoreBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  scoreText: {
    color: colors.success,
    fontWeight: '700',
    fontSize: 12,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundCard,
    borderRadius: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    height: 38,
    color: colors.textPrimary,
    fontSize: 13,
    marginLeft: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 6,
    backgroundColor: colors.backgroundCardElevated,
    borderRadius: 6,
    marginBottom: 4,
  },
  th: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableRowAlt: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  td: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  tdSeq: {
    fontFamily: 'monospace',
    color: colors.textPrimary,
    textAlign: 'left',
  },
  scoreBadgeSmall: {
    alignItems: 'center',
  },
  scoreTextSmall: {
    color: colors.success,
    fontWeight: '700',
    fontSize: 11,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  strandBadge: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'center',
  },
  strandFwd: {
    backgroundColor: 'rgba(0, 229, 176, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.35)',
  },
  strandRev: {
    backgroundColor: 'rgba(167, 139, 250, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.35)',
  },
  strandText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  strandFwdText: {
    color: colors.primary,
  },
  strandRevText: {
    color: '#A78BFA',
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { colors } from '../theme/colors';
import { Ionicons } from '@expo/vector-icons';

export const OverviewScreen = ({
  currentUser,
  currentJob,
  onNavigateToDesign,
  onNavigateToPrimers,
}) => {
  const userName = currentUser?.name || 'Researcher';
  const jobName = currentJob?.name || 'Active Project';
  const seqLen = currentJob?.sequence?.length || 123;
  const primerCount = currentJob?.primerCount || 33;

  const steps = [
    {
      num: '01',
      title: 'Target Sequence Ingestion',
      desc: 'Enter genomic/cDNA targets or load verified NCBI reference presets (GAPDH, 16S rRNA). Supports FASTA and raw notation.',
      icon: 'document-text-outline',
      badge: 'Step 1',
    },
    {
      num: '02',
      title: 'Oligo Screening & Pairing',
      desc: 'Generate Forward (sense) and Reverse (anti-sense 5′→3′) primer candidates. Automatically pair into valid PCR amplicons.',
      icon: 'git-merge-outline',
      badge: 'Step 2',
    },
    {
      num: '03',
      title: 'Empirical PCR Robustness',
      desc: 'Evaluate candidates with a continuous penalty model scoring GC balance, melting Tm, 3′ clamp stability, and homopolymer risks.',
      icon: 'analytics-outline',
      badge: 'Step 3',
    },
    {
      num: '04',
      title: 'Mutagenic Tolerance Simulation',
      desc: 'Model the impact of single-nucleotide polymorphisms (SNPs), insertions, and deletions on primer hybridization affinity.',
      icon: 'bug-outline',
      badge: 'Step 4',
    },
    {
      num: '05',
      title: 'Thermodynamics & Dimerization',
      desc: 'Nearest-neighbor free energy (ΔG) analysis for hairpin loops, homodimers, and forward-reverse heterodimer cross-dimerization.',
      icon: 'link-outline',
      badge: 'Step 5',
    },
  ];

  return (
    <View style={styles.screen}>
      {/* Top Header Bar */}
      <View style={styles.header}>
        <View>
          <View style={styles.titleRow}>
            <Text style={styles.headerTitle}>MUTA-PRIMER</Text>
            <View style={styles.versionBadge}>
              <Text style={styles.versionText}>v2.4</Text>
            </View>
          </View>
          <Text style={styles.headerSubtitle}>
            AI-Assisted Mutagenic & PCR Primer Design Engine
          </Text>
        </View>

        <View style={styles.userBadge}>
          <Ionicons name="person-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.userText} numberOfLines={1}>
            {userName}
          </Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Hero Welcome Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.heroTag}>
              <Ionicons name="flash-outline" size={14} color={colors.primary} />
              <Text style={styles.heroTagText}>PCR & Mutagenesis Suite</Text>
            </View>
            <Text style={styles.heroStatus}>Ready</Text>
          </View>

          <Text style={styles.heroTitle}>
            High-Fidelity Primer Design & Scientific In-Silico Validation
          </Text>
          <Text style={styles.heroDesc}>
            Streamline your PCR assay design with integrated exon junction verification,
            continuous empirical robustness scoring, and thermodynamic ΔG duplex stability checks.
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              style={styles.primaryActionBtn}
              onPress={onNavigateToDesign}
            >
              <Ionicons name="create-outline" size={18} color="#080D17" />
              <Text style={styles.primaryActionBtnText}>Start Primer Design</Text>
              <Ionicons name="arrow-forward" size={16} color="#080D17" />
            </Pressable>

            {onNavigateToPrimers && (
              <Pressable
                style={styles.secondaryActionBtn}
                onPress={onNavigateToPrimers}
              >
                <Ionicons name="list-outline" size={16} color={colors.textPrimary} />
                <Text style={styles.secondaryActionBtnText}>View Candidates</Text>
              </Pressable>
            )}
          </View>
        </View>


        {/* 5-Step Pipeline Guide */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>ANALYSIS WORKFLOW PIPELINE</Text>
          <Text style={styles.sectionSub}>Recommended 5-stage experimental progression</Text>
        </View>

        <View style={styles.stepsList}>
          {steps.map((st) => (
            <View key={st.num} style={styles.stepCard}>
              <View style={styles.stepNumCol}>
                <View style={styles.stepIconWrap}>
                  <Ionicons name={st.icon} size={18} color={colors.primary} />
                </View>
                <Text style={styles.stepNum}>{st.num}</Text>
              </View>

              <View style={styles.stepContent}>
                <View style={styles.stepHeaderRow}>
                  <Text style={styles.stepTitle}>{st.title}</Text>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepBadgeText}>{st.badge}</Text>
                  </View>
                </View>
                <Text style={styles.stepDesc}>{st.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Quick Launch Callout */}
        <Pressable
          style={styles.quickLaunchCard}
          onPress={onNavigateToDesign}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.quickLaunchTitle}>Ready to analyze your sequence?</Text>
            <Text style={styles.quickLaunchSub}>
              Enter target coordinates or run the pre-validated GAPDH benchmark.
            </Text>
          </View>
          <View style={styles.quickLaunchBtn}>
            <Text style={styles.quickLaunchBtnText}>Launch Design</Text>
            <Ionicons name="arrow-forward" size={14} color="#080D17" />
          </View>
        </Pressable>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.backgroundCard,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  versionBadge: {
    backgroundColor: colors.primaryMuted,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.3)',
  },
  versionText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.backgroundCardElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 160,
  },
  userText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  heroCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.25)',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    gap: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  heroTagText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  heroStatus: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  heroDesc: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  primaryActionBtnText: {
    color: '#080D17',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.backgroundCardElevated,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryActionBtnText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  statusCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  liveText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.backgroundCardElevated,
    borderRadius: 10,
    padding: 12,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
    textAlign: 'center',
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  sectionHeader: {
    marginTop: 4,
    gap: 2,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sectionSub: {
    color: colors.textMuted,
    fontSize: 12,
  },
  stepsList: {
    gap: 10,
  },
  stepCard: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 14,
    alignItems: 'flex-start',
  },
  stepNumCol: {
    alignItems: 'center',
    gap: 6,
    width: 36,
  },
  stepIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  stepContent: {
    flex: 1,
    gap: 4,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  stepBadge: {
    backgroundColor: colors.backgroundCardElevated,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepBadgeText: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  stepDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  quickLaunchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.backgroundCardElevated,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
    marginTop: 4,
  },
  quickLaunchTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  quickLaunchSub: {
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
  },
  quickLaunchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  quickLaunchBtnText: {
    color: '#080D17',
    fontSize: 12,
    fontWeight: '700',
  },
});

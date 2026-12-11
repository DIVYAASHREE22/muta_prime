import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '../theme/colors';
import { HeaderBar } from '../components/HeaderBar';
import { MetricCard } from '../components/MetricCard';
import { RangeSlider } from '../components/RangeSlider';
import { AiInsightCard } from '../components/AiInsightCard';
import { mutationService } from '../api/mutationService';
import { simulateMutationImpact, generateAiReasoning } from '../utils/bioUtils';
import { Ionicons } from '@expo/vector-icons';

export const MutationSimulatorScreen = ({ currentJob, currentUser }) => {
  const [mutationType, setMutationType] = useState('Deletion');
  const [frequency, setFrequency] = useState(25);
  const [numSimulations, setNumSimulations] = useState('1000');
  const [running, setRunning] = useState(false);
  const [hasRun, setHasRun] = useState(true);

  // Results matching Screenshots 8, 9, 10
  const [results, setResults] = useState({
    bindingConserved: 51.3,
    bindingReduced: 30.3,
    bindingLost: 18.4,
    populationCoverage: 89.7,
    details: [
      { position: 1, original_base: 'A', mutated_base: '-', mutation_type: 'Deletion', effect: 'Binding Lost', impact: 'High', score: 35 },
      { position: 3, original_base: 'G', mutated_base: '-', mutation_type: 'Deletion', effect: 'Binding Lost', impact: 'High', score: 40 },
      { position: 5, original_base: 'G', mutated_base: '-', mutation_type: 'Deletion', effect: 'Binding Lost', impact: 'High', score: 40 },
      { position: 7, original_base: 'A', mutated_base: '-', mutation_type: 'Deletion', effect: 'Binding Lost', impact: 'High', score: 35 },
    ],
  });

  const [aiInsight, setAiInsight] = useState(
    generateAiReasoning({
      type: 'mutation',
      parameters: { mutationType: 'Deletion', frequency: 25 },
      results: { bindingConserved: 51.3 },
    })
  );

  const mutationTypes = ['Deletion', 'Insertion', 'Substitution', 'Frameshift'];
  const jobId = currentJob?.id || 1;
  const userId = currentUser?.id || 1;

  const handleRunSimulation = async () => {
    setRunning(true);
    setTimeout(async () => {
      const sim = simulateMutationImpact(mutationType, frequency);
      setResults(sim);
      setHasRun(true);

      const aiText = generateAiReasoning({
        type: 'mutation',
        parameters: { mutationType, frequency },
        results: sim,
      });
      setAiInsight(aiText);

      // Save to backend
      try {
        await mutationService.saveMutation({
          jobId,
          userId,
          mutationType,
          frequency,
          numSimulations: parseInt(numSimulations, 10) || 1000,
          bindingConserved: sim.bindingConserved,
          bindingReduced: sim.bindingReduced,
          bindingLost: sim.bindingLost,
          populationCoverage: sim.populationCoverage,
          aiInsight: aiText,
          details: sim.details,
        });
      } catch (e) {
        // Log silently; client simulation remains visible
      }

      setRunning(false);
    }, 700);
  };

  return (
    <View style={styles.screen}>
      <HeaderBar title="Mutation Simulator" jobId={jobId} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Simulation Controls Card matching Screenshot 7 */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Simulation Controls</Text>

          {/* Mutation Type Selector */}
          <Text style={styles.fieldLabel}>Mutation Type</Text>
          <View style={styles.typeRow}>
            {mutationTypes.map((t) => (
              <Pressable
                key={t}
                onPress={() => setMutationType(t)}
                style={[styles.typeBtn, mutationType === t && styles.typeBtnActive]}
              >
                <Text style={[styles.typeBtnText, mutationType === t && styles.typeBtnTextActive]}>
                  {t}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Frequency Slider */}
          <RangeSlider
            label="Mutation Frequency"
            isRange={false}
            singleValue={frequency}
            minLimit={1}
            maxLimit={100}
            unit="%"
            onSingleChange={setFrequency}
          />

          {/* Number of Simulations */}
          <Text style={styles.fieldLabel}>Number of Simulations</Text>
          <View style={styles.simInputRow}>
            <Ionicons name="repeat-outline" size={18} color={colors.secondary} />
            <TextInput
              style={styles.simInput}
              value={numSimulations}
              onChangeText={setNumSimulations}
              keyboardType="numeric"
            />
          </View>

          {/* Run Action Button (Purple matching Screenshot 7 & 8) */}
          <Pressable
            onPress={handleRunSimulation}
            disabled={running}
            style={[styles.runSimulationBtn, running && styles.runSimulationBtnDisabled]}
          >
            {running ? (
              <View style={styles.btnLoadingRow}>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text style={styles.runSimulationBtnText}>Running...</Text>
              </View>
            ) : (
              <View style={styles.btnLoadingRow}>
                <Ionicons name="play" size={16} color="#FFFFFF" />
                <Text style={styles.runSimulationBtnText}>Run Simulation</Text>
              </View>
            )}
          </Pressable>
        </View>

        {hasRun ? (
          <>
            {/* 3 Impact Metric Cards matching Screenshot 8 */}
            <View style={styles.metricsRow}>
              <MetricCard
                label="Binding Conserved"
                value={`${results.bindingConserved}%`}
                badgeType="success"
                style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}
              />
              <MetricCard
                label="Reduced"
                value={`${results.bindingReduced}%`}
                badgeType="warning"
                style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}
              />
              <MetricCard
                label="Binding Lost"
                value={`${results.bindingLost}%`}
                badgeType="danger"
                style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}
              />
            </View>

            {/* Robustness vs Mutation Frequency Line Chart */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Robustness vs Mutation Frequency</Text>
              <View style={styles.chartWrapper}>
                <Svg width={310} height={110}>
                  <Defs>
                    <LinearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={colors.primary} stopOpacity="0.4" />
                      <Stop offset="1" stopColor={colors.primary} stopOpacity="0.0" />
                    </LinearGradient>
                  </Defs>
                  {/* Fill under the curve */}
                  <Path
                    d="M 10 20 Q 80 25 140 45 T 220 60 T 300 80 L 300 100 L 10 100 Z"
                    fill="url(#chartGrad)"
                  />
                  {/* The curve line */}
                  <Path
                    d="M 10 20 Q 80 25 140 45 T 220 60 T 300 80"
                    fill="none"
                    stroke={colors.primary}
                    strokeWidth="3"
                  />
                </Svg>
              </View>
            </View>

            {/* Population Coverage matching Screenshot 8 */}
            <View style={styles.popCard}>
              <View>
                <Text style={styles.popTitle}>Population Coverage</Text>
                <Text style={styles.popSub}>Viral strain catch rate</Text>
              </View>
              <Text style={styles.popValue}>{results.populationCoverage}%</Text>
            </View>

            {/* AI Analysis Card matching Screenshots 8 & 9 */}
            <AiInsightCard title="AI Analysis" content={aiInsight} />

            {/* Mutation Details Table matching Screenshot 10 */}
            <View style={styles.card}>
              <View style={styles.tableTopHeader}>
                <Text style={styles.cardTitle}>Mutation Details</Text>
                <View style={styles.savedBadge}>
                  <Text style={styles.savedBadgeText}>Saved</Text>
                </View>
              </View>

              <View style={styles.detailHeader}>
                <Text style={[styles.detailTh, { width: 35 }]}>Pos</Text>
                <Text style={[styles.detailTh, { width: 35 }]}>Orig</Text>
                <Text style={[styles.detailTh, { width: 35 }]}>Mut</Text>
                <Text style={[styles.detailTh, { flex: 1 }]}>Type</Text>
                <Text style={[styles.detailTh, { flex: 1.2 }]}>Effect</Text>
              </View>

              {results.details.map((d, idx) => (
                <View key={`detail-${idx}`} style={styles.detailRow}>
                  <Text style={[styles.detailTd, { width: 35 }]}>{d.position}</Text>
                  <Text style={[styles.detailTd, { width: 35, color: colors.bases[d.original_base] || colors.textPrimary }]}>
                    {d.original_base}
                  </Text>
                  <Text style={[styles.detailTd, { width: 35, color: colors.danger }]}>{d.mutated_base}</Text>
                  <Text style={[styles.detailTd, { flex: 1 }]} numberOfLines={1}>
                    {d.mutation_type}
                  </Text>
                  <Text style={[styles.detailTd, { flex: 1.2, color: colors.danger }]} numberOfLines={1}>
                    {d.effect}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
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
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  typeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.backgroundInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeBtnActive: {
    backgroundColor: colors.secondaryMuted,
    borderColor: colors.secondary,
  },
  typeBtnText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  typeBtnTextActive: {
    color: colors.secondary,
  },
  simInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundInput,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  simInput: {
    flex: 1,
    height: 44,
    color: colors.textPrimary,
    fontSize: 14,
    marginLeft: 8,
  },
  runSimulationBtn: {
    backgroundColor: colors.secondary,
    borderRadius: 10,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runSimulationBtnDisabled: {
    opacity: 0.7,
  },
  btnLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  runSimulationBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  chartWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backgroundInput,
    borderRadius: 10,
    paddingVertical: 10,
  },
  popCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  popTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  popSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  popValue: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary,
  },
  tableTopHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  savedBadge: {
    backgroundColor: 'rgba(0, 229, 176, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  savedBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  detailHeader: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundCardElevated,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginBottom: 4,
  },
  detailTh: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  detailRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailTd: {
    fontSize: 12,
    color: colors.textSecondary,
  },
});

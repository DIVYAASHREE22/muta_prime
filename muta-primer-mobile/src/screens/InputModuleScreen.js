import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { HeaderBar } from '../components/HeaderBar';
import { RangeSlider } from '../components/RangeSlider';
import { AiInsightCard } from '../components/AiInsightCard';
import { jobService } from '../api/jobService';
import { sanitizeDna, parseFasta, generateAiReasoning } from '../utils/bioUtils';
import { Ionicons } from '@expo/vector-icons';

export const InputModuleScreen = ({ currentUser, currentJob, onJobCreated }) => {
  const [analysisName, setAnalysisName] = useState('My Analysis');
  const [sequence, setSequence] = useState('ATGCGTACGTTAGCTAGCTAGCTAGCGAGCTAGCTAGC');
  const [loading, setLoading] = useState(false);
  const [successBanner, setSuccessBanner] = useState(null);
  const [aiInsight, setAiInsight] = useState('');

  // Primer Parameters matching screenshots
  const [primerLenMin, setPrimerLenMin] = useState(18);
  const [primerLenMax, setPrimerLenMax] = useState(25);
  const [gcMin, setGcMin] = useState(40);
  const [gcMax, setGcMax] = useState(60);
  const [tmMin, setTmMin] = useState(55);
  const [tmMax, setTmMax] = useState(65);
  const [maxSelfComp, setMaxSelfComp] = useState(8);
  const [maxThreeComp, setMaxThreeComp] = useState(3);

  const GAPDH_REF_FASTA = `>NM_002046.7 Homo sapiens GAPDH mRNA bases 17-139
GTTCGACAGTCAGCCGCATCTTCTTTTGCGTCGCCAGCCGAGCCACATCGCTCAGACACCATGGGGAAGGTGAAGGTCGGAGTCAACGGATTTGGTCGTATTGGGCGCCTGGTCACCAGGGCT`;

  const RRNA_16S_FASTA = `>NR_024570.1 Escherichia coli 16S ribosomal RNA bases 1-120
AGAGTTTGATCCTGGCTCAGATTGAACGCTGGCGGCAGGCCTAACACATGCAAGTCGAACGGTAACAGGAAGAAGCTTGCTTCTTTGCTGACGAGTGGCGGACGGGTGAGTAATGTCTGGGA`;

  const handlePasteFasta = () => {
    const cleaned = parseFasta(GAPDH_REF_FASTA);
    setSequence(cleaned);
    setAnalysisName('Human GAPDH PCR');
  };

  const handleSequenceChange = (text) => {
    setSequence(sanitizeDna(text));
  };

  const handleClear = () => {
    setSequence('');
    setSuccessBanner(null);
    setAiInsight('');
  };

  const handleRunAnalysis = async () => {
    if (!sequence || sequence.length < 20) {
      Alert.alert('Sequence Too Short', 'DNA sequence must be at least 20 base pairs long.');
      return;
    }

    const nonCanonical = sequence.match(/[^ATGC]/g);
    if (nonCanonical && nonCanonical.length > 0) {
      const unique = Array.from(new Set(nonCanonical)).join(', ');
      Alert.alert('Invalid Sequence', `The DNA sequence contains non-canonical characters (${unique}). Only A, T, G, and C are permitted.`);
      return;
    }

    setLoading(true);
    setSuccessBanner(null);

    const userId = currentUser?.id || 1;
    const params = {
      userId,
      sequence,
      name: analysisName || 'PCR Analysis',
      primerLenMin,
      primerLenMax,
      gcMin,
      gcMax,
      tmMin,
      tmMax,
      maxSelfComp,
      maxThreeComp,
    };

    try {
      const res = await jobService.createJob(params);
      const newJobId = res.job_id;
      const primerCount = res.primer_count || 0;

      const bannerText = `✓ Job created — ${primerCount} primers generated`;
      setSuccessBanner(bannerText);

      // Generate AI Reasoning card matching Screenshot 4
      const aiText = generateAiReasoning({
        type: 'generation',
        sequence,
        parameters: { primerLenMin, primerLenMax, gcMin, gcMax, tmMin, tmMax, maxSelfComp },
      });
      setAiInsight(aiText);

      onJobCreated && onJobCreated({ id: newJobId, name: analysisName, primerCount, sequence });
    } catch (err) {
      Alert.alert('Analysis Failed', err.message || 'Could not connect to backend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <HeaderBar title="Input & Design" jobId={currentJob?.id} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Analysis Name */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.indicatorBar} />
            <Text style={styles.sectionTitle}>Analysis Name</Text>
          </View>
          <View style={styles.inputWrapper}>
            <Ionicons name="folder-outline" size={18} color={colors.primary} style={styles.inputIcon} />
            <TextInput
              style={styles.textInput}
              value={analysisName}
              onChangeText={setAnalysisName}
              placeholder="Analysis Name"
              placeholderTextColor={colors.textPlaceholder}
            />
          </View>
        </View>

        {/* DNA Sequence Input */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.indicatorBar} />
            <Text style={styles.sectionTitle}>DNA Sequence Input</Text>
          </View>

          <View style={styles.sequenceCard}>
            {/* Top Toolbar matching Screenshot 2 */}
            <View style={styles.sequenceToolbar}>
              <View style={styles.toolbarLeft}>
                <Ionicons name="flask-outline" size={16} color={colors.primary} />
                <Text style={styles.toolbarLabel}>DNA Sequence</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Pressable
                  onPress={() => {
                    setAnalysisName('Human GAPDH PCR');
                    setSequence(parseFasta(GAPDH_REF_FASTA));
                  }}
                  style={styles.presetChip}
                >
                  <Text style={styles.presetChipText}>GAPDH</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setAnalysisName('16S rRNA Assay');
                    setSequence(parseFasta(RRNA_16S_FASTA));
                  }}
                  style={styles.presetChip}
                >
                  <Text style={styles.presetChipText}>16S rRNA</Text>
                </Pressable>
                <Pressable onPress={handlePasteFasta} style={styles.fastaBtn}>
                  <Text style={styles.fastaBtnText}>.fasta</Text>
                </Pressable>
              </View>
            </View>

            {/* Sequence Text Area */}
            <TextInput
              style={styles.sequenceInput}
              multiline
              numberOfLines={4}
              value={sequence}
              onChangeText={handleSequenceChange}
              placeholder="Paste nucleotide sequence (A, T, G, C)..."
              placeholderTextColor={colors.textPlaceholder}
              autoCapitalize="characters"
            />

            {/* Bottom Meta Row */}
            <View style={styles.sequenceFooter}>
              <Text style={styles.bpCounter}>{sequence.length} bp</Text>
              <Pressable onPress={handleClear}>
                <Text style={styles.clearBtnText}>Clear</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Primer Parameters Sliders matching Screenshots 2 & 3 */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.indicatorBar} />
            <Text style={styles.sectionTitle}>Primer Parameters</Text>
          </View>

          <RangeSlider
            label="Primer Length (bp)"
            minValue={primerLenMin}
            maxValue={primerLenMax}
            minLimit={15}
            maxLimit={35}
            unit="bp"
            onRangeChange={(min, max) => {
              setPrimerLenMin(min);
              setPrimerLenMax(max);
            }}
          />

          <RangeSlider
            label="GC Content (%)"
            minValue={gcMin}
            maxValue={gcMax}
            minLimit={20}
            maxLimit={80}
            unit="%"
            onRangeChange={(min, max) => {
              setGcMin(min);
              setGcMax(max);
            }}
          />

          <RangeSlider
            label="Melting Temp Tm (°C)"
            minValue={tmMin}
            maxValue={tmMax}
            minLimit={45}
            maxLimit={75}
            unit="°C"
            onRangeChange={(min, max) => {
              setTmMin(min);
              setTmMax(max);
            }}
          />

          <RangeSlider
            label="Max Self Complementarity"
            isRange={false}
            singleValue={maxSelfComp}
            minLimit={2}
            maxLimit={16}
            onSingleChange={setMaxSelfComp}
          />

          <RangeSlider
            label="Max 3' Complementarity"
            isRange={false}
            singleValue={maxThreeComp}
            minLimit={1}
            maxLimit={10}
            onSingleChange={setMaxThreeComp}
          />
        </View>

        {/* Success Alert Banner matching Screenshot 4 */}
        {successBanner ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
            <Text style={styles.successBannerText}>{successBanner}</Text>
          </View>
        ) : null}

        {/* Run Analysis Action Button */}
        <Pressable onPress={handleRunAnalysis} disabled={loading} style={styles.runBtn}>
          {loading ? (
            <ActivityIndicator color="#080D17" />
          ) : (
            <View style={styles.runBtnInner}>
              <Ionicons name="flask" size={18} color="#080D17" />
              <Text style={styles.runBtnText}>Run Analysis</Text>
            </View>
          )}
        </Pressable>

        {/* AI Analysis Insight Card */}
        {aiInsight ? (
          <View style={styles.section}>
            <AiInsightCard title="AI Analysis & Molecular Diagnostics" content={aiInsight} />
          </View>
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
  section: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  indicatorBar: {
    width: 3,
    height: 16,
    backgroundColor: colors.primary,
    borderRadius: 2,
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    height: 48,
    color: colors.textPrimary,
    fontSize: 14,
  },
  sequenceCard: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.3)',
    padding: 14,
  },
  sequenceToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolbarLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  fastaBtn: {
    backgroundColor: colors.secondary,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  fastaBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  presetChip: {
    backgroundColor: 'rgba(0, 229, 176, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.35)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  presetChipText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  sequenceInput: {
    color: colors.primary,
    fontFamily: 'monospace',
    fontSize: 14,
    letterSpacing: 1.2,
    lineHeight: 22,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  sequenceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  bpCounter: {
    color: colors.cyan,
    fontSize: 13,
    fontWeight: '600',
  },
  clearBtnText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 229, 176, 0.1)',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.4)',
    marginBottom: 16,
    gap: 10,
  },
  successBannerText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  runBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  runBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  runBtnText: {
    color: '#080D17',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

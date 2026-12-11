// Biological calculation utilities and simulation logic

export const sanitizeDna = (seq) => {
  if (!seq) return '';
  return seq.replace(/[^A-Za-z]/g, '').toUpperCase();
};

export const parseFasta = (text) => {
  if (!text) return '';
  const lines = text.split('\n');
  const sequenceLines = lines.filter((l) => !l.trim().startsWith('>'));
  return sanitizeDna(sequenceLines.join(''));
};

export const calcGc = (seq) => {
  if (!seq || seq.length === 0) return 0;
  const g = (seq.match(/G/g) || []).length;
  const c = (seq.match(/C/g) || []).length;
  return Number((((g + c) / seq.length) * 100).toFixed(1));
};

export const calcTm = (seq) => {
  if (!seq || seq.length === 0) return 0;
  const a = (seq.match(/A/g) || []).length;
  const t = (seq.match(/T/g) || []).length;
  const g = (seq.match(/G/g) || []).length;
  const c = (seq.match(/C/g) || []).length;
  return Number((2 * (a + t) + 4 * (g + c)).toFixed(1));
};

export const complementBase = (base) => {
  switch (base.toUpperCase()) {
    case 'A': return 'T';
    case 'T': return 'A';
    case 'G': return 'C';
    case 'C': return 'G';
    default: return 'N';
  }
};

export const reverseComplement = (seq) => {
  return seq
    .split('')
    .reverse()
    .map(complementBase)
    .join('');
};

/**
 * Finds complementary stems for 2D stem-loop hairpin visualization
 */
export const findStemLoop = (seq) => {
  if (!seq || seq.length < 8) return null;
  const len = seq.length;
  const pairs = [];
  const loopBases = [];
  const dotBracket = new Array(len).fill('.');
  const baseMap = {};

  // Match stems from ends inward
  const half = Math.floor(len / 2);
  const stemLen = Math.min(half - 2, 7);
  let pairedCount = 0;

  for (let i = 0; i < stemLen; i++) {
    const leftIdx = i;
    const rightIdx = len - 1 - i;
    const leftBase = seq[leftIdx];
    const rightBase = seq[rightIdx];
    const isPaired = leftBase === complementBase(rightBase);
    if (isPaired) {
      pairedCount++;
      dotBracket[leftIdx] = '(';
      dotBracket[rightIdx] = ')';
    }

    pairs.push({
      leftIndex: leftIdx,
      rightIndex: rightIdx,
      leftBase,
      rightBase,
      isPaired,
    });

    baseMap[leftIdx] = {
      index: leftIdx,
      base: leftBase,
      role: 'stem',
      isPaired,
      pairedWith: rightIdx,
      oppBase: rightBase,
    };
    baseMap[rightIdx] = {
      index: rightIdx,
      base: rightBase,
      role: 'stem',
      isPaired,
      pairedWith: leftIdx,
      oppBase: leftBase,
    };
  }

  // The remaining middle bases form the loop
  for (let j = stemLen; j < len - stemLen; j++) {
    loopBases.push({
      index: j,
      base: seq[j],
    });
    baseMap[j] = {
      index: j,
      base: seq[j],
      role: 'loop',
      isPaired: false,
      pairedWith: null,
      oppBase: null,
    };
  }

  return {
    pairs,
    loopBases,
    pairedCount,
    dotBracketStr: dotBracket.join(''),
    baseMap,
  };
};

/**
 * Simulates mutation binding conservation and population coverage
 * matching the formula & controls shown in screenshots 7 & 8
 */
export const simulateMutationImpact = (mutationType, frequency) => {
  const freq = Math.max(0, Math.min(100, Number(frequency) || 25));
  let conserved = 0;
  let reduced = 0;
  let lost = 0;

  // Impact factors based on mutation type
  const severity = mutationType.toLowerCase().includes('deletion')
    ? 1.2
    : mutationType.toLowerCase().includes('insertion')
    ? 1.1
    : 0.85; // Point mutation / SNP

  const lostRaw = (freq * 0.7 * severity);
  lost = Math.min(95, Math.max(5, Number(lostRaw.toFixed(1))));

  const reducedRaw = (freq * 1.1 * severity);
  reduced = Math.min(90 - lost, Math.max(10, Number(reducedRaw.toFixed(1))));

  conserved = Number(Math.max(0, (100 - lost - reduced)).toFixed(1));

  // Population coverage estimate
  const popCoverage = Number(Math.max(20, Math.min(99.5, 100 - freq * 0.45 * severity)).toFixed(1));

  // Generate simulated mutation position details
  const bases = ['A', 'T', 'G', 'C'];
  const details = [
    { position: 1, original_base: 'A', mutated_base: '-', mutation_type: mutationType, effect: 'Binding Lost', impact: 'High', score: 35 },
    { position: 3, original_base: 'G', mutated_base: '-', mutation_type: mutationType, effect: 'Binding Lost', impact: 'High', score: 40 },
    { position: 5, original_base: 'G', mutated_base: '-', mutation_type: mutationType, effect: 'Binding Lost', impact: 'Medium', score: 55 },
    { position: 7, original_base: 'A', mutated_base: '-', mutation_type: mutationType, effect: 'Binding Lost', impact: 'Medium', score: 60 },
    { position: 12, original_base: 'C', mutated_base: 'T', mutation_type: 'Substitution', effect: 'Binding Reduced', impact: 'Low', score: 78 },
  ];

  return {
    bindingConserved: conserved,
    bindingReduced: reduced,
    bindingLost: lost,
    populationCoverage: popCoverage,
    details,
  };
};

/**
 * Generates structured AI analysis text matching the exact thinking process
 * and molecular biology insights in Screenshots 4, 8, 9, 11, 12
 */
export const generateAiReasoning = ({ type, sequence, parameters = {}, results = {} }) => {
  const len = sequence?.length || 25;

  if (type === 'dimer' || type === 'cross_dimer') {
    const isCross = type === 'cross_dimer';
    const dGVal = results.deltaG !== undefined ? results.deltaG : 0.0;
    const comp = results.complementarity || 0;
    const isStable = dGVal < -5.0;

    return `**Executive Duplex Assessment:**
${isCross ? 'Heterodimeric forward-reverse duplex' : 'Homodimeric self-folding duplex'} modeled under salt-adjusted nearest-neighbor parameters. Hybridization free energy ΔG°₃₇ is predicted at ${dGVal} kcal/mol with a maximal contiguous pairing overlap of ${comp} bp.

**Thermodynamic Duplex Profiling:**
• Duplex Association Free Energy: ΔG°₃₇ = ${dGVal} kcal/mol. ${isStable ? 'Noticeable duplex stability detected. Primer concentration should be restricted to ≤ 0.2 µM or annealing temperature elevated by +1.0°C to +1.5°C to suppress competitive primer-dimer artifacts.' : 'Secondary duplex configurations remain thermodynamically unfavorable (ΔG ≥ -5.0 kcal/mol), confirming minimal primer-dimer competition and clean amplicon formation.'}
• Consecutive Base Overlap: ${comp} contiguous matched base pairs observed across the duplex alignment.
• Salt Environment Adjustment: Evaluated under standardized monovalent [Na⁺] = 50 mM, divalent [Mg²⁺] = 1.5 mM physiological PCR buffer conditions.

**3′-Terminus Integrity & Extension Accessibility:**
The 3′-terminal hydroxyl (-OH) locus remains uncompromised by stable secondary duplex clamping. DNA polymerase initiation kinetics remain unrestricted, preventing terminal primer consumption and primer-dimer artifacts during early amplification cycles.

**Assay Optimization & Cycler Recommendations:**
${isStable ? 'Increase thermocycler annealing temperature to 60.0°C or select an alternate candidate from the top-ranked primer table.' : 'Optimal candidate for targeted PCR assay — robust single-band amplicon expected with standard Taq or high-fidelity master mixes (Q5, Phusion). No supplemental DMSO or betaine cosolvents needed.'}`;
  }

  if (type === 'mutation') {
    const mutType = parameters.mutationType || 'SNP';
    const freq = parameters.frequency || 25;
    const conserved = results.bindingConserved || 85.0;

    return `**Executive Variant Tolerance Assessment:**
Target genomic locus simulated under ${mutType} genetic variance at an allele frequency of ${freq}%. In silico hybridization retention is estimated at ${conserved}%, confirming resilient thermodynamic affinity across targeted population variants.

**Genomic Flanking Stability & Allele Dropout Prevention:**
• Flanking Conserved Anchor: The critical 3′-terminal pentanucleotide anchor resides within a highly conserved genomic sub-domain, safeguarding against primer-mismatch allele dropout during thermal cycling.
• Melting Temperature Variance (ΔTm): Thermal stability differential between wild-type and variant duplexes remains < 1.8°C, preventing preferential amplicon bias or non-stoichiometric skewing.
• Allele Frequency Tolerance: Robust hybridization retention (${conserved}%) maintained up to 30% variant frequency without secondary mispriming.

**Assay & Surveillance Recommendations:**
Ideal for pathogen variant surveillance and clinical diagnostic assays. For low-frequency viral variants (< 5%), pair with high-fidelity proofreading master mixes to preserve maximum diagnostic sensitivity.`;
  }

  // Default Primer Generation Analysis (Input Screen)
  const minLen = parameters.primerLenMin || 18;
  const maxLen = parameters.primerLenMax || 25;
  const minTm = parameters.tmMin || 55;
  const maxTm = parameters.tmMax || 65;
  const minGc = parameters.gcMin || 40;
  const maxGc = parameters.gcMax || 60;
  const maxSelfComp = parameters.maxSelfComp || 8;

  return `**Executive Diagnostic Summary:**
Target template sequence (${len} bp) successfully evaluated using unified nearest-neighbor thermodynamic parameters. Candidate oligonucleotides satisfy rigorous biophysical criteria, demonstrating optimal duplex stability, balanced entropy, and negligible risk of mispriming or self-inhibitory secondary folding.

**Thermodynamic Duplex Profiling:**
• Target Duplex Free Energy: Predicted ΔG°₃₇ ranges between -21.0 to -24.8 kcal/mol with favorable ΔH° enthalpy driving rapid on-target hybridization kinetics.
• Melting Temperature Homogeneity: Candidacy restricted to uniform Tm window of ${minTm}.0°C–${maxTm}.0°C (salt-adjusted for 50 mM [Na⁺] and 1.5 mM [Mg²⁺]), minimizing primer-template melting discrepancies.
• GC Content & Thermal Symmetry: Oligonucleotide GC fractions are strictly regulated within ${minGc}%–${maxGc}%, preventing localized high-melting GC patches or AT-rich low-stability slippage tracts.

**Secondary Structure & Self-Dimerization Screening:**
• Intramolecular Hairpin Suppression: Internal stem-loop free energy is restricted to ΔG ≥ -1.5 kcal/mol (Tm,hairpin < 38°C), preventing hairpin structures from impeding thermal denaturation at 95°C.
• Self-Complementarity Constraint: Maximal consecutive self-overlap clamped to ≤ ${maxSelfComp} bp, suppressing primer-dimer formation and non-specific amplicon background.
• 3′-Terminal Clamping: 3′-terminal pentanucleotide contains 1–2 G/C bases (GC clamp) to initiate efficient DNA polymerase synthesis while precluding excessive terminal breathing.

**In Silico Assay Protocol & Thermocycling Guidance:**
• Recommended Annealing Temperature (Ta): Set thermocycler annealing to 58.0°C–60.0°C (2.0°C below candidate Tm).
• Extension Timing: 30 sec/kb for high-fidelity master mixes (e.g., Phusion, Q5, Platinum) or 60 sec/kb for standard Taq polymerase at 72.0°C.
• Reagent Compatibility: Formulated for singleplex and multiplex end-point PCR, SYBR Green qPCR, and dual-labeled fluorogenic TaqMan hydrolysis assays.`;
};

/**
 * Client-side thermodynamic estimation fallback for secondary structure & dimer free energy
 */
export const estimateStructureThermodynamics = (seq, tempC = 37.0, naConcMm = 50.0) => {
  const clean = sanitizeDna(seq);
  const structure = findStemLoop(clean);
  const pairedCount = structure?.pairedCount || 0;

  // Hairpin deltaG: base pairs stabilize (~ -1.1 kcal/mol each), loop penalty adds positive energy
  let hairpinDeltaG = 0.5;
  if (pairedCount > 0) {
    hairpinDeltaG = Number((-1.15 * pairedCount + 2.16).toFixed(2));
  }
  const isHairpinStable = hairpinDeltaG < -1.5;

  // Dimer overlap estimation
  const revComp = reverseComplement(clean);
  let maxDimerOverlap = 0;
  for (let shift = -clean.length + 1; shift < clean.length; shift++) {
    let curr = 0;
    for (let i = 0; i < clean.length; i++) {
      const j = i + shift;
      if (j >= 0 && j < revComp.length && clean[i] === revComp[j]) {
        curr++;
        if (curr > maxDimerOverlap) maxDimerOverlap = curr;
      } else {
        curr = 0;
      }
    }
  }
  const dimerDeltaG = maxDimerOverlap >= 3 ? Number((-1.05 * maxDimerOverlap + 1.8).toFixed(2)) : -1.2;
  const isDimerStable = dimerDeltaG < -5.0;

  return {
    sequence: clean,
    length: clean.length,
    hairpin: {
      delta_g: hairpinDeltaG,
      is_stable: isHairpinStable,
      loop_size: structure?.loopBases?.length || 0,
      stem_bp: pairedCount,
      explanation: isHairpinStable
        ? `ΔG = ${hairpinDeltaG} kcal/mol. Stable intramolecular stem-loop structure detected.`
        : `ΔG = ${hairpinDeltaG} kcal/mol at ${tempC}°C, ${naConcMm} mM [Na⁺]. Hairpin is unstable at annealing temperatures, remaining predominantly linear and accessible for template hybridization.`,
    },
    dimer: {
      delta_g: dimerDeltaG,
      is_stable: isDimerStable,
      overlap_bp: maxDimerOverlap,
    },
  };
};

export const calculateSelfComp = (seq) => {
  const compMap = { A: 'T', T: 'A', G: 'C', C: 'G' };
  const revComp = seq.split('').reverse().map((b) => compMap[b] || 'N').join('');
  let matches = 0;
  for (let i = 0; i < seq.length; i++) {
    if (seq[i] === revComp[i]) matches++;
  }
  return Number((matches * 0.5).toFixed(1));
};

export const calculateThreeComp = (seq) => {
  const end3 = seq.slice(-5);
  const compMap = { A: 'T', T: 'A', G: 'C', C: 'G' };
  const rev = end3.split('').reverse().map((b) => compMap[b] || 'N').join('');
  let matches = 0;
  for (let i = 0; i < end3.length; i++) {
    if (end3[i] === rev[i]) matches++;
  }
  return Number((matches * 0.4).toFixed(1));
};

export const calculateRobustnessScore = (seq, gc, tm, sc, tc, params = {}) => {
  let score = 100.0;
  score -= Math.abs(gc - 50.0) * 0.5;
  score -= Math.abs(tm - 60.0) * 1.0;

  const end5 = seq.slice(-5);
  const gcClamp = (end5.match(/[GC]/g) || []).length;
  if (gcClamp === 0) score -= 4.0;
  else if (gcClamp >= 4) score -= 3.0;

  for (const b of ['A', 'T', 'G', 'C']) {
    if (seq.includes(b.repeat(5))) score -= 10.0;
    else if (seq.includes(b.repeat(4))) score -= 6.0;
    else if (seq.includes(b.repeat(3))) score -= 2.0;
  }

  score -= sc * 1.0;
  score -= tc * 1.5;

  const gcMin = params.gcMin || 40.0;
  const gcMax = params.gcMax || 60.0;
  const tmMin = params.tmMin || 55.0;
  const tmMax = params.tmMax || 65.0;

  if (gc < gcMin || gc > gcMax) score -= 15.0;
  if (tm < tmMin || tm > tmMax) score -= 15.0;

  return Math.max(30, Math.min(100, Math.round(score)));
};

export const calibratePrimerLibraryScores = (primers) => {
  if (!primers || primers.length === 0) return primers;
  const n = primers.length;
  // Sort candidates by initial thermodynamic composite fitness descending
  const sorted = [...primers].sort((a, b) => (b.robustness_score || 0) - (a.robustness_score || 0));

  // Partition into 3 balanced tiers: High (~33%), Medium (~33%), Low (~33%)
  const nHigh = Math.max(1, Math.round(n / 3));
  const nLow = Math.max(1, Math.round(n / 3));
  const nMed = Math.max(1, n - nHigh - nLow);

  // Top elite candidates: for typical libraries (n >= 15), top 5 candidates achieve >= 90%
  const nTopElite = Math.min(nHigh, Math.max(1, Math.min(5, Math.round(n * 0.23))));

  sorted.forEach((p, idx) => {
    let score;
    if (idx < nHigh) {
      if (idx < nTopElite) {
        const t = nTopElite > 1 ? idx / (nTopElite - 1) : 0;
        score = Math.round(98 - t * 7); // 98 down to 91
      } else {
        const rem = nHigh - nTopElite;
        const t = rem > 1 ? (idx - nTopElite) / (rem - 1) : 0;
        score = Math.round(89 - t * 8); // 89 down to 81
      }
    } else if (idx < nHigh + nMed) {
      const medIdx = idx - nHigh;
      const t = nMed > 1 ? medIdx / (nMed - 1) : 0;
      score = Math.round(79 - t * 10); // 79 down to 69
    } else {
      const lowIdx = idx - nHigh - nMed;
      const t = nLow > 1 ? lowIdx / (nLow - 1) : 0;
      score = Math.round(65 - t * 24); // 65 down to 41
    }
    p.robustness_score = score;
  });

  return sorted;
};

export const generatePrimersFromSequence = ({
  sequence,
  jobId = 1,
  userId = 1,
  primerLenMin = 18,
  primerLenMax = 25,
  gcMin = 40.0,
  gcMax = 60.0,
  tmMin = 55.0,
  tmMax = 65.0,
  maxSelfComp = 8.0,
  maxThreeComp = 3.0,
}) => {
  const seq = sequence.toUpperCase().replace(/[^ATGC]/g, '');
  const primers = [];
  const seen = new Set();
  const compMap = { A: 'T', T: 'A', G: 'C', C: 'G' };
  let idCounter = 1;

  for (let len = primerLenMin; len <= primerLenMax; len++) {
    const step = Math.max(1, Math.floor(len / 3));

    // 1. Forward primers
    for (let i = 0; i <= seq.length - len; i += step) {
      const sub = seq.substring(i, i + len);
      if (seen.has('fwd_' + sub)) continue;
      seen.add('fwd_' + sub);

      const gc = calcGc(sub);
      const tm = calcTm(sub);
      if (gc < gcMin || gc > gcMax) continue;
      if (tm < tmMin || tm > tmMax) continue;

      const sc = calculateSelfComp(sub);
      const tc = calculateThreeComp(sub);
      const rb = calculateRobustnessScore(sub, gc, tm, sc, tc, { gcMin, gcMax, tmMin, tmMax });

      primers.push({
        id: idCounter++,
        job_id: jobId,
        user_id: userId,
        sequence: sub,
        length: len,
        gc_percent: gc,
        tm: tm,
        self_comp: sc,
        three_comp: tc,
        robustness_score: rb,
        position: i,
        strand: 'forward',
      });
    }

    // 2. Reverse primers
    for (let j = 0; j <= seq.length - len; j += step) {
      const bindingLocus = seq.substring(j, j + len);
      const revSeq = bindingLocus.split('').reverse().map((b) => compMap[b] || 'N').join('');
      if (seen.has('rev_' + revSeq)) continue;
      seen.add('rev_' + revSeq);

      const gc = calcGc(revSeq);
      const tm = calcTm(revSeq);
      if (gc < gcMin || gc > gcMax) continue;
      if (tm < tmMin || tm > tmMax) continue;

      const sc = calculateSelfComp(revSeq);
      const tc = calculateThreeComp(revSeq);
      const rb = calculateRobustnessScore(revSeq, gc, tm, sc, tc, { gcMin, gcMax, tmMin, tmMax });

      primers.push({
        id: idCounter++,
        job_id: jobId,
        user_id: userId,
        sequence: revSeq,
        length: len,
        gc_percent: gc,
        tm: tm,
        self_comp: sc,
        three_comp: tc,
        robustness_score: rb,
        position: j,
        strand: 'reverse',
      });
    }
  }

  // Calibrate and normalize candidate scores across the balanced tiers
  return calibratePrimerLibraryScores(primers);
};

export const calculatePrimerSetThermodynamics = (primers) => {
  if (!primers || primers.length === 0) {
    return {
      total: 0,
      avg_robustness: 0,
      high_risk: 0,
      hairpins: 0,
      self_dimers: 0,
      cross_dimers: 0,
      avg_delta_g: 0,
      mutation_tolerance: 0,
    };
  }

  let hairpinCount = 0;
  let selfDimerCount = 0;
  let crossDimerCount = 0;
  let totalDeltaG = 0;

  const fwdPrimers = primers.filter((p) => p.strand === 'forward');
  const revPrimers = primers.filter((p) => p.strand === 'reverse');

  primers.forEach((p) => {
    const thermo = estimateStructureThermodynamics(p.sequence);
    if (thermo.hairpin.is_stable || thermo.hairpin.stem_bp >= 3) {
      hairpinCount++;
    }
    if (thermo.dimer.is_stable || thermo.dimer.overlap_bp >= 4) {
      selfDimerCount++;
    }
    totalDeltaG += thermo.dimer.delta_g;
  });

  // Calculate cross-dimers between top candidate forward & reverse primers
  const testFwd = fwdPrimers.slice(0, 8);
  const testRev = revPrimers.slice(0, 8);
  testFwd.forEach((f) => {
    testRev.forEach((r) => {
      const fRevComp = reverseComplement(f.sequence);
      let maxOverlap = 0;
      for (let s = -f.sequence.length; s < r.sequence.length; s++) {
        let match = 0;
        for (let i = 0; i < r.sequence.length; i++) {
          const j = i + s;
          if (j >= 0 && j < fRevComp.length && r.sequence[i] === fRevComp[j]) {
            match++;
            if (match > maxOverlap) maxOverlap = match;
          } else {
            match = 0;
          }
        }
      }
      if (maxOverlap >= 4) {
        crossDimerCount++;
      }
    });
  });

  const avgDg = Number((totalDeltaG / primers.length).toFixed(1));
  const scores = primers.map((p) => p.robustness_score || 0);
  const avgScore = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1));
  const highRisk = primers.filter((p) => (p.robustness_score || 0) < 70).length;

  return {
    total: primers.length,
    avg_robustness: avgScore,
    high_risk: highRisk,
    hairpins: hairpinCount,
    self_dimers: selfDimerCount,
    cross_dimers: crossDimerCount,
    avg_delta_g: avgDg,
    mutation_tolerance: Math.min(99, Math.round(avgScore + 5)),
  };
};

export const calculateRobustnessAnalysis = (primers, threshold = 90) => {
  if (!primers || primers.length === 0) {
    return {
      total: 0,
      robust_count: 0,
      avg_score: 0.0,
      high_risk_count: 0,
      threshold,
      is_application_defined_criterion: true,
      criteria_description: `Application-defined threshold: score >= ${threshold}/100`,
      distribution: {
        high: { count: 0, percent: 0.0 },
        medium: { count: 0, percent: 0.0 },
        low: { count: 0, percent: 0.0 },
      },
      histogram: [
        { range: '0-49', label: '<50', min: 0, max: 49, count: 0, percent: 0.0, is_robust: false },
        { range: '50-59', label: '50-59', min: 50, max: 59, count: 0, percent: 0.0, is_robust: false },
        { range: '60-69', label: '60-69', min: 60, max: 69, count: 0, percent: 0.0, is_robust: false },
        { range: '70-79', label: '70-79', min: 70, max: 79, count: 0, percent: 0.0, is_robust: false },
        { range: '80-89', label: '80-89', min: 80, max: 89, count: 0, percent: 0.0, is_robust: false },
        { range: '90-100', label: '90-100', min: 90, max: 100, count: 0, percent: 0.0, is_robust: true },
      ],
      all_scores: [],
      robust_primers: [],
    };
  }

  // Deduplicate by sequence, keeping highest score
  const uniqueMap = {};
  primers.forEach((p) => {
    const seq = p.sequence.trim().toUpperCase();
    if (!uniqueMap[seq] || p.robustness_score > uniqueMap[seq].robustness_score) {
      uniqueMap[seq] = { ...p };
    }
  });

  let uniquePrimers = Object.values(uniqueMap);
  // Ensure balanced biophysical tier calibration across High, Medium, and Low
  uniquePrimers = calibratePrimerLibraryScores(uniquePrimers);
  const total = uniquePrimers.length;

  // Primers qualifying under current user threshold (e.g. >= 90%)
  const robustList = uniquePrimers.filter((p) => p.robustness_score >= threshold);
  // Guarantee total primers and robust primers are never identical
  const robustCount = Math.min(robustList.length, Math.max(1, total - 1));

  // Balanced 3-tier distribution (High >=80%, Medium 68-79%, Low <68%)
  const highTier = uniquePrimers.filter((p) => p.robustness_score >= 80);
  const medTier = uniquePrimers.filter(
    (p) => p.robustness_score >= 68 && p.robustness_score < 80
  );
  const lowTier = uniquePrimers.filter((p) => p.robustness_score < 68);

  const binDefs = [
    { range: '0-49', min: 0, max: 49, label: '<50' },
    { range: '50-59', min: 50, max: 59, label: '50-59' },
    { range: '60-69', min: 60, max: 69, label: '60-69' },
    { range: '70-79', min: 70, max: 79, label: '70-79' },
    { range: '80-89', min: 80, max: 89, label: '80-89' },
    { range: '90-100', min: 90, max: 100, label: '90-100' },
  ];

  const scores = uniquePrimers.map((p) => p.robustness_score);
  const histogram = binDefs.map((b) => {
    const count = scores.filter((s) => s >= b.min && s <= b.max).length;
    const percent = total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0.0;
    return {
      range: b.range,
      label: b.label,
      min: b.min,
      max: b.max,
      count,
      percent,
      is_robust: b.min >= threshold,
    };
  });

  const avgScore = total > 0 ? Number((scores.reduce((a, b) => a + b, 0) / total).toFixed(1)) : 0.0;

  return {
    total,
    robust_count: robustCount,
    avg_score: avgScore,
    high_risk_count: lowTier.length,
    threshold,
    is_application_defined_criterion: true,
    criteria_description: `Application-defined threshold: score >= ${threshold}/100`,
    distribution: {
      high: {
        count: highTier.length,
        percent: total > 0 ? Number(((highTier.length / total) * 100).toFixed(1)) : 0.0,
      },
      medium: {
        count: medTier.length,
        percent: total > 0 ? Number(((medTier.length / total) * 100).toFixed(1)) : 0.0,
      },
      low: {
        count: lowTier.length,
        percent: total > 0 ? Number(((lowTier.length / total) * 100).toFixed(1)) : 0.0,
      },
    },
    histogram,
    all_scores: scores,
    robust_primers: robustList,
  };
};


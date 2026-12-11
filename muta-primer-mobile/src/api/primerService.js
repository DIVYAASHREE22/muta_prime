import { apiRequest } from './client';
import { getStoredPrimers, setStoredPrimers } from './jobService';
import {
  calculatePrimerSetThermodynamics,
  calculateRobustnessAnalysis,
  generatePrimersFromSequence,
} from '../utils/bioUtils';

export const primerService = {
  getPrimers: async (jobId, limit = 50, fallbackSeq = null) => {
    try {
      const res = await apiRequest(`/primers/${jobId}?limit=${limit}`);
      if (Array.isArray(res) && res.length > 0) return res;
    } catch (e) {
      // Backend offline, fallback to client-side generated primers
    }

    let stored = getStoredPrimers(jobId);
    if ((!stored || stored.length === 0) && fallbackSeq) {
      stored = generatePrimersFromSequence({ sequence: fallbackSeq, jobId });
      setStoredPrimers(jobId, stored);
    }

    if (stored && stored.length > 0) {
      return stored.slice(0, limit);
    }
    return [];
  },

  getTop5Primers: async (jobId, fallbackSeq = null) => {
    try {
      const res = await apiRequest(`/primers/top5/${jobId}`);
      if (Array.isArray(res) && res.length > 0) return res;
    } catch (e) {
      // Fallback
    }

    let stored = getStoredPrimers(jobId);
    if ((!stored || stored.length === 0) && fallbackSeq) {
      stored = generatePrimersFromSequence({ sequence: fallbackSeq, jobId });
      setStoredPrimers(jobId, stored);
    }

    if (stored && stored.length > 0) {
      return [...stored]
        .sort((a, b) => b.robustness_score - a.robustness_score)
        .slice(0, 5);
    }
    return [];
  },

  getPrimerSummary: async (jobId, fallbackSeq = null) => {
    try {
      const res = await apiRequest(`/primers/summary/${jobId}`);
      if (res && res.total !== undefined) return res;
    } catch (e) {
      // Fallback
    }

    let primers = getStoredPrimers(jobId);
    if ((!primers || primers.length === 0) && fallbackSeq) {
      primers = generatePrimersFromSequence({ sequence: fallbackSeq, jobId });
      setStoredPrimers(jobId, primers);
    }

    return calculatePrimerSetThermodynamics(primers);
  },

  getRobustness: async (jobId, threshold = 90, fallbackSeq = null) => {
    try {
      const res = await apiRequest(`/robustness/${jobId}?threshold=${threshold}`);
      if (res && res.total !== undefined) return res;
    } catch (e) {
      // Fallback
    }

    let primers = getStoredPrimers(jobId);
    if ((!primers || primers.length === 0) && fallbackSeq) {
      primers = generatePrimersFromSequence({ sequence: fallbackSeq, jobId });
      setStoredPrimers(jobId, primers);
    }

    return calculateRobustnessAnalysis(primers, threshold);
  },

  calculateStructureThermodynamics: async (
    sequence,
    temperatureC = 37.0,
    naConcMm = 50.0,
    sequence2 = null
  ) => {
    try {
      const res = await apiRequest('/thermodynamics/structure', {
        method: 'POST',
        body: {
          sequence,
          temperature_c: temperatureC,
          na_conc_mm: naConcMm,
          ...(sequence2 ? { sequence2 } : {}),
        },
      });
      if (res && res.hairpin) return res;
    } catch (e) {
      // Fallback to client-side thermodynamic estimator
    }

    const { estimateStructureThermodynamics } = require('../utils/bioUtils');
    return estimateStructureThermodynamics(sequence, temperatureC, naConcMm);
  },
};

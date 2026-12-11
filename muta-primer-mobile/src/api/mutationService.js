import { apiRequest } from './client';
import { simulateMutationImpact } from '../utils/bioUtils';

const memoryMutations = {};
const memoryDimers = {};

export const mutationService = {
  getMutations: async (jobId) => {
    try {
      const res = await apiRequest(`/mutations/${jobId}`);
      if (Array.isArray(res) && res.length > 0) return res;
    } catch (e) {}

    return memoryMutations[jobId] || [];
  },

  saveMutation: async ({
    jobId,
    userId,
    mutationType,
    frequency,
    numSimulations = 1000,
    bindingConserved = 0,
    bindingReduced = 0,
    bindingLost = 0,
    populationCoverage = 0,
    aiInsight = '',
    details = [],
  }) => {
    try {
      const res = await apiRequest('/mutations', {
        method: 'POST',
        body: {
          job_id: jobId,
          user_id: userId,
          mutation_type: mutationType,
          frequency,
          num_simulations: numSimulations,
          binding_conserved: bindingConserved,
          binding_reduced: bindingReduced,
          binding_lost: bindingLost,
          population_coverage: populationCoverage,
          ai_insight: aiInsight,
          details,
        },
      });
      if (res) return res;
    } catch (e) {}

    const record = {
      id: Date.now(),
      job_id: jobId,
      user_id: userId,
      mutation_type: mutationType,
      frequency,
      num_simulations: numSimulations,
      binding_conserved: bindingConserved,
      binding_reduced: bindingReduced,
      binding_lost: bindingLost,
      population_coverage: populationCoverage,
      ai_insight: aiInsight,
      details,
      created_at: new Date().toISOString(),
    };

    if (!memoryMutations[jobId]) memoryMutations[jobId] = [];
    memoryMutations[jobId].push(record);
    return { message: 'Simulation saved', simulation_id: record.id };
  },

  getDimers: async (jobId) => {
    try {
      const res = await apiRequest(`/dimers/${jobId}`);
      if (Array.isArray(res) && res.length > 0) return res;
    } catch (e) {}

    return memoryDimers[jobId] || [];
  },

  saveDimer: async ({
    jobId,
    primerId,
    deltaG,
    complementarity = 0,
    stabilityScore = 0,
    riskLevel = 'Low Risk',
    aiAnalysis = '',
  }) => {
    try {
      const res = await apiRequest('/dimers', {
        method: 'POST',
        body: {
          job_id: jobId,
          primer_id: primerId,
          delta_g: deltaG,
          complementarity,
          stability_score: stabilityScore,
          risk_level: riskLevel,
          ai_analysis: aiAnalysis,
        },
      });
      if (res) return res;
    } catch (e) {}

    const record = {
      id: Date.now(),
      job_id: jobId,
      primer_id: primerId,
      delta_g: deltaG,
      complementarity,
      stability_score: stabilityScore,
      risk_level: riskLevel,
      ai_analysis: aiAnalysis,
      created_at: new Date().toISOString(),
    };

    if (!memoryDimers[jobId]) memoryDimers[jobId] = [];
    memoryDimers[jobId].push(record);
    return { message: 'Dimer analysis saved', id: record.id };
  },
};

#include "muta_backend.h"
#include <ctype.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ==========================================================================
 * String & Numeric Utilities
 * ========================================================================== */
double round_1(double v) {
    return floor(v * 10.0 + 0.5) / 10.0;
}

double round_2(double v) {
    double r = round(v * 100.0) / 100.0;
    if (fabs(r) < 0.005) return 0.0;
    return r;
}

void str_to_lower(const char *src, char *dst, size_t dst_size) {
    if (!dst || dst_size == 0) return;
    if (!src) { dst[0] = '\0'; return; }
    size_t i = 0;
    while (src[i] && i + 1 < dst_size) {
        dst[i] = (char)tolower((unsigned char)src[i]);
        i++;
    }
    dst[i] = '\0';
}

void str_to_upper_trimmed(const char *src, char *dst, size_t dst_size) {
    if (!dst || dst_size == 0) return;
    if (!src) { dst[0] = '\0'; return; }
    while (*src && isspace((unsigned char)*src)) src++;
    size_t len = strlen(src);
    while (len > 0 && isspace((unsigned char)src[len - 1])) len--;
    size_t i = 0;
    while (i < len && i + 1 < dst_size) {
        dst[i] = (char)toupper((unsigned char)src[i]);
        i++;
    }
    dst[i] = '\0';
}

char *str_trim_upper_alloc(const char *src) {
    if (!src) return NULL;
    while (*src && isspace((unsigned char)*src)) src++;
    size_t len = strlen(src);
    while (len > 0 && isspace((unsigned char)src[len - 1])) len--;
    char *out = (char *)malloc(len + 1);
    if (!out) return NULL;
    for (size_t i = 0; i < len; ++i) {
        out[i] = (char)toupper((unsigned char)src[i]);
    }
    out[len] = '\0';
    return out;
}

void format_time_short(time_t t, char *buf, size_t buf_size) {
    struct tm tm_val;
#ifdef _WIN32
    gmtime_s(&tm_val, &t);
#else
    gmtime_r(&t, &tm_val);
#endif
    strftime(buf, buf_size, "%d %b %Y %H:%M", &tm_val);
}

void format_date_short(time_t t, char *buf, size_t buf_size) {
    struct tm tm_val;
#ifdef _WIN32
    gmtime_s(&tm_val, &t);
#else
    gmtime_r(&t, &tm_val);
#endif
    strftime(buf, buf_size, "%d %b %Y", &tm_val);
}

/* ==========================================================================
 * SantaLucia (1998) Nearest-Neighbor DNA Thermodynamics
 * ========================================================================== */
static char complement_base(char b) {
    switch (b) {
        case 'A': return 'T';
        case 'T': return 'A';
        case 'G': return 'C';
        case 'C': return 'G';
        default:  return 'N';
    }
}

static void nn_step_params(char b1, char b2, double *dh, double *ds) {
    /* Unified nearest-neighbor dH (kcal/mol) and dS (cal/(mol*K)) */
    if      (b1 == 'A' && b2 == 'A') { *dh = -7.9;  *ds = -22.2; }
    else if (b1 == 'T' && b2 == 'T') { *dh = -7.9;  *ds = -22.2; }
    else if (b1 == 'A' && b2 == 'T') { *dh = -7.2;  *ds = -20.4; }
    else if (b1 == 'T' && b2 == 'A') { *dh = -7.2;  *ds = -21.3; }
    else if (b1 == 'C' && b2 == 'A') { *dh = -8.5;  *ds = -22.7; }
    else if (b1 == 'T' && b2 == 'G') { *dh = -8.5;  *ds = -22.7; }
    else if (b1 == 'G' && b2 == 'T') { *dh = -8.4;  *ds = -22.4; }
    else if (b1 == 'A' && b2 == 'C') { *dh = -8.4;  *ds = -22.4; }
    else if (b1 == 'C' && b2 == 'T') { *dh = -7.8;  *ds = -21.0; }
    else if (b1 == 'A' && b2 == 'G') { *dh = -7.8;  *ds = -21.0; }
    else if (b1 == 'G' && b2 == 'A') { *dh = -8.2;  *ds = -22.2; }
    else if (b1 == 'T' && b2 == 'C') { *dh = -8.2;  *ds = -22.2; }
    else if (b1 == 'C' && b2 == 'G') { *dh = -10.6; *ds = -27.2; }
    else if (b1 == 'G' && b2 == 'C') { *dh = -9.8;  *ds = -24.4; }
    else if (b1 == 'G' && b2 == 'G') { *dh = -8.0;  *ds = -19.9; }
    else if (b1 == 'C' && b2 == 'C') { *dh = -8.0;  *ds = -19.9; }
    else                             { *dh =  0.0;  *ds =   0.0; }
}

static double loop_entropy_penalty(int loop_len) {
    switch (loop_len) {
        case 3:  return 7.4;
        case 4:  return 7.0;
        case 5:  return 6.7;
        case 6:  return 6.4;
        case 7:  return 6.1;
        case 8:  return 5.8;
        case 9:  return 5.5;
        case 10: return 5.3;
        case 11: return 5.0;
        case 12: return 4.8;
        default: return 5.0;
    }
}

double calc_duplex_dg(const char *seq1, int pairs, double temp_k, double na_conc) {
    if (!seq1 || pairs < 2) return 0.0;

    double dH = 0.0;
    double dS = 0.0;

    /* Terminal initiation (SantaLucia 1998) */
    char terms[2] = { seq1[0], seq1[pairs - 1] };
    for (int t = 0; t < 2; ++t) {
        if (terms[t] == 'G' || terms[t] == 'C') {
            dH += 0.1;
            dS += -2.8;
        } else {
            dH += 2.3;
            dS += 4.1;
        }
    }

    /* Nearest-neighbor stack contributions */
    for (int i = 0; i < pairs - 1; ++i) {
        double step_dh = 0.0, step_ds = 0.0;
        nn_step_params(seq1[i], seq1[i + 1], &step_dh, &step_ds);
        dH += step_dh;
        dS += step_ds;
    }

    /* Salt correction on entropy: 0.368 * (N - 1) * ln([Na+]) */
    double clamped_na = na_conc < 0.001 ? 0.001 : na_conc;
    double salt_corr  = 0.368 * (double)(pairs - 1) * log(clamped_na);
    dS += salt_corr;

    double dG = dH - (temp_k * (dS / 1000.0));
    return round_2(dG);
}

HairpinResult calc_hairpin_thermodynamics(const char *seq, double temp_c, double na_conc_mm) {
    HairpinResult res;
    memset(&res, 0, sizeof(res));
    res.temperature_c = temp_c;
    res.salt_na_mm    = na_conc_mm;

    int n = seq ? (int)strlen(seq) : 0;
    if (n < 8) {
        res.delta_g = 0.0;
        res.is_stable = false;
        snprintf(res.structure_type, sizeof(res.structure_type), "unfolded");
        snprintf(res.explanation, sizeof(res.explanation),
                 "Oligonucleotide too short for hairpin formation (minimum 8 nt required).");
        return res;
    }

    double temp_k  = temp_c + 273.15;
    double na_conc = na_conc_mm / 1000.0;
    double best_dG = 0.0;
    int best_stem_len = 0;
    int best_loop_len = 0;
    int best_i = 0, best_j = 0;
    bool found = false;

    int max_stem = n / 2;
    if (max_stem > 8) max_stem = 8;

    for (int stem_len = 2; stem_len < max_stem; ++stem_len) {
        for (int i = 0; i <= n - 2 * stem_len - 3; ++i) {
            char rev_comp_left[16];
            for (int k = 0; k < stem_len; ++k) {
                rev_comp_left[k] = complement_base(seq[i + stem_len - 1 - k]);
            }

            int j_end = n - stem_len + 1;
            int j_cap = i + stem_len + 13;
            if (j_cap < j_end) j_end = j_cap;

            for (int j = i + stem_len + 3; j < j_end; ++j) {
                int loop_len = j - (i + stem_len);
                if (loop_len < 3 || loop_len > 12) continue;

                int matches = 0;
                for (int k = 0; k < stem_len; ++k) {
                    if (seq[j + k] == rev_comp_left[k]) matches++;
                }

                if (matches >= stem_len - 1 && matches >= 2) {
                    double stem_dG = calc_duplex_dg(seq + i, stem_len, temp_k, na_conc);
                    double loop_dS = loop_entropy_penalty(loop_len);
                    double loop_dG = temp_k * (loop_dS / 1000.0);
                    double total_dG = stem_dG + loop_dG;

                    if (total_dG < best_dG) {
                        best_dG       = total_dG;
                        best_stem_len = stem_len;
                        best_loop_len = loop_len;
                        best_i        = i;
                        best_j        = j;
                        found         = true;
                    }
                }
            }
        }
    }

    res.delta_g   = round_2(best_dG);
    res.is_stable = (res.delta_g < -1.5);
    snprintf(res.structure_type, sizeof(res.structure_type), "%s",
             res.delta_g < 0.0 ? "hairpin" : "linear/unfolded");

    if (found) {
        res.stem_bp   = best_stem_len;
        res.loop_size = best_loop_len;
        int copy_len  = best_j - (best_i + best_stem_len);
        if (copy_len > (int)sizeof(res.loop_seq) - 1) copy_len = (int)sizeof(res.loop_seq) - 1;
        if (copy_len > 0) {
            memcpy(res.loop_seq, seq + best_i + best_stem_len, (size_t)copy_len);
            res.loop_seq[copy_len] = '\0';
        }
    }

    if (res.is_stable) {
        snprintf(res.explanation, sizeof(res.explanation),
                 "\xCE\x94G = %.2f kcal/mol at %.1f\xC2\xB0""C, %.1f mM [Na+]. Negative \xCE\x94G indicates a thermodynamically favorable hairpin that may reduce PCR amplification efficiency.",
                 res.delta_g, temp_c, na_conc_mm);
    } else {
        snprintf(res.explanation, sizeof(res.explanation),
                 "\xCE\x94G = %.2f kcal/mol at %.1f\xC2\xB0""C, %.1f mM [Na+]. \xCE\x94G is near zero or positive, indicating that this primer remains predominantly linear and free of inhibitory hairpins under PCR annealing conditions.",
                 res.delta_g, temp_c, na_conc_mm);
    }
    return res;
}

static DimerThermoResult calc_dimer_internal(const char *s1, const char *s2, double temp_c, double na_conc_mm,
                                             double stability_threshold, const char *stable_label, const char *unstable_label) {
    DimerThermoResult res;
    memset(&res, 0, sizeof(res));
    res.temperature_c = temp_c;
    res.salt_na_mm    = na_conc_mm;

    int n1 = s1 ? (int)strlen(s1) : 0;
    int n2 = s2 ? (int)strlen(s2) : 0;
    if (n1 < 2 || n2 < 2) {
        snprintf(res.structure_type, sizeof(res.structure_type), "%s", unstable_label);
        return res;
    }

    char *r2 = (char *)malloc((size_t)n2 + 1);
    if (!r2) {
        snprintf(res.structure_type, sizeof(res.structure_type), "%s", unstable_label);
        return res;
    }
    for (int i = 0; i < n2; ++i) {
        r2[i] = complement_base(s2[n2 - 1 - i]);
    }
    r2[n2] = '\0';

    double temp_k      = temp_c + 273.15;
    double na_conc     = na_conc_mm / 1000.0;
    double best_dG     = 0.0;
    int    best_overlap = 0;

    for (int shift = -n2 + 3; shift <= n1 - 3; ++shift) {
        int s1_start = shift > 0 ? shift : 0;
        int s1_end   = n1 < (n2 + shift) ? n1 : (n2 + shift);
        int s2_start = (-shift) > 0 ? (-shift) : 0;
        int overlap_len = s1_end - s1_start;
        if (overlap_len < 2) continue;

        int curr_start = -1;
        for (int idx = 0; idx < overlap_len; ++idx) {
            if (s1[s1_start + idx] == r2[s2_start + idx]) {
                if (curr_start < 0) curr_start = idx;
            } else {
                if (curr_start >= 0) {
                    int run_len = idx - curr_start;
                    if (run_len >= 2) {
                        double dG = calc_duplex_dg(s1 + s1_start + curr_start, run_len, temp_k, na_conc) + 1.96;
                        if (dG < best_dG) {
                            best_dG = dG;
                            best_overlap = run_len;
                        }
                    }
                    curr_start = -1;
                }
            }
        }
        if (curr_start >= 0) {
            int run_len = overlap_len - curr_start;
            if (run_len >= 2) {
                double dG = calc_duplex_dg(s1 + s1_start + curr_start, run_len, temp_k, na_conc) + 1.96;
                if (dG < best_dG) {
                    best_dG = dG;
                    best_overlap = run_len;
                }
            }
        }
    }

    free(r2);
    res.delta_g    = round_2(best_dG);
    res.overlap_bp = best_overlap;
    res.is_stable  = (res.delta_g < stability_threshold);
    snprintf(res.structure_type, sizeof(res.structure_type), "%s",
             res.is_stable ? stable_label : unstable_label);
    return res;
}

DimerThermoResult calc_homodimer_thermodynamics(const char *seq, double temp_c, double na_conc_mm) {
    return calc_dimer_internal(seq, seq, temp_c, na_conc_mm, -3.0,
                               "homodimer duplex", "linear/unfolded monomer");
}

DimerThermoResult calc_heterodimer_thermodynamics(const char *s1, const char *s2, double temp_c, double na_conc_mm) {
    return calc_dimer_internal(s1, s2, temp_c, na_conc_mm, -3.5,
                               "cross-dimer duplex", "linear monomers (no cross-dimer)");
}

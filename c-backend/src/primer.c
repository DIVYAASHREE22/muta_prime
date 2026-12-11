#include "muta_backend.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static char comp_nt(char b) {
    switch (b) {
        case 'A': return 'T';
        case 'T': return 'A';
        case 'G': return 'C';
        case 'C': return 'G';
        default:  return 'N';
    }
}

double calc_gc_percent(const char *seq, int len) {
    if (!seq || len <= 0) return 0.0;
    int gc = 0;
    for (int i = 0; i < len; ++i) {
        if (seq[i] == 'G' || seq[i] == 'C') gc++;
    }
    return round_1(((double)gc / (double)len) * 100.0);
}

double calc_tm_wallace(const char *seq, int len) {
    if (!seq || len <= 0) return 0.0;
    int a = 0, t = 0, g = 0, c = 0;
    for (int i = 0; i < len; ++i) {
        if (seq[i] == 'A') a++;
        else if (seq[i] == 'T') t++;
        else if (seq[i] == 'G') g++;
        else if (seq[i] == 'C') c++;
    }
    return round_1((double)(2 * (a + t) + 4 * (g + c)));
}

double calc_self_comp(const char *seq, int len) {
    if (!seq || len <= 0) return 0.0;
    int matches = 0;
    for (int i = 0; i < len; ++i) {
        char rc = comp_nt(seq[len - 1 - i]);
        if (seq[i] == rc) matches++;
    }
    return round_1((double)matches * 0.5);
}

double calc_three_comp(const char *seq, int len) {
    if (!seq || len <= 0) return 0.0;
    int tail_len = len < 5 ? len : 5;
    const char *end3 = seq + (len - tail_len);
    int matches = 0;
    for (int i = 0; i < tail_len; ++i) {
        char rc = comp_nt(end3[tail_len - 1 - i]);
        if (end3[i] == rc) matches++;
    }
    return round_1((double)matches * 0.4);
}

static bool has_homopolymer(const char *seq, int len, char base, int run_target) {
    int run = 0;
    for (int i = 0; i < len; ++i) {
        if (seq[i] == base) {
            run++;
            if (run >= run_target) return true;
        } else {
            run = 0;
        }
    }
    return false;
}

int calc_robustness_score(const char *seq, int len, double gc, double tm, double sc, double tc, const AnalysisJob *job) {
    double score = 100.0;

    /* 1. Continuous penalty for GC% deviation from optimal 50.0% */
    score -= fabs(gc - 50.0) * 0.5;

    /* 2. Continuous penalty for Tm deviation from optimal 60.0 C */
    score -= fabs(tm - 60.0) * 1.0;

    /* 3. 3' terminal GC clamp quality (last 5 bases: 1-3 G/C is optimal) */
    int tail_len = len < 5 ? len : 5;
    const char *end5 = seq + (len - tail_len);
    int gc_clamp = 0;
    for (int i = 0; i < tail_len; ++i) {
        if (end5[i] == 'G' || end5[i] == 'C') gc_clamp++;
    }
    if (gc_clamp == 0) score -= 4.0;
    else if (gc_clamp >= 4) score -= 3.0;

    /* 4. Homopolymer penalties */
    const char bases[4] = {'A', 'T', 'G', 'C'};
    for (int b = 0; b < 4; ++b) {
        if (has_homopolymer(seq, len, bases[b], 5))      score -= 10.0;
        else if (has_homopolymer(seq, len, bases[b], 4)) score -= 6.0;
        else if (has_homopolymer(seq, len, bases[b], 3)) score -= 2.0;
    }

    /* 5. Secondary structure penalties */
    score -= sc * 1.0;
    score -= tc * 1.5;

    /* Out-of-bounds parameter violation penalties */
    if (job) {
        if (gc < job->gc_min || gc > job->gc_max) score -= 15.0;
        if (tm < job->tm_min || tm > job->tm_max) score -= 15.0;
    }

    int rounded = (int)floor(score + 0.5);
    if (rounded < 30)  rounded = 30;
    if (rounded > 100) rounded = 100;
    return rounded;
}

typedef struct {
    char   sequence[128];
    int    length;
    double gc_percent;
    double tm;
    double self_comp;
    double three_comp;
    int    robustness_score;
    int    position;
    char   strand[16];
} TempPrimer;

static int cmp_temp_primer_desc(const void *a, const void *b) {
    const TempPrimer *pa = (const TempPrimer *)a;
    const TempPrimer *pb = (const TempPrimer *)b;
    if (pb->robustness_score != pa->robustness_score) {
        return pb->robustness_score - pa->robustness_score;
    }
    return pa->position - pb->position;
}

static bool seen_contains(TempPrimer *list, size_t count, const char *strand, const char *seq) {
    for (size_t i = 0; i < count; ++i) {
        if (strcmp(list[i].strand, strand) == 0 && strcmp(list[i].sequence, seq) == 0) {
            return true;
        }
    }
    return false;
}

/* Must be called while holding storage_lock() */
int generate_primers_for_job(AnalysisJob *job) {
    DataStore *ds = storage_get();
    if (!job || !job->sequence) return 0;

    int seq_len = job->sequence_length;
    size_t cap  = 256;
    size_t cnt  = 0;
    TempPrimer *cands = (TempPrimer *)malloc(cap * sizeof(TempPrimer));
    if (!cands) return 0;

    for (int length = job->primer_len_min; length <= job->primer_len_max; ++length) {
        if (length <= 0 || length >= 127 || length > seq_len) continue;
        int step = length / 3;
        if (step < 1) step = 1;

        /* 1. Forward primers */
        for (int i = 0; i <= seq_len - length; i += step) {
            char sub[128];
            memcpy(sub, job->sequence + i, (size_t)length);
            sub[length] = '\0';

            if (seen_contains(cands, cnt, "forward", sub)) continue;

            double gc = calc_gc_percent(sub, length);
            double tm = calc_tm_wallace(sub, length);
            if (gc < job->gc_min || gc > job->gc_max) continue;
            if (tm < job->tm_min || tm > job->tm_max) continue;

            double sc = calc_self_comp(sub, length);
            double tc = calc_three_comp(sub, length);
            int    rb = calc_robustness_score(sub, length, gc, tm, sc, tc, job);

            if (cnt == cap) {
                cap *= 2;
                TempPrimer *grown = (TempPrimer *)realloc(cands, cap * sizeof(TempPrimer));
                if (!grown) { free(cands); return 0; }
                cands = grown;
            }
            TempPrimer *tp = &cands[cnt++];
            snprintf(tp->sequence, sizeof(tp->sequence), "%s", sub);
            tp->length           = length;
            tp->gc_percent       = gc;
            tp->tm               = tm;
            tp->self_comp        = sc;
            tp->three_comp       = tc;
            tp->robustness_score = rb;
            tp->position         = i;
            snprintf(tp->strand, sizeof(tp->strand), "forward");
        }

        /* 2. Reverse primers (5' -> 3' reverse complement of sense binding locus) */
        for (int j = 0; j <= seq_len - length; j += step) {
            char rev_seq[128];
            for (int k = 0; k < length; ++k) {
                rev_seq[k] = comp_nt(job->sequence[j + length - 1 - k]);
            }
            rev_seq[length] = '\0';

            if (seen_contains(cands, cnt, "reverse", rev_seq)) continue;

            double gc = calc_gc_percent(rev_seq, length);
            double tm = calc_tm_wallace(rev_seq, length);
            if (gc < job->gc_min || gc > job->gc_max) continue;
            if (tm < job->tm_min || tm > job->tm_max) continue;

            double sc = calc_self_comp(rev_seq, length);
            double tc = calc_three_comp(rev_seq, length);
            int    rb = calc_robustness_score(rev_seq, length, gc, tm, sc, tc, job);

            if (cnt == cap) {
                cap *= 2;
                TempPrimer *grown = (TempPrimer *)realloc(cands, cap * sizeof(TempPrimer));
                if (!grown) { free(cands); return 0; }
                cands = grown;
            }
            TempPrimer *tp = &cands[cnt++];
            snprintf(tp->sequence, sizeof(tp->sequence), "%s", rev_seq);
            tp->length           = length;
            tp->gc_percent       = gc;
            tp->tm               = tm;
            tp->self_comp        = sc;
            tp->three_comp       = tc;
            tp->robustness_score = rb;
            tp->position         = j;
            snprintf(tp->strand, sizeof(tp->strand), "reverse");
        }
    }

    qsort(cands, cnt, sizeof(TempPrimer), cmp_temp_primer_desc);

    int inserted = 0;
    time_t now = time(NULL);
    for (size_t i = 0; i < cnt; ++i) {
        if (ds->primer_count >= MAX_PRIMERS) break;
        Primer *p = &ds->primers[ds->primer_count++];
        p->id               = ds->next_primer_id++;
        p->job_id           = job->id;
        p->user_id          = job->user_id;
        snprintf(p->sequence, sizeof(p->sequence), "%s", cands[i].sequence);
        p->length           = cands[i].length;
        p->gc_percent       = cands[i].gc_percent;
        p->tm               = cands[i].tm;
        p->self_comp        = cands[i].self_comp;
        p->three_comp       = cands[i].three_comp;
        p->robustness_score = cands[i].robustness_score;
        p->position         = cands[i].position;
        snprintf(p->strand, sizeof(p->strand), "%s", cands[i].strand);
        p->created_at       = now;
        inserted++;
    }

    free(cands);
    return inserted;
}


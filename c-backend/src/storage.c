#include "muta_backend.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <windows.h>
#include <direct.h>
#define mkdir_p(p) _mkdir(p)
static CRITICAL_SECTION g_store_cs;
static bool g_cs_init = false;
#else
#include <pthread.h>
#include <sys/stat.h>
#define mkdir_p(p) mkdir(p, 0755)
static pthread_mutex_t g_store_mutex = PTHREAD_MUTEX_INITIALIZER;
#endif

static DataStore g_store;

DataStore *storage_get(void) {
    return &g_store;
}

void storage_lock(void) {
#ifdef _WIN32
    if (g_cs_init) EnterCriticalSection(&g_store_cs);
#else
    pthread_mutex_lock(&g_store_mutex);
#endif
}

void storage_unlock(void) {
#ifdef _WIN32
    if (g_cs_init) LeaveCriticalSection(&g_store_cs);
#else
    pthread_mutex_unlock(&g_store_mutex);
#endif
}

/* Escape tabs/newlines/backslashes for safe single-line TSV persistence */
static void write_escaped(FILE *f, const char *s) {
    if (!s) return;
    for (const char *p = s; *p; ++p) {
        if (*p == '\\')      fputs("\\\\", f);
        else if (*p == '\t') fputs("\\t", f);
        else if (*p == '\n') fputs("\\n", f);
        else if (*p == '\r') fputs("\\r", f);
        else                 fputc(*p, f);
    }
}

static void unescape_inplace(char *s) {
    if (!s) return;
    char *r = s, *w = s;
    while (*r) {
        if (*r == '\\' && r[1]) {
            r++;
            if (*r == 't')      *w++ = '\t';
            else if (*r == 'n') *w++ = '\n';
            else if (*r == 'r') *w++ = '\r';
            else                *w++ = *r;
            r++;
        } else {
            *w++ = *r++;
        }
    }
    *w = '\0';
}

/* Split a line on '\t' into up to max_cols pointers (modifies line in-place) */
static int split_tsv(char *line, char **cols, int max_cols) {
    size_t len = strlen(line);
    while (len > 0 && (line[len - 1] == '\n' || line[len - 1] == '\r')) {
        line[--len] = '\0';
    }
    int count = 0;
    char *p = line;
    cols[count++] = p;
    while (*p && count < max_cols) {
        if (*p == '\t') {
            *p = '\0';
            cols[count++] = p + 1;
        }
        p++;
    }
    return count;
}

static char *read_line_dyn(FILE *f) {
    size_t cap = 512;
    size_t len = 0;
    char *buf = (char *)malloc(cap);
    if (!buf) return NULL;
    int c;
    while ((c = fgetc(f)) != EOF) {
        if (len + 2 >= cap) {
            cap *= 2;
            char *grown = (char *)realloc(buf, cap);
            if (!grown) { free(buf); return NULL; }
            buf = grown;
        }
        buf[len++] = (char)c;
        if (c == '\n') break;
    }
    if (len == 0 && c == EOF) {
        free(buf);
        return NULL;
    }
    buf[len] = '\0';
    return buf;
}

static void build_path(char *out, size_t out_size, const char *dir, const char *file) {
    snprintf(out, out_size, "%s/%s", dir, file);
}

static void save_users(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "users.tsv");
    FILE *f = fopen(path, "w");
    if (!f) return;
    for (size_t i = 0; i < g_store.user_count; ++i) {
        User *u = &g_store.users[i];
        fprintf(f, "%d\t", u->id);
        write_escaped(f, u->name);          fputc('\t', f);
        write_escaped(f, u->email);         fputc('\t', f);
        write_escaped(f, u->password_hash); fputc('\t', f);
        write_escaped(f, u->organization);  fputc('\t', f);
        write_escaped(f, u->role);          fputc('\t', f);
        fprintf(f, "%lld\n", (long long)u->created_at);
    }
    fclose(f);
}

static void save_sessions(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "sessions.tsv");
    FILE *f = fopen(path, "w");
    if (!f) return;
    for (size_t i = 0; i < g_store.session_count; ++i) {
        ActiveSession *s = &g_store.sessions[i];
        fprintf(f, "%d\t", s->id);
        write_escaped(f, s->email);
        fprintf(f, "\t%lld\n", (long long)s->login_at);
    }
    fclose(f);
}

static void save_jobs(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "jobs.tsv");
    FILE *f = fopen(path, "w");
    if (!f) return;
    for (size_t i = 0; i < g_store.job_count; ++i) {
        AnalysisJob *j = &g_store.jobs[i];
        fprintf(f, "%d\t%d\t", j->id, j->user_id);
        write_escaped(f, j->name);     fputc('\t', f);
        write_escaped(f, j->sequence); fputc('\t', f);
        fprintf(f, "%d\t%d\t%d\t%.4f\t%.4f\t%.4f\t%.4f\t%.4f\t%.4f\t",
                j->sequence_length, j->primer_len_min, j->primer_len_max,
                j->gc_min, j->gc_max, j->tm_min, j->tm_max,
                j->max_self_comp, j->max_three_comp);
        write_escaped(f, j->status);
        fprintf(f, "\t%lld\n", (long long)j->created_at);
    }
    fclose(f);
}

static void save_primers(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "primers.tsv");
    FILE *f = fopen(path, "w");
    if (!f) return;
    for (size_t i = 0; i < g_store.primer_count; ++i) {
        Primer *p = &g_store.primers[i];
        fprintf(f, "%d\t%d\t%d\t", p->id, p->job_id, p->user_id);
        write_escaped(f, p->sequence);
        fprintf(f, "\t%d\t%.2f\t%.2f\t%.2f\t%.2f\t%d\t%d\t",
                p->length, p->gc_percent, p->tm, p->self_comp, p->three_comp,
                p->robustness_score, p->position);
        write_escaped(f, p->strand);
        fprintf(f, "\t%lld\n", (long long)p->created_at);
    }
    fclose(f);
}

static void save_mutations(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "mutations.tsv");
    FILE *f = fopen(path, "w");
    if (!f) return;
    for (size_t i = 0; i < g_store.mutation_count; ++i) {
        MutationSimulation *m = &g_store.mutations[i];
        fprintf(f, "%d\t%d\t%d\t", m->id, m->job_id, m->user_id);
        write_escaped(f, m->mutation_type);
        fprintf(f, "\t%.4f\t%d\t%.4f\t%.4f\t%.4f\t%.4f\t",
                m->frequency, m->num_simulations,
                m->binding_conserved, m->binding_reduced,
                m->binding_lost, m->population_coverage);
        write_escaped(f, m->ai_insight ? m->ai_insight : "");
        fprintf(f, "\t%lld\n", (long long)m->created_at);
    }
    fclose(f);

    build_path(path, sizeof(path), g_store.data_dir, "mut_details.tsv");
    f = fopen(path, "w");
    if (!f) return;
    for (size_t i = 0; i < g_store.mut_detail_count; ++i) {
        MutationDetail *d = &g_store.mut_details[i];
        fprintf(f, "%d\t%d\t%d\t", d->id, d->simulation_id, d->position);
        write_escaped(f, d->original_base); fputc('\t', f);
        write_escaped(f, d->mutated_base);  fputc('\t', f);
        write_escaped(f, d->mutation_type); fputc('\t', f);
        write_escaped(f, d->effect);        fputc('\t', f);
        write_escaped(f, d->impact);
        fprintf(f, "\t%d\n", d->score);
    }
    fclose(f);
}

static void save_dimers(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "dimers.tsv");
    FILE *f = fopen(path, "w");
    if (!f) return;
    for (size_t i = 0; i < g_store.dimer_count; ++i) {
        DimerResult *d = &g_store.dimers[i];
        fprintf(f, "%d\t%d\t%d\t%.4f\t%d\t%d\t",
                d->id, d->job_id, d->primer_id, d->delta_g,
                d->complementarity, d->stability_score);
        write_escaped(f, d->risk_level); fputc('\t', f);
        write_escaped(f, d->ai_analysis ? d->ai_analysis : "");
        fprintf(f, "\t%lld\n", (long long)d->created_at);
    }
    fclose(f);
}

void storage_save_all_locked(void) {
    save_users();
    save_sessions();
    save_jobs();
    save_primers();
    save_mutations();
    save_dimers();
}

static void load_users(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "users.tsv");
    FILE *f = fopen(path, "r");
    if (!f) return;
    char *line;
    while ((line = read_line_dyn(f)) != NULL && g_store.user_count < MAX_USERS) {
        char *cols[8];
        if (split_tsv(line, cols, 8) >= 7) {
            User *u = &g_store.users[g_store.user_count++];
            memset(u, 0, sizeof(*u));
            u->id = atoi(cols[0]);
            unescape_inplace(cols[1]); snprintf(u->name, sizeof(u->name), "%s", cols[1]);
            unescape_inplace(cols[2]); snprintf(u->email, sizeof(u->email), "%s", cols[2]);
            unescape_inplace(cols[3]); snprintf(u->password_hash, sizeof(u->password_hash), "%s", cols[3]);
            unescape_inplace(cols[4]); snprintf(u->organization, sizeof(u->organization), "%s", cols[4]);
            unescape_inplace(cols[5]); snprintf(u->role, sizeof(u->role), "%s", cols[5]);
            u->created_at = (time_t)atoll(cols[6]);
            if (u->id >= g_store.next_user_id) g_store.next_user_id = u->id + 1;
        }
        free(line);
    }
    fclose(f);
}

static void load_sessions(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "sessions.tsv");
    FILE *f = fopen(path, "r");
    if (!f) return;
    char *line;
    while ((line = read_line_dyn(f)) != NULL && g_store.session_count < MAX_SESSIONS) {
        char *cols[4];
        if (split_tsv(line, cols, 4) >= 3) {
            ActiveSession *s = &g_store.sessions[g_store.session_count++];
            s->id = atoi(cols[0]);
            unescape_inplace(cols[1]); snprintf(s->email, sizeof(s->email), "%s", cols[1]);
            s->login_at = (time_t)atoll(cols[2]);
            if (s->id >= g_store.next_session_id) g_store.next_session_id = s->id + 1;
        }
        free(line);
    }
    fclose(f);
}

static void load_jobs(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "jobs.tsv");
    FILE *f = fopen(path, "r");
    if (!f) return;
    char *line;
    while ((line = read_line_dyn(f)) != NULL && g_store.job_count < MAX_JOBS) {
        char *cols[16];
        if (split_tsv(line, cols, 16) >= 15) {
            AnalysisJob *j = &g_store.jobs[g_store.job_count++];
            memset(j, 0, sizeof(*j));
            j->id              = atoi(cols[0]);
            j->user_id         = atoi(cols[1]);
            unescape_inplace(cols[2]); snprintf(j->name, sizeof(j->name), "%s", cols[2]);
            unescape_inplace(cols[3]); j->sequence = strdup(cols[3]);
            j->sequence_length = atoi(cols[4]);
            j->primer_len_min  = atoi(cols[5]);
            j->primer_len_max  = atoi(cols[6]);
            j->gc_min          = atof(cols[7]);
            j->gc_max          = atof(cols[8]);
            j->tm_min          = atof(cols[9]);
            j->tm_max          = atof(cols[10]);
            j->max_self_comp   = atof(cols[11]);
            j->max_three_comp  = atof(cols[12]);
            unescape_inplace(cols[13]); snprintf(j->status, sizeof(j->status), "%s", cols[13]);
            j->created_at      = (time_t)atoll(cols[14]);
            if (j->id >= g_store.next_job_id) g_store.next_job_id = j->id + 1;
        }
        free(line);
    }
    fclose(f);
}

static void load_primers(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "primers.tsv");
    FILE *f = fopen(path, "r");
    if (!f) return;
    char *line;
    while ((line = read_line_dyn(f)) != NULL && g_store.primer_count < MAX_PRIMERS) {
        char *cols[14];
        if (split_tsv(line, cols, 14) >= 13) {
            Primer *p = &g_store.primers[g_store.primer_count++];
            memset(p, 0, sizeof(*p));
            p->id               = atoi(cols[0]);
            p->job_id           = atoi(cols[1]);
            p->user_id          = atoi(cols[2]);
            unescape_inplace(cols[3]); snprintf(p->sequence, sizeof(p->sequence), "%s", cols[3]);
            p->length           = atoi(cols[4]);
            p->gc_percent       = atof(cols[5]);
            p->tm               = atof(cols[6]);
            p->self_comp        = atof(cols[7]);
            p->three_comp       = atof(cols[8]);
            p->robustness_score = atoi(cols[9]);
            p->position         = atoi(cols[10]);
            unescape_inplace(cols[11]); snprintf(p->strand, sizeof(p->strand), "%s", cols[11]);
            p->created_at       = (time_t)atoll(cols[12]);
            if (p->id >= g_store.next_primer_id) g_store.next_primer_id = p->id + 1;
        }
        free(line);
    }
    fclose(f);
}

static void load_mutations(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "mutations.tsv");
    FILE *f = fopen(path, "r");
    if (f) {
        char *line;
        while ((line = read_line_dyn(f)) != NULL && g_store.mutation_count < MAX_MUTATIONS) {
            char *cols[13];
            if (split_tsv(line, cols, 13) >= 12) {
                MutationSimulation *m = &g_store.mutations[g_store.mutation_count++];
                memset(m, 0, sizeof(*m));
                m->id                  = atoi(cols[0]);
                m->job_id              = atoi(cols[1]);
                m->user_id             = atoi(cols[2]);
                unescape_inplace(cols[3]); snprintf(m->mutation_type, sizeof(m->mutation_type), "%s", cols[3]);
                m->frequency           = atof(cols[4]);
                m->num_simulations     = atoi(cols[5]);
                m->binding_conserved   = atof(cols[6]);
                m->binding_reduced     = atof(cols[7]);
                m->binding_lost        = atof(cols[8]);
                m->population_coverage = atof(cols[9]);
                unescape_inplace(cols[10]); m->ai_insight = strdup(cols[10]);
                m->created_at          = (time_t)atoll(cols[11]);
                if (m->id >= g_store.next_mutation_id) g_store.next_mutation_id = m->id + 1;
            }
            free(line);
        }
        fclose(f);
    }

    build_path(path, sizeof(path), g_store.data_dir, "mut_details.tsv");
    f = fopen(path, "r");
    if (f) {
        char *line;
        while ((line = read_line_dyn(f)) != NULL && g_store.mut_detail_count < MAX_MUT_DETAILS) {
            char *cols[10];
            if (split_tsv(line, cols, 10) >= 9) {
                MutationDetail *d = &g_store.mut_details[g_store.mut_detail_count++];
                memset(d, 0, sizeof(*d));
                d->id            = atoi(cols[0]);
                d->simulation_id = atoi(cols[1]);
                d->position      = atoi(cols[2]);
                unescape_inplace(cols[3]); snprintf(d->original_base, sizeof(d->original_base), "%s", cols[3]);
                unescape_inplace(cols[4]); snprintf(d->mutated_base, sizeof(d->mutated_base), "%s", cols[4]);
                unescape_inplace(cols[5]); snprintf(d->mutation_type, sizeof(d->mutation_type), "%s", cols[5]);
                unescape_inplace(cols[6]); snprintf(d->effect, sizeof(d->effect), "%s", cols[6]);
                unescape_inplace(cols[7]); snprintf(d->impact, sizeof(d->impact), "%s", cols[7]);
                d->score         = atoi(cols[8]);
                if (d->id >= g_store.next_mut_detail_id) g_store.next_mut_detail_id = d->id + 1;
            }
            free(line);
        }
        fclose(f);
    }
}

static void load_dimers(void) {
    char path[600];
    build_path(path, sizeof(path), g_store.data_dir, "dimers.tsv");
    FILE *f = fopen(path, "r");
    if (!f) return;
    char *line;
    while ((line = read_line_dyn(f)) != NULL && g_store.dimer_count < MAX_DIMERS) {
        char *cols[10];
        if (split_tsv(line, cols, 10) >= 9) {
            DimerResult *d = &g_store.dimers[g_store.dimer_count++];
            memset(d, 0, sizeof(*d));
            d->id              = atoi(cols[0]);
            d->job_id          = atoi(cols[1]);
            d->primer_id       = atoi(cols[2]);
            d->delta_g         = atof(cols[3]);
            d->complementarity = atoi(cols[4]);
            d->stability_score = atoi(cols[5]);
            unescape_inplace(cols[6]); snprintf(d->risk_level, sizeof(d->risk_level), "%s", cols[6]);
            unescape_inplace(cols[7]); d->ai_analysis = strdup(cols[7]);
            d->created_at      = (time_t)atoll(cols[8]);
            if (d->id >= g_store.next_dimer_id) g_store.next_dimer_id = d->id + 1;
        }
        free(line);
    }
    fclose(f);
}

bool storage_init(const char *data_dir) {
#ifdef _WIN32
    if (!g_cs_init) {
        InitializeCriticalSection(&g_store_cs);
        g_cs_init = true;
    }
#endif
    memset(&g_store, 0, sizeof(g_store));
    snprintf(g_store.data_dir, sizeof(g_store.data_dir), "%s", data_dir ? data_dir : "data");
    mkdir_p(g_store.data_dir);

    g_store.users       = (User *)calloc(MAX_USERS, sizeof(User));
    g_store.sessions    = (ActiveSession *)calloc(MAX_SESSIONS, sizeof(ActiveSession));
    g_store.jobs        = (AnalysisJob *)calloc(MAX_JOBS, sizeof(AnalysisJob));
    g_store.primers     = (Primer *)calloc(MAX_PRIMERS, sizeof(Primer));
    g_store.mutations   = (MutationSimulation *)calloc(MAX_MUTATIONS, sizeof(MutationSimulation));
    g_store.mut_details = (MutationDetail *)calloc(MAX_MUT_DETAILS, sizeof(MutationDetail));
    g_store.dimers      = (DimerResult *)calloc(MAX_DIMERS, sizeof(DimerResult));

    if (!g_store.users || !g_store.sessions || !g_store.jobs || !g_store.primers ||
        !g_store.mutations || !g_store.mut_details || !g_store.dimers) {
        return false;
    }

    g_store.next_user_id       = 1;
    g_store.next_session_id    = 1;
    g_store.next_job_id        = 1;
    g_store.next_primer_id     = 1;
    g_store.next_mutation_id   = 1;
    g_store.next_mut_detail_id = 1;
    g_store.next_dimer_id      = 1;

    load_users();
    load_sessions();
    load_jobs();
    load_primers();
    load_mutations();
    load_dimers();

    /* Seed default test scientist account if database is fresh */
    if (!db_find_user_by_email("test_scientist@lab.org")) {
        User *u = &g_store.users[g_store.user_count++];
        memset(u, 0, sizeof(*u));
        u->id = g_store.next_user_id++;
        snprintf(u->name, sizeof(u->name), "Test Scientist");
        snprintf(u->email, sizeof(u->email), "test_scientist@lab.org");
        hash_password("password123", u->password_hash, sizeof(u->password_hash));
        snprintf(u->organization, sizeof(u->organization), "Muta-Primer Research Lab");
        snprintf(u->role, sizeof(u->role), "Research Scientist");
        u->created_at = time(NULL);
        save_users();
    }

    return true;
}

void storage_shutdown(void) {
    storage_lock();
    storage_save_all_locked();
    for (size_t i = 0; i < g_store.job_count; ++i) free(g_store.jobs[i].sequence);
    for (size_t i = 0; i < g_store.mutation_count; ++i) free(g_store.mutations[i].ai_insight);
    for (size_t i = 0; i < g_store.dimer_count; ++i) free(g_store.dimers[i].ai_analysis);
    free(g_store.users);
    free(g_store.sessions);
    free(g_store.jobs);
    free(g_store.primers);
    free(g_store.mutations);
    free(g_store.mut_details);
    free(g_store.dimers);
    memset(&g_store, 0, sizeof(g_store));
    storage_unlock();
}

User *db_find_user_by_id(int id) {
    for (size_t i = 0; i < g_store.user_count; ++i) {
        if (g_store.users[i].id == id) return &g_store.users[i];
    }
    return NULL;
}

User *db_find_user_by_email(const char *email) {
    if (!email) return NULL;
    char low[256];
    str_to_lower(email, low, sizeof(low));
    for (size_t i = 0; i < g_store.user_count; ++i) {
        if (strcmp(g_store.users[i].email, low) == 0) return &g_store.users[i];
    }
    return NULL;
}

User *db_find_user_by_name(const char *name) {
    if (!name) return NULL;
    for (size_t i = 0; i < g_store.user_count; ++i) {
        if (strcmp(g_store.users[i].name, name) == 0) return &g_store.users[i];
    }
    return NULL;
}

AnalysisJob *db_find_job_by_id(int job_id) {
    for (size_t i = 0; i < g_store.job_count; ++i) {
        if (g_store.jobs[i].id == job_id) return &g_store.jobs[i];
    }
    return NULL;
}

Primer *db_find_primer_by_id(int primer_id) {
    for (size_t i = 0; i < g_store.primer_count; ++i) {
        if (g_store.primers[i].id == primer_id) return &g_store.primers[i];
    }
    return NULL;
}


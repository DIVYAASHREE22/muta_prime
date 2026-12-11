#ifndef MUTA_BACKEND_H
#define MUTA_BACKEND_H

#include <stddef.h>
#include <stdint.h>
#include <stdbool.h>
#include <time.h>

#define MUTA_BACKEND_VERSION "2.4.0-C"
#define MAX_USERS            1024
#define MAX_SESSIONS         1024
#define MAX_JOBS             2048
#define MAX_PRIMERS          65536
#define MAX_MUTATIONS        4096
#define MAX_MUT_DETAILS      16384
#define MAX_DIMERS           8192

#define DEFAULT_GOOGLE_CLIENT_ID "1046570430011-k6d1agdh6mdtml3khfnptqn39akjb18s.apps.googleusercontent.com"

/* --------------------------------------------------------------------------
 * Dynamic String Builder
 * -------------------------------------------------------------------------- */
typedef struct {
    char  *data;
    size_t len;
    size_t cap;
} StrBuf;

void sb_init(StrBuf *sb);
void sb_free(StrBuf *sb);
bool sb_append(StrBuf *sb, const char *s);
bool sb_append_n(StrBuf *sb, const char *s, size_t n);
bool sb_appendf(StrBuf *sb, const char *fmt, ...);
bool sb_append_json_str(StrBuf *sb, const char *s);

/* --------------------------------------------------------------------------
 * Lightweight JSON AST
 * -------------------------------------------------------------------------- */
typedef enum {
    JSON_NULL = 0,
    JSON_BOOL,
    JSON_NUMBER,
    JSON_STRING,
    JSON_ARRAY,
    JSON_OBJECT
} JsonType;

typedef struct JsonValue JsonValue;

typedef struct {
    char      *key;
    JsonValue *value;
} JsonEntry;

struct JsonValue {
    JsonType type;
    union {
        bool   bool_val;
        double num_val;
        char  *str_val;
        struct {
            JsonValue **items;
            size_t      count;
        } array_val;
        struct {
            JsonEntry *entries;
            size_t     count;
        } object_val;
    } u;
};

JsonValue       *json_parse(const char *input);
void             json_free(JsonValue *val);
const JsonValue *json_obj_get(const JsonValue *obj, const char *key);
const char      *json_get_str(const JsonValue *obj, const char *key, const char *fallback);
double           json_get_num(const JsonValue *obj, const char *key, double fallback);
int              json_get_int(const JsonValue *obj, const char *key, int fallback);
bool             json_has_key(const JsonValue *obj, const char *key);

/* --------------------------------------------------------------------------
 * SHA-256 & Salted Password Hashing
 * -------------------------------------------------------------------------- */
void sha256_hash(const uint8_t *data, size_t len, uint8_t out_hash[32]);
void hash_password(const char *password, char *out_buf, size_t out_size);
bool verify_password(const char *password, const char *stored_hash);

/* --------------------------------------------------------------------------
 * Domain Data Models (mirrors SQLAlchemy models in muta_prime_app.py)
 * -------------------------------------------------------------------------- */
typedef struct {
    int    id;
    char   name[256];
    char   email[256];
    char   password_hash[160];
    char   organization[256];
    char   role[128];
    time_t created_at;
} User;

typedef struct {
    int    id;
    char   email[256];
    time_t login_at;
} ActiveSession;

typedef struct {
    int    id;
    int    user_id;
    char   name[256];
    char  *sequence;
    int    sequence_length;
    int    primer_len_min;
    int    primer_len_max;
    double gc_min;
    double gc_max;
    double tm_min;
    double tm_max;
    double max_self_comp;
    double max_three_comp;
    char   status[32];
    time_t created_at;
} AnalysisJob;

typedef struct {
    int    id;
    int    job_id;
    int    user_id;
    char   sequence[128];
    int    length;
    double gc_percent;
    double tm;
    double self_comp;
    double three_comp;
    int    robustness_score;
    int    position;
    char   strand[16];
    time_t created_at;
} Primer;

typedef struct {
    int    id;
    int    job_id;
    int    user_id;
    char   mutation_type[64];
    double frequency;
    int    num_simulations;
    double binding_conserved;
    double binding_reduced;
    double binding_lost;
    double population_coverage;
    char  *ai_insight;
    time_t created_at;
} MutationSimulation;

typedef struct {
    int  id;
    int  simulation_id;
    int  position;
    char original_base[8];
    char mutated_base[8];
    char mutation_type[64];
    char effect[128];
    char impact[32];
    int  score;
} MutationDetail;

typedef struct {
    int    id;
    int    job_id;
    int    primer_id;
    double delta_g;
    int    complementarity;
    int    stability_score;
    char   risk_level[32];
    char  *ai_analysis;
    time_t created_at;
} DimerResult;

/* --------------------------------------------------------------------------
 * Persistent Storage API (Thread-safe via internal mutex)
 * -------------------------------------------------------------------------- */
bool storage_init(const char *data_dir);
void storage_shutdown(void);
void storage_lock(void);
void storage_unlock(void);
void storage_save_all_locked(void);

/* Exposed storage tables (access only while holding storage_lock) */
typedef struct {
    User               *users;
    size_t              user_count;
    int                 next_user_id;

    ActiveSession      *sessions;
    size_t              session_count;
    int                 next_session_id;

    AnalysisJob        *jobs;
    size_t              job_count;
    int                 next_job_id;

    Primer             *primers;
    size_t              primer_count;
    int                 next_primer_id;

    MutationSimulation *mutations;
    size_t              mutation_count;
    int                 next_mutation_id;

    MutationDetail     *mut_details;
    size_t              mut_detail_count;
    int                 next_mut_detail_id;

    DimerResult        *dimers;
    size_t              dimer_count;
    int                 next_dimer_id;

    char                data_dir[512];
} DataStore;

DataStore *storage_get(void);

/* Helper lookups (call while holding storage_lock) */
User        *db_find_user_by_id(int id);
User        *db_find_user_by_email(const char *email);
User        *db_find_user_by_name(const char *name);
AnalysisJob *db_find_job_by_id(int job_id);
Primer      *db_find_primer_by_id(int primer_id);

/* --------------------------------------------------------------------------
 * Primer Design & Robustness Engine
 * -------------------------------------------------------------------------- */
double calc_gc_percent(const char *seq, int len);
double calc_tm_wallace(const char *seq, int len);
double calc_self_comp(const char *seq, int len);
double calc_three_comp(const char *seq, int len);
int    calc_robustness_score(const char *seq, int len, double gc, double tm, double sc, double tc, const AnalysisJob *job);
int    generate_primers_for_job(AnalysisJob *job);

/* --------------------------------------------------------------------------
 * SantaLucia (1998) Thermodynamics Engine
 * -------------------------------------------------------------------------- */
typedef struct {
    double delta_g;
    bool   is_stable;
    char   structure_type[64];
    int    stem_bp;
    int    loop_size;
    char   loop_seq[32];
    double temperature_c;
    double salt_na_mm;
    char   explanation[512];
} HairpinResult;

typedef struct {
    double delta_g;
    int    overlap_bp;
    bool   is_stable;
    char   structure_type[64];
    double temperature_c;
    double salt_na_mm;
} DimerThermoResult;

double        calc_duplex_dg(const char *seq1, int pairs, double temp_k, double na_conc);
HairpinResult calc_hairpin_thermodynamics(const char *seq, double temp_c, double na_conc_mm);
DimerThermoResult calc_homodimer_thermodynamics(const char *seq, double temp_c, double na_conc_mm);
DimerThermoResult calc_heterodimer_thermodynamics(const char *s1, const char *s2, double temp_c, double na_conc_mm);

/* --------------------------------------------------------------------------
 * HTTP Request / Response & Router
 * -------------------------------------------------------------------------- */
typedef struct {
    char  method[16];
    char  path[512];
    char  query[512];
    char  accept[256];
    char *body;
    size_t body_len;
} HttpRequest;

typedef struct {
    int    status_code;
    char   content_type[64];
    StrBuf body;
} HttpResponse;

void handle_http_request(const HttpRequest *req, HttpResponse *res, const char *google_client_id);
int  run_http_server(int port, const char *google_client_id);

/* String / Time Helpers */
void   str_to_lower(const char *src, char *dst, size_t dst_size);
void   str_to_upper_trimmed(const char *src, char *dst, size_t dst_size);
char  *str_trim_upper_alloc(const char *src);
void   format_time_short(time_t t, char *buf, size_t buf_size);
void   format_date_short(time_t t, char *buf, size_t buf_size);
double round_1(double v);
double round_2(double v);

#endif /* MUTA_BACKEND_H */


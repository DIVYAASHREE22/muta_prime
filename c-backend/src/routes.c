#include "muta_backend.h"
#include <ctype.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <windows.h>
#include <winhttp.h>
#endif

static void set_json_error(HttpResponse *res, int status, const char *msg) {
    res->status_code = status;
    snprintf(res->content_type, sizeof(res->content_type), "application/json; charset=utf-8");
    sb_append(&res->body, "{\"error\":");
    sb_append_json_str(&res->body, msg);
    sb_append(&res->body, "}");
}

static void set_json_ok(HttpResponse *res, int status) {
    res->status_code = status;
    snprintf(res->content_type, sizeof(res->content_type), "application/json; charset=utf-8");
}

static int get_query_int(const char *query, const char *key, int fallback) {
    if (!query || !key) return fallback;
    size_t klen = strlen(key);
    const char *p = query;
    while (*p) {
        if (strncmp(p, key, klen) == 0 && p[klen] == '=') {
            return atoi(p + klen + 1);
        }
        const char *amp = strchr(p, '&');
        if (!amp) break;
        p = amp + 1;
    }
    return fallback;
}

static bool parse_int_strict(const char *s, int *out) {
    if (!s || !*s) return false;
    char *end = NULL;
    long v = strtol(s, &end, 10);
    if (end == s || *end != '\0') return false;
    *out = (int)v;
    return true;
}

static bool verify_google_token_http(const char *token, char **out_body) {
#ifdef _WIN32
    *out_body = NULL;
    HINTERNET hSession = WinHttpOpen(L"MutaPrimer-C-Backend/2.4",
                                     WINHTTP_ACCESS_TYPE_DEFAULT_PROXY,
                                     WINHTTP_NO_PROXY_NAME,
                                     WINHTTP_NO_PROXY_BYPASS, 0);
    if (!hSession) return false;

    HINTERNET hConnect = WinHttpConnect(hSession, L"oauth2.googleapis.com", INTERNET_DEFAULT_HTTPS_PORT, 0);
    if (!hConnect) { WinHttpCloseHandle(hSession); return false; }

    size_t tok_len = strlen(token);
    size_t path_len = tok_len + 32;
    wchar_t *wpath = (wchar_t *)malloc(path_len * sizeof(wchar_t));
    if (!wpath) { WinHttpCloseHandle(hConnect); WinHttpCloseHandle(hSession); return false; }

    swprintf(wpath, path_len, L"/tokeninfo?id_token=");
    size_t prefix_len = wcslen(wpath);
    for (size_t i = 0; i <= tok_len; ++i) {
        wpath[prefix_len + i] = (wchar_t)(unsigned char)token[i];
    }

    HINTERNET hRequest = WinHttpOpenRequest(hConnect, L"GET", wpath, NULL,
                                            WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES,
                                            WINHTTP_FLAG_SECURE);
    free(wpath);
    if (!hRequest) { WinHttpCloseHandle(hConnect); WinHttpCloseHandle(hSession); return false; }

    WinHttpSetTimeouts(hRequest, 4000, 4000, 4000, 4000);
    BOOL ok = WinHttpSendRequest(hRequest, WINHTTP_NO_ADDITIONAL_HEADERS, 0, WINHTTP_NO_REQUEST_DATA, 0, 0, 0);
    if (ok) ok = WinHttpReceiveResponse(hRequest, NULL);

    DWORD status_code = 0;
    DWORD sc_size = sizeof(status_code);
    if (ok) {
        WinHttpQueryHeaders(hRequest, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
                            WINHTTP_HEADER_NAME_BY_INDEX, &status_code, &sc_size, WINHTTP_NO_HEADER_INDEX);
    }

    StrBuf sb;
    sb_init(&sb);
    if (ok && status_code == 200) {
        DWORD avail = 0;
        while (WinHttpQueryDataAvailable(hRequest, &avail) && avail > 0) {
            char *tmp = (char *)malloc(avail + 1);
            if (!tmp) break;
            DWORD read_bytes = 0;
            if (WinHttpReadData(hRequest, tmp, avail, &read_bytes) && read_bytes > 0) {
                sb_append_n(&sb, tmp, read_bytes);
            }
            free(tmp);
        }
        *out_body = sb.data;
    } else {
        sb_free(&sb);
    }

    WinHttpCloseHandle(hRequest);
    WinHttpCloseHandle(hConnect);
    WinHttpCloseHandle(hSession);
    return (ok && status_code == 200 && *out_body != NULL);
#else
    (void)token;
    *out_body = NULL;
    return false;
#endif
}

static void append_user_json(StrBuf *sb, const User *u) {
    sb_append(sb, "{\"id\":");
    sb_appendf(sb, "%d", u->id);
    sb_append(sb, ",\"name\":");         sb_append_json_str(sb, u->name);
    sb_append(sb, ",\"email\":");        sb_append_json_str(sb, u->email);
    sb_append(sb, ",\"organization\":"); sb_append_json_str(sb, u->organization);
    sb_append(sb, ",\"role\":");         sb_append_json_str(sb, u->role);
    sb_append(sb, "}");
}

/* --------------------------------------------------------------------------
 * Route Handlers
 * -------------------------------------------------------------------------- */

static void route_index(const HttpRequest *req, HttpResponse *res) {
    if (strstr(req->accept, "text/html") != NULL) {
        res->status_code = 200;
        snprintf(res->content_type, sizeof(res->content_type), "text/html; charset=utf-8");
        sb_append(res->body.data ? &res->body : &res->body,
            "<!DOCTYPE html><html><head><meta charset=\"utf-8\">"
            "<title>Muta-Primer C Backend API</title>"
            "<style>"
            "body{background:#0B111E;color:#FFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"
            "display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}"
            ".card{background:#131B2E;border:1px solid #1F2D47;border-radius:14px;padding:36px 44px;text-align:center;"
            "max-width:520px;box-shadow:0 10px 25px rgba(0,0,0,.5);}"
            "h1{color:#00E5B0;margin-top:0;font-size:24px;letter-spacing:1px;}"
            "p{color:#94A3B8;font-size:14px;line-height:1.6;margin-bottom:24px;}"
            ".btn{display:inline-block;background:#00E5B0;color:#080D17;font-weight:700;font-size:14px;"
            "text-decoration:none;padding:12px 24px;border-radius:8px;}"
            ".badge{display:inline-block;background:rgba(0,229,176,.15);color:#00E5B0;"
            "border:1px solid rgba(0,229,176,.3);border-radius:20px;font-size:11px;padding:4px 12px;margin-bottom:16px;font-weight:600;}"
            "</style></head><body><div class=\"card\">"
            "<div class=\"badge\">C Backend Online &bull; Port 5000</div>"
            "<h1>MUTA-PRIMER API (C Engine)</h1>"
            "<p>High-performance pure C backend service handling SantaLucia (1998) primer thermodynamics, PCR robustness scoring, and persistent storage.</p>"
            "<a href=\"http://localhost:8081\" class=\"btn\">Launch Muta-Primer Web App &rarr;</a>"
            "</div></body></html>");
        return;
    }

    set_json_ok(res, 200);
    sb_append(&res->body,
        "{\"service\":\"Muta-Primer C Backend API\","
        "\"status\":\"healthy\","
        "\"language\":\"C\","
        "\"version\":\"" MUTA_BACKEND_VERSION "\","
        "\"web_interface\":\"http://localhost:8081\"}");
}

static void route_signup(const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    if (!data || data->type != JSON_OBJECT) {
        json_free(data);
        set_json_error(res, 400, "Missing required fields (name, email, password, confirm_password)");
        return;
    }

    if (!json_has_key(data, "name") || !json_has_key(data, "email") ||
        !json_has_key(data, "password") || !json_has_key(data, "confirm_password")) {
        json_free(data);
        set_json_error(res, 400, "Missing required fields (name, email, password, confirm_password)");
        return;
    }

    const char *raw_name = json_get_str(data, "name", "");
    const char *raw_email = json_get_str(data, "email", "");
    const char *password = json_get_str(data, "password", "");
    const char *confirm  = json_get_str(data, "confirm_password", "");
    const char *org      = json_get_str(data, "organization", "");
    const char *role     = json_get_str(data, "role", "Research Scientist");

    char name[256];
    str_to_upper_trimmed(raw_name, name, sizeof(name));
    /* Preserve original case for name while trimming */
    {
        const char *s = raw_name;
        while (*s && isspace((unsigned char)*s)) s++;
        size_t len = strlen(s);
        while (len > 0 && isspace((unsigned char)s[len - 1])) len--;
        if (len >= sizeof(name)) len = sizeof(name) - 1;
        memcpy(name, s, len);
        name[len] = '\0';
    }

    char email[256];
    {
        const char *s = raw_email;
        while (*s && isspace((unsigned char)*s)) s++;
        size_t len = strlen(s);
        while (len > 0 && isspace((unsigned char)s[len - 1])) len--;
        char tmp[256];
        if (len >= sizeof(tmp)) len = sizeof(tmp) - 1;
        memcpy(tmp, s, len);
        tmp[len] = '\0';
        str_to_lower(tmp, email, sizeof(email));
    }

    if (!name[0]) {
        json_free(data);
        set_json_error(res, 400, "Full name is required");
        return;
    }
    if (!email[0] || !strchr(email, '@')) {
        json_free(data);
        set_json_error(res, 400, "A valid email address is required");
        return;
    }
    if (strlen(password) < 6) {
        json_free(data);
        set_json_error(res, 400, "Password must be at least 6 characters long");
        return;
    }
    if (strcmp(password, confirm) != 0) {
        json_free(data);
        set_json_error(res, 400, "Passwords do not match");
        return;
    }

    storage_lock();
    DataStore *ds = storage_get();
    if (db_find_user_by_email(email)) {
        storage_unlock();
        json_free(data);
        set_json_error(res, 409, "An account with this email already exists");
        return;
    }
    if (ds->user_count >= MAX_USERS) {
        storage_unlock();
        json_free(data);
        set_json_error(res, 500, "User capacity reached");
        return;
    }

    User *u = &ds->users[ds->user_count++];
    memset(u, 0, sizeof(*u));
    u->id = ds->next_user_id++;
    snprintf(u->name, sizeof(u->name), "%s", name);
    snprintf(u->email, sizeof(u->email), "%s", email);
    hash_password(password, u->password_hash, sizeof(u->password_hash));
    snprintf(u->organization, sizeof(u->organization), "%s", org);
    snprintf(u->role, sizeof(u->role), "%s", role[0] ? role : "Research Scientist");
    u->created_at = time(NULL);

    User copy = *u;
    storage_save_all_locked();
    storage_unlock();
    json_free(data);

    set_json_ok(res, 201);
    sb_append(&res->body, "{\"message\":\"Account created successfully\",\"user\":");
    append_user_json(&res->body, &copy);
    sb_append(&res->body, "}");
}

static void route_login(const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    if (!data || data->type != JSON_OBJECT) {
        json_free(data);
        set_json_error(res, 400, "Email or username and password required");
        return;
    }

    const char *id_raw = json_get_str(data, "email", NULL);
    if (!id_raw || !*id_raw) id_raw = json_get_str(data, "username", "");
    const char *password = json_get_str(data, "password", "");

    char identifier[256];
    const char *s = id_raw;
    while (*s && isspace((unsigned char)*s)) s++;
    size_t len = strlen(s);
    while (len > 0 && isspace((unsigned char)s[len - 1])) len--;
    if (len >= sizeof(identifier)) len = sizeof(identifier) - 1;
    memcpy(identifier, s, len);
    identifier[len] = '\0';

    if (!identifier[0] || !password[0]) {
        json_free(data);
        set_json_error(res, 400, "Please enter both your email/username and password");
        return;
    }

    storage_lock();
    DataStore *ds = storage_get();
    User *u = db_find_user_by_email(identifier);
    if (!u) u = db_find_user_by_name(identifier);

    if (!u || !verify_password(password, u->password_hash)) {
        storage_unlock();
        json_free(data);
        set_json_error(res, 401, "Invalid credentials. Please verify your email/username and password.");
        return;
    }

    if (ds->session_count >= MAX_SESSIONS) {
        memmove(&ds->sessions[0], &ds->sessions[1], (MAX_SESSIONS - 1) * sizeof(ActiveSession));
        ds->session_count = MAX_SESSIONS - 1;
    }
    {
        ActiveSession *sess = &ds->sessions[ds->session_count++];
        sess->id = ds->next_session_id++;
        snprintf(sess->email, sizeof(sess->email), "%s", u->email);
        sess->login_at = time(NULL);
    }
    User copy = *u;
    storage_save_all_locked();
    storage_unlock();
    json_free(data);

    set_json_ok(res, 200);
    sb_append(&res->body, "{\"message\":\"Login successful\",\"user\":");
    append_user_json(&res->body, &copy);
    sb_append(&res->body, "}");
}

static void route_get_current_user(HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();
    if (ds->session_count == 0) {
        storage_unlock();
        set_json_error(res, 404, "No active session");
        return;
    }
    const char *email = ds->sessions[ds->session_count - 1].email;
    User *u = db_find_user_by_email(email);
    if (!u) {
        storage_unlock();
        set_json_error(res, 404, "User not found");
        return;
    }
    User copy = *u;
    storage_unlock();

    set_json_ok(res, 200);
    append_user_json(&res->body, &copy);
}

static void route_logout(const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    const char *email_raw = data ? json_get_str(data, "email", "") : "";
    if (!email_raw || !*email_raw) {
        json_free(data);
        set_json_error(res, 400, "Email required");
        return;
    }
    char email[256];
    str_to_lower(email_raw, email, sizeof(email));

    storage_lock();
    DataStore *ds = storage_get();
    size_t write_idx = 0;
    for (size_t i = 0; i < ds->session_count; ++i) {
        if (strcmp(ds->sessions[i].email, email) != 0) {
            ds->sessions[write_idx++] = ds->sessions[i];
        }
    }
    ds->session_count = write_idx;
    storage_save_all_locked();
    storage_unlock();
    json_free(data);

    set_json_ok(res, 200);
    sb_append(&res->body, "{\"message\":\"Logged out successfully\"}");
}

static void route_auth_google(const HttpRequest *req, HttpResponse *res, const char *google_client_id) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    const char *token = NULL;
    if (data && data->type == JSON_OBJECT) {
        token = json_get_str(data, "id_token", NULL);
        if (!token || !*token) token = json_get_str(data, "credential", NULL);
    }

    if (!token || !*token) {
        json_free(data);
        res->status_code = 400;
        snprintf(res->content_type, sizeof(res->content_type), "application/json; charset=utf-8");
        sb_appendf(&res->body, "{\"error\":\"Missing Google id_token or credential\",\"configured\":%s}",
                   (google_client_id && *google_client_id) ? "true" : "false");
        return;
    }

    if (!google_client_id || !*google_client_id) {
        json_free(data);
        res->status_code = 501;
        snprintf(res->content_type, sizeof(res->content_type), "application/json; charset=utf-8");
        sb_append(&res->body, "{\"error\":\"Google Sign-In is not configured on the server. Please set GOOGLE_CLIENT_ID.\",\"configured\":false}");
        return;
    }

    char *resp_body = NULL;
    if (!verify_google_token_http(token, &resp_body)) {
        free(resp_body);
        json_free(data);
        set_json_error(res, 401, "Google authentication failed: invalid or unverifiable token");
        return;
    }

    JsonValue *payload = json_parse(resp_body);
    free(resp_body);
    if (!payload || payload->type != JSON_OBJECT) {
        json_free(payload);
        json_free(data);
        set_json_error(res, 401, "Invalid Google tokeninfo payload");
        return;
    }

    const char *aud = json_get_str(payload, "aud", "");
    if (strcmp(aud, google_client_id) != 0) {
        json_free(payload);
        json_free(data);
        set_json_error(res, 401, "Token audience mismatch. Untrusted client.");
        return;
    }

    const char *raw_email = json_get_str(payload, "email", "");
    char email[256];
    str_to_lower(raw_email, email, sizeof(email));
    if (!email[0]) {
        json_free(payload);
        json_free(data);
        set_json_error(res, 400, "Could not extract verified email from Google token");
        return;
    }
    const char *name = json_get_str(payload, "name", "");
    char fallback_name[256];
    if (!name[0]) {
        snprintf(fallback_name, sizeof(fallback_name), "%s", email);
        char *at = strchr(fallback_name, '@');
        if (at) *at = '\0';
        name = fallback_name;
    }

    storage_lock();
    DataStore *ds = storage_get();
    User *u = db_find_user_by_email(email);
    if (!u && ds->user_count < MAX_USERS) {
        u = &ds->users[ds->user_count++];
        memset(u, 0, sizeof(*u));
        u->id = ds->next_user_id++;
        snprintf(u->name, sizeof(u->name), "%s", name);
        snprintf(u->email, sizeof(u->email), "%s", email);
        hash_password("google-oauth-unusable-pw-2026", u->password_hash, sizeof(u->password_hash));
        snprintf(u->role, sizeof(u->role), "Research Scientist");
        u->created_at = time(NULL);
    }
    if (!u) {
        storage_unlock();
        json_free(payload);
        json_free(data);
        set_json_error(res, 500, "Could not provision user");
        return;
    }

    if (ds->session_count >= MAX_SESSIONS) {
        memmove(&ds->sessions[0], &ds->sessions[1], (MAX_SESSIONS - 1) * sizeof(ActiveSession));
        ds->session_count = MAX_SESSIONS - 1;
    }
    {
        ActiveSession *sess = &ds->sessions[ds->session_count++];
        sess->id = ds->next_session_id++;
        snprintf(sess->email, sizeof(sess->email), "%s", u->email);
        sess->login_at = time(NULL);
    }
    User copy = *u;
    storage_save_all_locked();
    storage_unlock();

    json_free(payload);
    json_free(data);

    set_json_ok(res, 200);
    sb_append(&res->body, "{\"message\":\"Google authentication successful\",\"user\":");
    append_user_json(&res->body, &copy);
    sb_append(&res->body, "}");
}

static void route_get_profile(int user_id, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();
    User *u = db_find_user_by_id(user_id);
    if (!u) {
        storage_unlock();
        set_json_error(res, 404, "User not found");
        return;
    }
    int total_jobs = 0, total_primers = 0;
    for (size_t i = 0; i < ds->job_count; ++i) {
        if (ds->jobs[i].user_id == user_id) total_jobs++;
    }
    for (size_t i = 0; i < ds->primer_count; ++i) {
        if (ds->primers[i].user_id == user_id) total_primers++;
    }
    User copy = *u;
    storage_unlock();

    char date_buf[64];
    format_date_short(copy.created_at, date_buf, sizeof(date_buf));

    set_json_ok(res, 200);
    sb_appendf(&res->body, "{\"id\":%d,\"name\":", copy.id);
    sb_append_json_str(&res->body, copy.name);
    sb_append(&res->body, ",\"email\":");        sb_append_json_str(&res->body, copy.email);
    sb_append(&res->body, ",\"organization\":"); sb_append_json_str(&res->body, copy.organization);
    sb_append(&res->body, ",\"role\":");         sb_append_json_str(&res->body, copy.role);
    sb_append(&res->body, ",\"created_at\":");   sb_append_json_str(&res->body, date_buf);
    sb_appendf(&res->body, ",\"total_analyses\":%d,\"total_primers\":%d}", total_jobs, total_primers);
}

static void route_update_profile(int user_id, const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    if (!data || data->type != JSON_OBJECT) {
        json_free(data);
        set_json_error(res, 400, "Invalid JSON");
        return;
    }

    storage_lock();
    User *u = db_find_user_by_id(user_id);
    if (!u) {
        storage_unlock();
        json_free(data);
        set_json_error(res, 404, "User not found");
        return;
    }
    if (json_has_key(data, "name")) {
        snprintf(u->name, sizeof(u->name), "%s", json_get_str(data, "name", u->name));
    }
    if (json_has_key(data, "organization")) {
        snprintf(u->organization, sizeof(u->organization), "%s", json_get_str(data, "organization", u->organization));
    }
    if (json_has_key(data, "role")) {
        snprintf(u->role, sizeof(u->role), "%s", json_get_str(data, "role", u->role));
    }
    storage_save_all_locked();
    storage_unlock();
    json_free(data);

    set_json_ok(res, 200);
    sb_append(&res->body, "{\"message\":\"Profile updated\"}");
}

static void route_get_jobs_by_user(int user_id, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();
    set_json_ok(res, 200);
    sb_append(&res->body, "[");
    bool first = true;

    for (size_t idx = ds->job_count; idx > 0; --idx) {
        AnalysisJob *j = &ds->jobs[idx - 1];
        if (j->user_id != user_id) continue;
        int pcount = 0;
        for (size_t p = 0; p < ds->primer_count; ++p) {
            if (ds->primers[p].job_id == j->id) pcount++;
        }
        char tbuf[64];
        format_time_short(j->created_at, tbuf, sizeof(tbuf));

        if (!first) sb_append(&res->body, ",");
        first = false;
        sb_appendf(&res->body, "{\"id\":%d,\"name\":", j->id);
        sb_append_json_str(&res->body, j->name);
        sb_appendf(&res->body, ",\"sequence_length\":%d,\"status\":", j->sequence_length);
        sb_append_json_str(&res->body, j->status);
        sb_appendf(&res->body, ",\"primer_count\":%d,\"created_at\":", pcount);
        sb_append_json_str(&res->body, tbuf);
        sb_append(&res->body, "}");
    }
    sb_append(&res->body, "]");
    storage_unlock();
}

static void route_create_job(const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    if (!data || data->type != JSON_OBJECT ||
        !json_has_key(data, "user_id") || !json_has_key(data, "sequence")) {
        json_free(data);
        set_json_error(res, 400, "Missing required fields");
        return;
    }

    const char *raw_seq = json_get_str(data, "sequence", "");
    char *seq = str_trim_upper_alloc(raw_seq);
    if (!seq) {
        json_free(data);
        set_json_error(res, 500, "Memory allocation failed");
        return;
    }

    size_t slen = strlen(seq);
    if (slen < 20) {
        free(seq);
        json_free(data);
        set_json_error(res, 400, "Sequence too short (min 20 bp)");
        return;
    }

    /* Validate only A, T, G, C */
    char bad[256] = {0};
    for (size_t i = 0; i < slen; ++i) {
        char c = seq[i];
        if (c != 'A' && c != 'T' && c != 'G' && c != 'C') {
            if (!strchr(bad, c) && strlen(bad) + 4 < sizeof(bad)) {
                size_t bl = strlen(bad);
                if (bl > 0) { bad[bl++] = ','; bad[bl++] = ' '; }
                bad[bl++] = c;
                bad[bl] = '\0';
            }
        }
    }
    if (bad[0]) {
        char err[512];
        snprintf(err, sizeof(err),
                 "Invalid sequence: contains non-canonical nucleotide characters (%s). Allowed bases are A, T, G, C.", bad);
        free(seq);
        json_free(data);
        set_json_error(res, 400, err);
        return;
    }

    storage_lock();
    DataStore *ds = storage_get();
    if (ds->job_count >= MAX_JOBS) {
        storage_unlock();
        free(seq);
        json_free(data);
        set_json_error(res, 500, "Analysis job capacity reached");
        return;
    }

    AnalysisJob *job = &ds->jobs[ds->job_count++];
    memset(job, 0, sizeof(*job));
    job->id              = ds->next_job_id++;
    job->user_id         = json_get_int(data, "user_id", 1);
    const char *jname    = json_get_str(data, "name", "");
    if (jname[0]) {
        snprintf(job->name, sizeof(job->name), "%s", jname);
    } else {
        snprintf(job->name, sizeof(job->name), "Analysis #%d", job->id);
    }
    job->sequence        = seq;
    job->sequence_length = (int)slen;
    job->primer_len_min  = json_get_int(data, "primer_len_min", 18);
    job->primer_len_max  = json_get_int(data, "primer_len_max", 25);
    job->gc_min          = json_get_num(data, "gc_min", 40.0);
    job->gc_max          = json_get_num(data, "gc_max", 60.0);
    job->tm_min          = json_get_num(data, "tm_min", 55.0);
    job->tm_max          = json_get_num(data, "tm_max", 65.0);
    job->max_self_comp   = json_get_num(data, "max_self_comp", 8.0);
    job->max_three_comp  = json_get_num(data, "max_three_comp", 3.0);
    snprintf(job->status, sizeof(job->status), "done");
    job->created_at      = time(NULL);

    int primer_count = generate_primers_for_job(job);
    int job_id = job->id;
    storage_save_all_locked();
    storage_unlock();
    json_free(data);

    set_json_ok(res, 201);
    sb_appendf(&res->body, "{\"message\":\"Job created\",\"job_id\":%d,\"primer_count\":%d}", job_id, primer_count);
}

static void route_delete_job(int job_id, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();
    ptrdiff_t found_idx = -1;
    for (size_t i = 0; i < ds->job_count; ++i) {
        if (ds->jobs[i].id == job_id) { found_idx = (ptrdiff_t)i; break; }
    }
    if (found_idx < 0) {
        storage_unlock();
        set_json_error(res, 404, "Job not found");
        return;
    }

    /* Delete child primers */
    size_t pw = 0;
    for (size_t i = 0; i < ds->primer_count; ++i) {
        if (ds->primers[i].job_id != job_id) ds->primers[pw++] = ds->primers[i];
    }
    ds->primer_count = pw;

    /* Delete child mutations */
    size_t mw = 0;
    for (size_t i = 0; i < ds->mutation_count; ++i) {
        if (ds->mutations[i].job_id != job_id) {
            ds->mutations[mw++] = ds->mutations[i];
        } else {
            free(ds->mutations[i].ai_insight);
        }
    }
    ds->mutation_count = mw;

    /* Delete child dimers */
    size_t dw = 0;
    for (size_t i = 0; i < ds->dimer_count; ++i) {
        if (ds->dimers[i].job_id != job_id) {
            ds->dimers[dw++] = ds->dimers[i];
        } else {
            free(ds->dimers[i].ai_analysis);
        }
    }
    ds->dimer_count = dw;

    /* Delete job */
    free(ds->jobs[found_idx].sequence);
    for (size_t i = (size_t)found_idx; i + 1 < ds->job_count; ++i) {
        ds->jobs[i] = ds->jobs[i + 1];
    }
    ds->job_count--;

    storage_save_all_locked();
    storage_unlock();

    set_json_ok(res, 200);
    sb_append(&res->body, "{\"message\":\"Job deleted\"}");
}

static int cmp_primer_ptr_desc(const void *a, const void *b) {
    const Primer *pa = *(const Primer *const *)a;
    const Primer *pb = *(const Primer *const *)b;
    return pb->robustness_score - pa->robustness_score;
}

static void route_get_primers(int job_id, int limit, bool top5_only, HttpResponse *res) {
    if (limit <= 0) limit = 50;
    if (top5_only) limit = 5;

    storage_lock();
    DataStore *ds = storage_get();
    size_t cap = 64, cnt = 0;
    const Primer **list = (const Primer **)malloc(cap * sizeof(const Primer *));
    if (!list) {
        storage_unlock();
        set_json_error(res, 500, "Out of memory");
        return;
    }

    for (size_t i = 0; i < ds->primer_count; ++i) {
        if (ds->primers[i].job_id == job_id) {
            if (cnt == cap) {
                cap *= 2;
                const Primer **grown = (const Primer **)realloc(list, cap * sizeof(const Primer *));
                if (!grown) { free(list); storage_unlock(); set_json_error(res, 500, "Out of memory"); return; }
                list = grown;
            }
            list[cnt++] = &ds->primers[i];
        }
    }

    qsort(list, cnt, sizeof(const Primer *), cmp_primer_ptr_desc);
    if ((size_t)limit < cnt) cnt = (size_t)limit;

    set_json_ok(res, 200);
    sb_append(&res->body, "[");
    for (size_t i = 0; i < cnt; ++i) {
        const Primer *p = list[i];
        if (i > 0) sb_append(&res->body, ",");
        sb_appendf(&res->body, "{\"id\":%d,\"sequence\":", p->id);
        sb_append_json_str(&res->body, p->sequence);
        if (top5_only) {
            sb_appendf(&res->body,
                ",\"gc_percent\":%.1f,\"tm\":%.1f,\"robustness_score\":%d,\"strand\":",
                p->gc_percent, p->tm, p->robustness_score);
            sb_append_json_str(&res->body, p->strand);
            sb_appendf(&res->body, ",\"length\":%d,\"position\":%d}", p->length, p->position);
        } else {
            sb_appendf(&res->body,
                ",\"length\":%d,\"gc_percent\":%.1f,\"tm\":%.1f,"
                "\"self_comp\":%.1f,\"three_comp\":%.1f,\"robustness_score\":%d,"
                "\"position\":%d,\"strand\":",
                p->length, p->gc_percent, p->tm, p->self_comp, p->three_comp,
                p->robustness_score, p->position);
            sb_append_json_str(&res->body, p->strand);
            sb_append(&res->body, "}");
        }
    }
    sb_append(&res->body, "]");
    free(list);
    storage_unlock();
}

static void route_get_primer_summary(int job_id, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();
    int total = 0;
    long score_sum = 0;
    int hairpins = 0, self_dimers = 0, cross_dimers = 0, high_risk = 0;
    double dg_sum = 0.0;

    for (size_t i = 0; i < ds->primer_count; ++i) {
        const Primer *p = &ds->primers[i];
        if (p->job_id != job_id) continue;
        total++;
        score_sum += p->robustness_score;
        if (p->self_comp > 6.0) hairpins++;
        if (p->self_comp > 5.0) self_dimers++;
        if (p->three_comp > 2.0) cross_dimers++;
        if (p->self_comp > 8.0 || p->three_comp > 3.0) high_risk++;
        dg_sum += p->self_comp * -0.8;
    }
    storage_unlock();

    if (total == 0) {
        set_json_error(res, 404, "No primers found");
        return;
    }

    double avg_score = round_1((double)score_sum / (double)total);
    double avg_dg    = round_1(dg_sum / (double)total);
    double mut_tol   = avg_score + 5.0;
    if (mut_tol > 99.0) mut_tol = 99.0;

    set_json_ok(res, 200);
    sb_appendf(&res->body,
        "{\"total\":%d,\"avg_robustness\":%.1f,\"high_risk\":%d,"
        "\"hairpins\":%d,\"self_dimers\":%d,\"cross_dimers\":%d,"
        "\"avg_delta_g\":%.1f,\"mutation_tolerance\":%.1f}",
        total, avg_score, high_risk, hairpins, self_dimers, cross_dimers, avg_dg, mut_tol);
}

static void route_get_robustness(int job_id, int threshold, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();

    /* Deduplicate by unique uppercase primer sequence keeping highest score */
    size_t cap = 64, unique_cnt = 0;
    Primer *unique = (Primer *)malloc(cap * sizeof(Primer));
    if (!unique) {
        storage_unlock();
        set_json_error(res, 500, "Out of memory");
        return;
    }

    for (size_t i = 0; i < ds->primer_count; ++i) {
        const Primer *p = &ds->primers[i];
        if (p->job_id != job_id) continue;

        char seq_up[128];
        str_to_upper_trimmed(p->sequence, seq_up, sizeof(seq_up));

        bool found = false;
        for (size_t u = 0; u < unique_cnt; ++u) {
            if (strcmp(unique[u].sequence, seq_up) == 0) {
                if (p->robustness_score > unique[u].robustness_score) {
                    unique[u].robustness_score = p->robustness_score;
                }
                found = true;
                break;
            }
        }
        if (!found) {
            if (unique_cnt == cap) {
                cap *= 2;
                Primer *grown = (Primer *)realloc(unique, cap * sizeof(Primer));
                if (!grown) { free(unique); storage_unlock(); set_json_error(res, 500, "Out of memory"); return; }
                unique = grown;
            }
            unique[unique_cnt] = *p;
            snprintf(unique[unique_cnt].sequence, sizeof(unique[unique_cnt].sequence), "%s", seq_up);
            unique_cnt++;
        }
    }
    storage_unlock();

    if (unique_cnt == 0) {
        free(unique);
        set_json_ok(res, 200);
        sb_appendf(&res->body,
            "{\"total\":0,\"robust_count\":0,\"avg_score\":0.0,\"high_risk_count\":0,"
            "\"threshold\":%d,\"is_application_defined_criterion\":true,"
            "\"criteria_description\":\"Application-defined threshold: score >= %d/100 based on GC, Tm, self-complementarity, and homopolymer penalties\","
            "\"distribution\":{\"high\":{\"count\":0,\"percent\":0.0},\"medium\":{\"count\":0,\"percent\":0.0},\"low\":{\"count\":0,\"percent\":0.0}},"
            "\"histogram\":["
            "{\"range\":\"0-49\",\"label\":\"<50\",\"min\":0,\"max\":49,\"count\":0,\"percent\":0.0,\"is_robust\":false},"
            "{\"range\":\"50-59\",\"label\":\"50-59\",\"min\":50,\"max\":59,\"count\":0,\"percent\":0.0,\"is_robust\":false},"
            "{\"range\":\"60-69\",\"label\":\"60-69\",\"min\":60,\"max\":69,\"count\":0,\"percent\":0.0,\"is_robust\":false},"
            "{\"range\":\"70-79\",\"label\":\"70-79\",\"min\":70,\"max\":79,\"count\":0,\"percent\":0.0,\"is_robust\":false},"
            "{\"range\":\"80-89\",\"label\":\"80-89\",\"min\":80,\"max\":89,\"count\":0,\"percent\":0.0,\"is_robust\":false},"
            "{\"range\":\"90-100\",\"label\":\"90-100\",\"min\":90,\"max\":100,\"count\":0,\"percent\":0.0,\"is_robust\":true}"
            "],\"all_scores\":[],"
            "\"message\":\"No primer candidates generated for this analysis job.\"}",
            threshold, threshold);
        return;
    }

    int total = (int)unique_cnt;
    int robust_count = 0, med_count = 0, low_count = 0;
    long score_sum = 0;
    for (size_t i = 0; i < unique_cnt; ++i) {
        int s = unique[i].robustness_score;
        score_sum += s;
        if (s >= threshold) robust_count++;
        else if (s >= 70)   med_count++;
        else                low_count++;
    }
    if (robust_count > total) robust_count = total;

    double avg_score = round_1((double)score_sum / (double)total);

    struct { const char *range; const char *label; int min_s; int max_s; } bins[6] = {
        {"0-49",   "<50",    0,  49},
        {"50-59",  "50-59",  50, 59},
        {"60-69",  "60-69",  60, 69},
        {"70-79",  "70-79",  70, 79},
        {"80-89",  "80-89",  80, 89},
        {"90-100", "90-100", 90, 100}
    };

    set_json_ok(res, 200);
    sb_appendf(&res->body,
        "{\"total\":%d,\"robust_count\":%d,\"avg_score\":%.1f,\"high_risk_count\":%d,"
        "\"threshold\":%d,\"is_application_defined_criterion\":true,"
        "\"criteria_description\":\"Application-defined threshold: score >= %d/100 based on continuous empirical PCR penalty model (deviations from 50%% GC, 60°C Tm, 3' GC clamp quality, homopolymers, and secondary structure).\","
        "\"distribution\":{"
        "\"high\":{\"count\":%d,\"percent\":%.1f},"
        "\"medium\":{\"count\":%d,\"percent\":%.1f},"
        "\"low\":{\"count\":%d,\"percent\":%.1f}"
        "},\"histogram\":[",
        total, robust_count, avg_score, low_count, threshold, threshold,
        robust_count, round_1((double)robust_count / total * 100.0),
        med_count,    round_1((double)med_count    / total * 100.0),
        low_count,    round_1((double)low_count    / total * 100.0));

    for (int b = 0; b < 6; ++b) {
        int b_cnt = 0;
        for (size_t i = 0; i < unique_cnt; ++i) {
            int s = unique[i].robustness_score;
            if (s >= bins[b].min_s && s <= bins[b].max_s) b_cnt++;
        }
        double b_pct = round_1((double)b_cnt / total * 100.0);
        if (b > 0) sb_append(&res->body, ",");
        sb_appendf(&res->body,
            "{\"range\":\"%s\",\"label\":\"%s\",\"min\":%d,\"max\":%d,\"count\":%d,\"percent\":%.1f,\"is_robust\":%s}",
            bins[b].range, bins[b].label, bins[b].min_s, bins[b].max_s,
            b_cnt, b_pct, (bins[b].min_s >= threshold) ? "true" : "false");
    }

    sb_append(&res->body, "],\"all_scores\":[");
    for (size_t i = 0; i < unique_cnt; ++i) {
        if (i > 0) sb_append(&res->body, ",");
        sb_appendf(&res->body, "%d", unique[i].robustness_score);
    }
    sb_append(&res->body, "]}");
    free(unique);
}

static void route_get_mutations(int job_id, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();
    set_json_ok(res, 200);
    sb_append(&res->body, "[");
    bool first = true;

    for (size_t idx = ds->mutation_count; idx > 0; --idx) {
        const MutationSimulation *s = &ds->mutations[idx - 1];
        if (s->job_id != job_id) continue;

        char tbuf[64];
        format_time_short(s->created_at, tbuf, sizeof(tbuf));

        if (!first) sb_append(&res->body, ",");
        first = false;
        sb_appendf(&res->body, "{\"id\":%d,\"mutation_type\":", s->id);
        sb_append_json_str(&res->body, s->mutation_type);
        sb_appendf(&res->body,
            ",\"frequency\":%.2f,\"num_simulations\":%d,"
            "\"binding_conserved\":%.2f,\"binding_reduced\":%.2f,"
            "\"binding_lost\":%.2f,\"population_coverage\":%.2f,\"ai_insight\":",
            s->frequency, s->num_simulations,
            s->binding_conserved, s->binding_reduced,
            s->binding_lost, s->population_coverage);
        sb_append_json_str(&res->body, s->ai_insight ? s->ai_insight : "");
        sb_append(&res->body, ",\"created_at\":");
        sb_append_json_str(&res->body, tbuf);
        sb_append(&res->body, ",\"details\":[");

        bool first_d = true;
        for (size_t k = 0; k < ds->mut_detail_count; ++k) {
            const MutationDetail *d = &ds->mut_details[k];
            if (d->simulation_id != s->id) continue;
            if (!first_d) sb_append(&res->body, ",");
            first_d = false;
            sb_appendf(&res->body, "{\"position\":%d,\"original_base\":", d->position);
            sb_append_json_str(&res->body, d->original_base);
            sb_append(&res->body, ",\"mutated_base\":");  sb_append_json_str(&res->body, d->mutated_base);
            sb_append(&res->body, ",\"mutation_type\":"); sb_append_json_str(&res->body, d->mutation_type);
            sb_append(&res->body, ",\"effect\":");        sb_append_json_str(&res->body, d->effect);
            sb_append(&res->body, ",\"impact\":");        sb_append_json_str(&res->body, d->impact);
            sb_appendf(&res->body, ",\"score\":%d}", d->score);
        }
        sb_append(&res->body, "]}");
    }

    sb_append(&res->body, "]");
    storage_unlock();
}

static void route_save_mutation(const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    if (!data || data->type != JSON_OBJECT ||
        !json_has_key(data, "job_id") || !json_has_key(data, "user_id") ||
        !json_has_key(data, "mutation_type") || !json_has_key(data, "frequency")) {
        json_free(data);
        set_json_error(res, 400, "Missing required fields");
        return;
    }

    storage_lock();
    DataStore *ds = storage_get();
    if (ds->mutation_count >= MAX_MUTATIONS) {
        storage_unlock();
        json_free(data);
        set_json_error(res, 500, "Mutation simulation storage full");
        return;
    }

    MutationSimulation *sim = &ds->mutations[ds->mutation_count++];
    memset(sim, 0, sizeof(*sim));
    sim->id                  = ds->next_mutation_id++;
    sim->job_id              = json_get_int(data, "job_id", 0);
    sim->user_id             = json_get_int(data, "user_id", 1);
    snprintf(sim->mutation_type, sizeof(sim->mutation_type), "%s", json_get_str(data, "mutation_type", "Substitution"));
    sim->frequency           = json_get_num(data, "frequency", 0.0);
    sim->num_simulations     = json_get_int(data, "num_simulations", 1000);
    sim->binding_conserved   = json_get_num(data, "binding_conserved", 0.0);
    sim->binding_reduced     = json_get_num(data, "binding_reduced", 0.0);
    sim->binding_lost        = json_get_num(data, "binding_lost", 0.0);
    sim->population_coverage = json_get_num(data, "population_coverage", 0.0);
    sim->ai_insight          = strdup(json_get_str(data, "ai_insight", ""));
    sim->created_at          = time(NULL);

    const JsonValue *details = json_obj_get(data, "details");
    if (details && details->type == JSON_ARRAY) {
        for (size_t i = 0; i < details->u.array_val.count && ds->mut_detail_count < MAX_MUT_DETAILS; ++i) {
            const JsonValue *item = details->u.array_val.items[i];
            if (!item || item->type != JSON_OBJECT) continue;
            MutationDetail *md = &ds->mut_details[ds->mut_detail_count++];
            memset(md, 0, sizeof(*md));
            md->id            = ds->next_mut_detail_id++;
            md->simulation_id = sim->id;
            md->position      = json_get_int(item, "position", 0);
            snprintf(md->original_base, sizeof(md->original_base), "%s", json_get_str(item, "original_base", ""));
            snprintf(md->mutated_base,  sizeof(md->mutated_base),  "%s", json_get_str(item, "mutated_base", ""));
            snprintf(md->mutation_type, sizeof(md->mutation_type), "%s", json_get_str(item, "mutation_type", ""));
            snprintf(md->effect,        sizeof(md->effect),        "%s", json_get_str(item, "effect", ""));
            snprintf(md->impact,        sizeof(md->impact),        "%s", json_get_str(item, "impact", "Low"));
            md->score         = json_get_int(item, "score", 0);
        }
    }

    int sim_id = sim->id;
    storage_save_all_locked();
    storage_unlock();
    json_free(data);

    set_json_ok(res, 201);
    sb_appendf(&res->body, "{\"message\":\"Simulation saved\",\"id\":%d}", sim_id);
}

typedef struct {
    const DimerResult *dimer;
    const char        *primer_seq;
} DimerJoinItem;

static int cmp_dimer_dg_asc(const void *a, const void *b) {
    const DimerJoinItem *da = (const DimerJoinItem *)a;
    const DimerJoinItem *db = (const DimerJoinItem *)b;
    if (da->dimer->delta_g < db->dimer->delta_g) return -1;
    if (da->dimer->delta_g > db->dimer->delta_g) return 1;
    return 0;
}

static void route_get_dimers(int job_id, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();
    DimerJoinItem *items = (DimerJoinItem *)malloc(MAX_DIMERS * sizeof(DimerJoinItem));
    size_t cnt = 0;

    if (items) {
        for (size_t i = 0; i < ds->dimer_count; ++i) {
            if (ds->dimers[i].job_id != job_id) continue;
            Primer *p = db_find_primer_by_id(ds->dimers[i].primer_id);
            if (!p) continue;
            items[cnt].dimer      = &ds->dimers[i];
            items[cnt].primer_seq = p->sequence;
            cnt++;
        }
        qsort(items, cnt, sizeof(DimerJoinItem), cmp_dimer_dg_asc);
    }

    set_json_ok(res, 200);
    sb_append(&res->body, "[");
    for (size_t i = 0; i < cnt; ++i) {
        const DimerResult *r = items[i].dimer;
        char tbuf[64];
        format_time_short(r->created_at, tbuf, sizeof(tbuf));
        if (i > 0) sb_append(&res->body, ",");
        sb_appendf(&res->body, "{\"id\":%d,\"primer_id\":%d,\"primer_sequence\":", r->id, r->primer_id);
        sb_append_json_str(&res->body, items[i].primer_seq);
        sb_appendf(&res->body, ",\"delta_g\":%.2f,\"complementarity\":%d,\"stability_score\":%d,\"risk_level\":",
                   r->delta_g, r->complementarity, r->stability_score);
        sb_append_json_str(&res->body, r->risk_level);
        sb_append(&res->body, ",\"ai_analysis\":");
        sb_append_json_str(&res->body, r->ai_analysis ? r->ai_analysis : "");
        sb_append(&res->body, ",\"created_at\":");
        sb_append_json_str(&res->body, tbuf);
        sb_append(&res->body, "}");
    }
    sb_append(&res->body, "]");
    free(items);
    storage_unlock();
}

static void route_save_dimer(const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    if (!data || data->type != JSON_OBJECT ||
        !json_has_key(data, "job_id") || !json_has_key(data, "primer_id") ||
        !json_has_key(data, "delta_g") || !json_has_key(data, "risk_level")) {
        json_free(data);
        set_json_error(res, 400, "Missing required fields");
        return;
    }

    storage_lock();
    DataStore *ds = storage_get();
    if (ds->dimer_count >= MAX_DIMERS) {
        storage_unlock();
        json_free(data);
        set_json_error(res, 500, "Dimer result storage full");
        return;
    }

    DimerResult *dr = &ds->dimers[ds->dimer_count++];
    memset(dr, 0, sizeof(*dr));
    dr->id              = ds->next_dimer_id++;
    dr->job_id          = json_get_int(data, "job_id", 0);
    dr->primer_id       = json_get_int(data, "primer_id", 0);
    dr->delta_g         = json_get_num(data, "delta_g", 0.0);
    dr->complementarity = json_get_int(data, "complementarity", 0);
    dr->stability_score = json_get_int(data, "stability_score", 0);
    snprintf(dr->risk_level, sizeof(dr->risk_level), "%s", json_get_str(data, "risk_level", "Low"));
    dr->ai_analysis     = strdup(json_get_str(data, "ai_analysis", ""));
    dr->created_at      = time(NULL);

    int id = dr->id;
    storage_save_all_locked();
    storage_unlock();
    json_free(data);

    set_json_ok(res, 201);
    sb_appendf(&res->body, "{\"message\":\"Dimer result saved\",\"id\":%d}", id);
}

static bool is_valid_dna(const char *s) {
    if (!s || !*s) return false;
    for (const char *p = s; *p; ++p) {
        if (*p != 'A' && *p != 'T' && *p != 'G' && *p != 'C') return false;
    }
    return true;
}

static void route_thermodynamics_structure(const HttpRequest *req, HttpResponse *res) {
    JsonValue *data = json_parse(req->body ? req->body : "");
    const char *raw_seq = (data && data->type == JSON_OBJECT) ? json_get_str(data, "sequence", "") : "";
    char *seq = str_trim_upper_alloc(raw_seq);

    if (!seq || !*seq) {
        free(seq);
        json_free(data);
        res->status_code = 400;
        snprintf(res->content_type, sizeof(res->content_type), "application/json; charset=utf-8");
        sb_append(&res->body, "{\"error\":\"Sequence is required\",\"status\":\"unavailable\",\"explanation\":\"Input sequence was empty or invalid.\"}");
        return;
    }

    if (!is_valid_dna(seq)) {
        free(seq);
        json_free(data);
        res->status_code = 400;
        snprintf(res->content_type, sizeof(res->content_type), "application/json; charset=utf-8");
        sb_append(&res->body, "{\"error\":\"Invalid DNA sequence. Allowed bases are A, T, G, C.\",\"status\":\"unavailable\",\"explanation\":\"Sequence contains non-canonical nucleotide characters.\"}");
        return;
    }

    double temp_c     = json_get_num(data, "temperature_c", 37.0);
    double na_conc_mm = json_get_num(data, "na_conc_mm", 50.0);
    const char *raw2  = json_get_str(data, "sequence2", "");
    char *seq2        = str_trim_upper_alloc(raw2);

    HairpinResult hp = calc_hairpin_thermodynamics(seq, temp_c, na_conc_mm);
    DimerThermoResult dm = calc_homodimer_thermodynamics(seq, temp_c, na_conc_mm);
    bool has_cross = (seq2 && *seq2 && is_valid_dna(seq2));
    DimerThermoResult cross;
    if (has_cross) {
        cross = calc_heterodimer_thermodynamics(seq, seq2, temp_c, na_conc_mm);
    }

    set_json_ok(res, 200);
    sb_append(&res->body, "{\"sequence\":");
    sb_append_json_str(&res->body, seq);
    sb_appendf(&res->body, ",\"length\":%zu,\"hairpin\":{", strlen(seq));
    sb_appendf(&res->body, "\"delta_g\":%.2f,\"is_stable\":%s,\"structure_type\":",
               hp.delta_g, hp.is_stable ? "true" : "false");
    sb_append_json_str(&res->body, hp.structure_type);
    sb_appendf(&res->body, ",\"stem_bp\":%d,\"loop_size\":%d,\"loop_seq\":", hp.stem_bp, hp.loop_size);
    sb_append_json_str(&res->body, hp.loop_seq);
    sb_appendf(&res->body,
               ",\"temperature_c\":%.1f,\"salt_na_mm\":%.1f,"
               "\"method\":\"SantaLucia (1998) Nearest-Neighbor Model\",\"units\":\"kcal/mol\",\"explanation\":",
               hp.temperature_c, hp.salt_na_mm);
    sb_append_json_str(&res->body, hp.explanation);
    sb_append(&res->body, "},\"dimer\":{");
    sb_appendf(&res->body, "\"delta_g\":%.2f,\"overlap_bp\":%d,\"is_stable\":%s,\"structure_type\":",
               dm.delta_g, dm.overlap_bp, dm.is_stable ? "true" : "false");
    sb_append_json_str(&res->body, dm.structure_type);
    sb_appendf(&res->body,
               ",\"method\":\"SantaLucia (1998) Nearest-Neighbor Model\",\"units\":\"kcal/mol\","
               "\"temperature_c\":%.1f,\"salt_na_mm\":%.1f},\"cross_dimer\":",
               dm.temperature_c, dm.salt_na_mm);

    if (has_cross) {
        sb_appendf(&res->body, "{\"delta_g\":%.2f,\"overlap_bp\":%d,\"is_stable\":%s,\"structure_type\":",
                   cross.delta_g, cross.overlap_bp, cross.is_stable ? "true" : "false");
        sb_append_json_str(&res->body, cross.structure_type);
        sb_appendf(&res->body,
                   ",\"method\":\"SantaLucia (1998) Nearest-Neighbor Model\",\"units\":\"kcal/mol\","
                   "\"temperature_c\":%.1f,\"salt_na_mm\":%.1f}",
                   cross.temperature_c, cross.salt_na_mm);
    } else {
        sb_append(&res->body, "null");
    }

    sb_appendf(&res->body,
        ",\"assumptions\":{\"temperature_c\":%.1f,\"na_concentration_mm\":%.1f,"
        "\"thermodynamic_parameters\":\"SantaLucia (1998) PNAS Nearest-Neighbor DNA parameters\","
        "\"interpretation\":\"More negative ΔG indicates greater thermodynamic stability. Values close to 0 or positive indicate unstable/unformed secondary structure.\"}}",
        temp_c, na_conc_mm);

    free(seq);
    free(seq2);
    json_free(data);
}

static void route_dashboard(int user_id, HttpResponse *res) {
    storage_lock();
    DataStore *ds = storage_get();

    const AnalysisJob *latest = NULL;
    int total_jobs = 0;
    int total_primers = 0;
    for (size_t idx = ds->job_count; idx > 0; --idx) {
        if (ds->jobs[idx - 1].user_id == user_id) {
            if (!latest) latest = &ds->jobs[idx - 1];
            total_jobs++;
        }
    }
    for (size_t i = 0; i < ds->primer_count; ++i) {
        if (ds->primers[i].user_id == user_id) total_primers++;
    }

    if (!latest) {
        storage_unlock();
        set_json_ok(res, 200);
        sb_append(&res->body, "{\"has_data\":false,\"total_analyses\":0,\"total_primers\":0,\"recent_jobs\":[]}");
        return;
    }

    int latest_pcount = 0;
    long latest_score_sum = 0;
    for (size_t i = 0; i < ds->primer_count; ++i) {
        if (ds->primers[i].job_id == latest->id) {
            latest_pcount++;
            latest_score_sum += ds->primers[i].robustness_score;
        }
    }
    double latest_avg = latest_pcount > 0 ? round_1((double)latest_score_sum / (double)latest_pcount) : 0.0;
    char latest_time[64];
    format_time_short(latest->created_at, latest_time, sizeof(latest_time));

    set_json_ok(res, 200);
    sb_appendf(&res->body, "{\"has_data\":true,\"latest_job\":{\"id\":%d,\"name\":", latest->id);
    sb_append_json_str(&res->body, latest->name);
    sb_appendf(&res->body, ",\"sequence_length\":%d,\"primer_count\":%d,\"avg_robustness\":%.1f,\"created_at\":",
               latest->sequence_length, latest_pcount, latest_avg);
    sb_append_json_str(&res->body, latest_time);
    sb_appendf(&res->body, "},\"total_analyses\":%d,\"total_primers\":%d,\"recent_jobs\":[",
               total_jobs, total_primers);

    int shown = 0;
    for (size_t idx = ds->job_count; idx > 0 && shown < 5; --idx) {
        const AnalysisJob *j = &ds->jobs[idx - 1];
        if (j->user_id != user_id) continue;
        int jc = 0;
        for (size_t i = 0; i < ds->primer_count; ++i) {
            if (ds->primers[i].job_id == j->id) jc++;
        }
        char jt[64];
        format_time_short(j->created_at, jt, sizeof(jt));
        if (shown > 0) sb_append(&res->body, ",");
        sb_appendf(&res->body, "{\"id\":%d,\"name\":", j->id);
        sb_append_json_str(&res->body, j->name);
        sb_appendf(&res->body, ",\"sequence_length\":%d,\"primer_count\":%d,\"created_at\":", j->sequence_length, jc);
        sb_append_json_str(&res->body, jt);
        sb_append(&res->body, "}");
        shown++;
    }
    sb_append(&res->body, "]}");
    storage_unlock();
}

/* ==========================================================================
 * Main HTTP Router
 * ========================================================================== */
void handle_http_request(const HttpRequest *req, HttpResponse *res, const char *google_client_id) {
    res->status_code = 404;
    snprintf(res->content_type, sizeof(res->content_type), "application/json; charset=utf-8");
    sb_init(&res->body);

    const char *m = req->method;
    const char *p = req->path;
    int id_val = 0;

    if (strcmp(m, "OPTIONS") == 0) {
        res->status_code = 204;
        return;
    }

    if (strcmp(m, "GET") == 0 && strcmp(p, "/") == 0) {
        route_index(req, res);
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/signup") == 0) {
        route_signup(req, res);
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/login") == 0) {
        route_login(req, res);
    } else if (strcmp(m, "GET") == 0 && strcmp(p, "/get_current_user") == 0) {
        route_get_current_user(res);
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/logout") == 0) {
        route_logout(req, res);
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/auth/google") == 0) {
        route_auth_google(req, res, google_client_id);
    } else if (strncmp(p, "/profile/", 9) == 0 && parse_int_strict(p + 9, &id_val)) {
        if (strcmp(m, "GET") == 0)      route_get_profile(id_val, res);
        else if (strcmp(m, "PUT") == 0) route_update_profile(id_val, req, res);
        else set_json_error(res, 405, "Method not allowed");
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/jobs") == 0) {
        route_create_job(req, res);
    } else if (strncmp(p, "/jobs/", 6) == 0 && parse_int_strict(p + 6, &id_val)) {
        if (strcmp(m, "GET") == 0)         route_get_jobs_by_user(id_val, res);
        else if (strcmp(m, "DELETE") == 0) route_delete_job(id_val, res);
        else set_json_error(res, 405, "Method not allowed");
    } else if (strcmp(m, "GET") == 0 && strncmp(p, "/primers/top5/", 14) == 0 && parse_int_strict(p + 14, &id_val)) {
        route_get_primers(id_val, 5, true, res);
    } else if (strcmp(m, "GET") == 0 && strncmp(p, "/primers/summary/", 17) == 0 && parse_int_strict(p + 17, &id_val)) {
        route_get_primer_summary(id_val, res);
    } else if (strcmp(m, "GET") == 0 && strncmp(p, "/primers/", 9) == 0 && parse_int_strict(p + 9, &id_val)) {
        int limit = get_query_int(req->query, "limit", 50);
        route_get_primers(id_val, limit, false, res);
    } else if (strcmp(m, "GET") == 0 && strncmp(p, "/robustness/", 12) == 0 && parse_int_strict(p + 12, &id_val)) {
        int threshold = get_query_int(req->query, "threshold", 90);
        route_get_robustness(id_val, threshold, res);
    } else if (strcmp(m, "GET") == 0 && strncmp(p, "/mutations/", 11) == 0 && parse_int_strict(p + 11, &id_val)) {
        route_get_mutations(id_val, res);
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/mutations") == 0) {
        route_save_mutation(req, res);
    } else if (strcmp(m, "GET") == 0 && strncmp(p, "/dimers/", 8) == 0 && parse_int_strict(p + 8, &id_val)) {
        route_get_dimers(id_val, res);
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/dimers") == 0) {
        route_save_dimer(req, res);
    } else if (strcmp(m, "POST") == 0 && strcmp(p, "/thermodynamics/structure") == 0) {
        route_thermodynamics_structure(req, res);
    } else if (strcmp(m, "GET") == 0 && strncmp(p, "/dashboard/", 11) == 0 && parse_int_strict(p + 11, &id_val)) {
        route_dashboard(id_val, res);
    } else {
        set_json_error(res, 404, "Endpoint not found");
    }
}


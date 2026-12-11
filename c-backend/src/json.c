#include "muta_backend.h"
#include <ctype.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* ==========================================================================
 * Dynamic String Builder
 * ========================================================================== */
void sb_init(StrBuf *sb) {
    sb->cap  = 256;
    sb->len  = 0;
    sb->data = (char *)malloc(sb->cap);
    if (sb->data) sb->data[0] = '\0';
}

void sb_free(StrBuf *sb) {
    free(sb->data);
    sb->data = NULL;
    sb->len  = 0;
    sb->cap  = 0;
}

static bool sb_ensure(StrBuf *sb, size_t extra) {
    if (!sb->data) {
        sb_init(sb);
        if (!sb->data) return false;
    }
    size_t needed = sb->len + extra + 1;
    if (needed <= sb->cap) return true;
    size_t new_cap = sb->cap * 2;
    while (new_cap < needed) new_cap *= 2;
    char *grown = (char *)realloc(sb->data, new_cap);
    if (!grown) return false;
    sb->data = grown;
    sb->cap  = new_cap;
    return true;
}

bool sb_append_n(StrBuf *sb, const char *s, size_t n) {
    if (!s || n == 0) return true;
    if (!sb_ensure(sb, n)) return false;
    memcpy(sb->data + sb->len, s, n);
    sb->len += n;
    sb->data[sb->len] = '\0';
    return true;
}

bool sb_append(StrBuf *sb, const char *s) {
    if (!s) return true;
    return sb_append_n(sb, s, strlen(s));
}

bool sb_appendf(StrBuf *sb, const char *fmt, ...) {
    va_list args, args_copy;
    va_start(args, fmt);
    va_copy(args_copy, args);
    int needed = vsnprintf(NULL, 0, fmt, args);
    va_end(args);
    if (needed < 0) {
        va_end(args_copy);
        return false;
    }
    if (!sb_ensure(sb, (size_t)needed)) {
        va_end(args_copy);
        return false;
    }
    vsnprintf(sb->data + sb->len, (size_t)needed + 1, fmt, args_copy);
    va_end(args_copy);
    sb->len += (size_t)needed;
    return true;
}

bool sb_append_json_str(StrBuf *sb, const char *s) {
    if (!s) return sb_append(sb, "\"\"");
    if (!sb_append_n(sb, "\"", 1)) return false;
    for (const unsigned char *p = (const unsigned char *)s; *p; ++p) {
        switch (*p) {
            case '"':  if (!sb_append(sb, "\\\"")) return false; break;
            case '\\': if (!sb_append(sb, "\\\\")) return false; break;
            case '\b': if (!sb_append(sb, "\\b"))  return false; break;
            case '\f': if (!sb_append(sb, "\\f"))  return false; break;
            case '\n': if (!sb_append(sb, "\\n"))  return false; break;
            case '\r': if (!sb_append(sb, "\\r"))  return false; break;
            case '\t': if (!sb_append(sb, "\\t"))  return false; break;
            default:
                if (*p < 0x20) {
                    if (!sb_appendf(sb, "\\u%04x", *p)) return false;
                } else {
                    if (!sb_append_n(sb, (const char *)p, 1)) return false;
                }
                break;
        }
    }
    return sb_append_n(sb, "\"", 1);
}

/* ==========================================================================
 * Lightweight JSON Parser
 * ========================================================================== */
typedef struct {
    const char *p;
} JsonParser;

static void skip_ws(JsonParser *jp) {
    while (*jp->p == ' ' || *jp->p == '\t' || *jp->p == '\r' || *jp->p == '\n') {
        jp->p++;
    }
}

static JsonValue *parse_value(JsonParser *jp, int depth);

static char *parse_string_raw(JsonParser *jp) {
    if (*jp->p != '"') return NULL;
    jp->p++;
    StrBuf sb;
    sb_init(&sb);

    while (*jp->p && *jp->p != '"') {
        unsigned char c = (unsigned char)*jp->p++;
        if (c == '\\') {
            char esc = *jp->p++;
            if (!esc) { sb_free(&sb); return NULL; }
            switch (esc) {
                case '"':  sb_append_n(&sb, "\"", 1); break;
                case '\\': sb_append_n(&sb, "\\", 1); break;
                case '/':  sb_append_n(&sb, "/", 1);  break;
                case 'b':  sb_append_n(&sb, "\b", 1); break;
                case 'f':  sb_append_n(&sb, "\f", 1); break;
                case 'n':  sb_append_n(&sb, "\n", 1); break;
                case 'r':  sb_append_n(&sb, "\r", 1); break;
                case 't':  sb_append_n(&sb, "\t", 1); break;
                case 'u': {
                    unsigned int code = 0;
                    for (int i = 0; i < 4; ++i) {
                        char h = *jp->p++;
                        if (!isxdigit((unsigned char)h)) { sb_free(&sb); return NULL; }
                        code <<= 4;
                        if (h >= '0' && h <= '9') code |= (unsigned int)(h - '0');
                        else if (h >= 'a' && h <= 'f') code |= (unsigned int)(h - 'a' + 10);
                        else code |= (unsigned int)(h - 'A' + 10);
                    }
                    if (code < 0x80) {
                        char ch = (char)code;
                        sb_append_n(&sb, &ch, 1);
                    } else if (code < 0x800) {
                        char utf[2] = { (char)(0xC0 | (code >> 6)), (char)(0x80 | (code & 0x3F)) };
                        sb_append_n(&sb, utf, 2);
                    } else {
                        char utf[3] = {
                            (char)(0xE0 | (code >> 12)),
                            (char)(0x80 | ((code >> 6) & 0x3F)),
                            (char)(0x80 | (code & 0x3F))
                        };
                        sb_append_n(&sb, utf, 3);
                    }
                    break;
                }
                default:
                    sb_append_n(&sb, &esc, 1);
                    break;
            }
        } else {
            sb_append_n(&sb, (const char *)&c, 1);
        }
    }
    if (*jp->p != '"') {
        sb_free(&sb);
        return NULL;
    }
    jp->p++;
    return sb.data;
}

static JsonValue *alloc_val(JsonType type) {
    JsonValue *v = (JsonValue *)calloc(1, sizeof(JsonValue));
    if (v) v->type = type;
    return v;
}

static JsonValue *parse_array(JsonParser *jp, int depth) {
    jp->p++; /* skip '[' */
    JsonValue *arr = alloc_val(JSON_ARRAY);
    if (!arr) return NULL;
    size_t cap = 0;

    skip_ws(jp);
    if (*jp->p == ']') {
        jp->p++;
        return arr;
    }

    while (*jp->p) {
        JsonValue *item = parse_value(jp, depth + 1);
        if (!item) { json_free(arr); return NULL; }

        if (arr->u.array_val.count == cap) {
            size_t new_cap = cap == 0 ? 8 : cap * 2;
            JsonValue **grown = (JsonValue **)realloc(arr->u.array_val.items, new_cap * sizeof(JsonValue *));
            if (!grown) { json_free(item); json_free(arr); return NULL; }
            arr->u.array_val.items = grown;
            cap = new_cap;
        }
        arr->u.array_val.items[arr->u.array_val.count++] = item;

        skip_ws(jp);
        if (*jp->p == ',') {
            jp->p++;
        } else if (*jp->p == ']') {
            jp->p++;
            return arr;
        } else {
            json_free(arr);
            return NULL;
        }
    }
    json_free(arr);
    return NULL;
}

static JsonValue *parse_object(JsonParser *jp, int depth) {
    jp->p++; /* skip '{' */
    JsonValue *obj = alloc_val(JSON_OBJECT);
    if (!obj) return NULL;
    size_t cap = 0;

    skip_ws(jp);
    if (*jp->p == '}') {
        jp->p++;
        return obj;
    }

    while (*jp->p) {
        skip_ws(jp);
        char *key = parse_string_raw(jp);
        if (!key) { json_free(obj); return NULL; }

        skip_ws(jp);
        if (*jp->p != ':') { free(key); json_free(obj); return NULL; }
        jp->p++;

        JsonValue *val = parse_value(jp, depth + 1);
        if (!val) { free(key); json_free(obj); return NULL; }

        if (obj->u.object_val.count == cap) {
            size_t new_cap = cap == 0 ? 8 : cap * 2;
            JsonEntry *grown = (JsonEntry *)realloc(obj->u.object_val.entries, new_cap * sizeof(JsonEntry));
            if (!grown) { free(key); json_free(val); json_free(obj); return NULL; }
            obj->u.object_val.entries = grown;
            cap = new_cap;
        }
        obj->u.object_val.entries[obj->u.object_val.count].key   = key;
        obj->u.object_val.entries[obj->u.object_val.count].value = val;
        obj->u.object_val.count++;

        skip_ws(jp);
        if (*jp->p == ',') {
            jp->p++;
        } else if (*jp->p == '}') {
            jp->p++;
            return obj;
        } else {
            json_free(obj);
            return NULL;
        }
    }
    json_free(obj);
    return NULL;
}

static JsonValue *parse_value(JsonParser *jp, int depth) {
    if (depth > 64) return NULL;
    skip_ws(jp);
    char c = *jp->p;
    if (!c) return NULL;

    if (c == '{') return parse_object(jp, depth);
    if (c == '[') return parse_array(jp, depth);
    if (c == '"') {
        char *s = parse_string_raw(jp);
        if (!s) return NULL;
        JsonValue *v = alloc_val(JSON_STRING);
        if (!v) { free(s); return NULL; }
        v->u.str_val = s;
        return v;
    }
    if (strncmp(jp->p, "true", 4) == 0) {
        jp->p += 4;
        JsonValue *v = alloc_val(JSON_BOOL);
        if (v) v->u.bool_val = true;
        return v;
    }
    if (strncmp(jp->p, "false", 5) == 0) {
        jp->p += 5;
        JsonValue *v = alloc_val(JSON_BOOL);
        if (v) v->u.bool_val = false;
        return v;
    }
    if (strncmp(jp->p, "null", 4) == 0) {
        jp->p += 4;
        return alloc_val(JSON_NULL);
    }
    if (c == '-' || isdigit((unsigned char)c)) {
        char *endptr = NULL;
        double num = strtod(jp->p, &endptr);
        if (endptr == jp->p) return NULL;
        jp->p = endptr;
        JsonValue *v = alloc_val(JSON_NUMBER);
        if (v) v->u.num_val = num;
        return v;
    }
    return NULL;
}

JsonValue *json_parse(const char *input) {
    if (!input) return NULL;
    JsonParser jp = { .p = input };
    JsonValue *root = parse_value(&jp, 0);
    if (!root) return NULL;
    skip_ws(&jp);
    if (*jp.p != '\0') {
        json_free(root);
        return NULL;
    }
    return root;
}

void json_free(JsonValue *val) {
    if (!val) return;
    switch (val->type) {
        case JSON_STRING:
            free(val->u.str_val);
            break;
        case JSON_ARRAY:
            for (size_t i = 0; i < val->u.array_val.count; ++i) {
                json_free(val->u.array_val.items[i]);
            }
            free(val->u.array_val.items);
            break;
        case JSON_OBJECT:
            for (size_t i = 0; i < val->u.object_val.count; ++i) {
                free(val->u.object_val.entries[i].key);
                json_free(val->u.object_val.entries[i].value);
            }
            free(val->u.object_val.entries);
            break;
        default:
            break;
    }
    free(val);
}

const JsonValue *json_obj_get(const JsonValue *obj, const char *key) {
    if (!obj || obj->type != JSON_OBJECT || !key) return NULL;
    for (size_t i = 0; i < obj->u.object_val.count; ++i) {
        if (strcmp(obj->u.object_val.entries[i].key, key) == 0) {
            return obj->u.object_val.entries[i].value;
        }
    }
    return NULL;
}

bool json_has_key(const JsonValue *obj, const char *key) {
    return json_obj_get(obj, key) != NULL;
}

const char *json_get_str(const JsonValue *obj, const char *key, const char *fallback) {
    const JsonValue *v = json_obj_get(obj, key);
    if (!v || v->type != JSON_STRING) return fallback;
    return v->u.str_val;
}

double json_get_num(const JsonValue *obj, const char *key, double fallback) {
    const JsonValue *v = json_obj_get(obj, key);
    if (!v) return fallback;
    if (v->type == JSON_NUMBER) return v->u.num_val;
    if (v->type == JSON_STRING) {
        char *end = NULL;
        double d = strtod(v->u.str_val, &end);
        if (end != v->u.str_val) return d;
    }
    return fallback;
}

int json_get_int(const JsonValue *obj, const char *key, int fallback) {
    const JsonValue *v = json_obj_get(obj, key);
    if (!v) return fallback;
    if (v->type == JSON_NUMBER) return (int)v->u.num_val;
    if (v->type == JSON_STRING) {
        char *end = NULL;
        long d = strtol(v->u.str_val, &end, 10);
        if (end != v->u.str_val) return (int)d;
    }
    return fallback;
}


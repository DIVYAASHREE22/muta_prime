#include "muta_backend.h"
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <winsock2.h>
#include <ws2tcpip.h>
#include <process.h>
typedef SOCKET sock_t;
#define INVALID_SOCK INVALID_SOCKET
#define close_sock closesocket
#else
#include <arpa/inet.h>
#include <netinet/in.h>
#include <pthread.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>
typedef int sock_t;
#define INVALID_SOCK (-1)
#define close_sock close
#endif

static const char *g_google_client_id = DEFAULT_GOOGLE_CLIENT_ID;
static bool g_quiet_mode = false;

typedef struct {
    sock_t client;
} ClientTask;

static const char *http_status_text(int code) {
    switch (code) {
        case 200: return "OK";
        case 201: return "Created";
        case 204: return "No Content";
        case 400: return "Bad Request";
        case 401: return "Unauthorized";
        case 404: return "Not Found";
        case 405: return "Method Not Allowed";
        case 409: return "Conflict";
        case 500: return "Internal Server Error";
        case 501: return "Not Implemented";
        default:  return "OK";
    }
}

static int ci_strncasecmp(const char *a, const char *b, size_t n) {
    for (size_t i = 0; i < n; ++i) {
        unsigned char ca = (unsigned char)tolower((unsigned char)a[i]);
        unsigned char cb = (unsigned char)tolower((unsigned char)b[i]);
        if (ca != cb) return (int)ca - (int)cb;
        if (ca == '\0') return 0;
    }
    return 0;
}

static bool send_all(sock_t s, const char *buf, size_t len) {
    size_t sent = 0;
    while (sent < len) {
        int n = send(s, buf + sent, (int)(len - sent), 0);
        if (n <= 0) return false;
        sent += (size_t)n;
    }
    return true;
}

static void handle_client_socket(sock_t client) {

#ifdef _WIN32
    DWORD rcv_timeout = 15000;
    setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, (const char *)&rcv_timeout, sizeof(rcv_timeout));
#else
    struct timeval tv = { .tv_sec = 15, .tv_usec = 0 };
    setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
#endif

    size_t cap = 8192;
    size_t len = 0;
    char *raw = (char *)malloc(cap);
    if (!raw) { close_sock(client); return; }

    while (1) {
        char *hdr_end = (len > 0) ? strstr(raw, "\r\n\r\n") : NULL;
        while (!hdr_end) {
            if (len + 4096 >= cap) {
                if (cap > 1048576) break;
                cap *= 2;
                char *grown = (char *)realloc(raw, cap);
                if (!grown) { free(raw); close_sock(client); return; }
                raw = grown;
            }
            int r = recv(client, raw + len, 4096, 0);
            if (r <= 0) break;
            len += (size_t)r;
            raw[len] = '\0';
            hdr_end = strstr(raw, "\r\n\r\n");
        }

        if (!hdr_end) break;

        size_t header_bytes = (size_t)(hdr_end - raw) + 4;
        size_t content_length = 0;
        char accept_hdr[256] = {0};
        bool close_after = false;

        char *first_crlf = strstr(raw, "\r\n");
        if (!first_crlf) break;

        /* Check HTTP/1.0 default close */
        if (strstr(raw, "HTTP/1.0") != NULL && strstr(raw, "HTTP/1.0") < first_crlf) {
            close_after = true;
        }

        char *line = first_crlf + 2;
        while (line < hdr_end) {
            char *next = strstr(line, "\r\n");
            if (!next || next == line) break;
            size_t llen = (size_t)(next - line);
            if (llen > 15 && ci_strncasecmp(line, "Content-Length:", 15) == 0) {
                content_length = (size_t)strtoul(line + 15, NULL, 10);
            } else if (llen > 7 && ci_strncasecmp(line, "Accept:", 7) == 0) {
                const char *v = line + 7;
                while (*v == ' ' || *v == '\t') v++;
                size_t vlen = (size_t)(next - v);
                if (vlen >= sizeof(accept_hdr)) vlen = sizeof(accept_hdr) - 1;
                memcpy(accept_hdr, v, vlen);
                accept_hdr[vlen] = '\0';
            } else if (llen > 11 && ci_strncasecmp(line, "Connection:", 11) == 0) {
                const char *v = line + 11;
                while (*v == ' ' || *v == '\t') v++;
                size_t vlen = (size_t)(next - v);
                if (vlen >= 5 && ci_strncasecmp(v, "close", 5) == 0) close_after = true;
                else if (vlen >= 10 && ci_strncasecmp(v, "keep-alive", 10) == 0) close_after = false;
            }
            line = next + 2;
        }

        if (content_length > 10 * 1024 * 1024) content_length = 10 * 1024 * 1024;
        size_t total_needed = header_bytes + content_length;
        if (total_needed + 1 > cap) {
            char *grown = (char *)realloc(raw, total_needed + 1);
            if (!grown) { free(raw); close_sock(client); return; }
            raw = grown;
            cap = total_needed + 1;
        }
        while (len < total_needed) {
            int r = recv(client, raw + len, (int)(total_needed - len), 0);
            if (r <= 0) break;
            len += (size_t)r;
        }
        if (len < total_needed) break;

        /* Temporarily null-terminate request line and body safely */
        char saved_after_body = raw[total_needed];
        raw[total_needed] = '\0';

        HttpRequest req;
        memset(&req, 0, sizeof(req));
        snprintf(req.accept, sizeof(req.accept), "%s", accept_hdr);

        *first_crlf = '\0';
        char *sp1 = strchr(raw, ' ');
        if (sp1) {
            *sp1 = '\0';
            snprintf(req.method, sizeof(req.method), "%s", raw);
            char *target = sp1 + 1;
            char *sp2 = strchr(target, ' ');
            if (sp2) *sp2 = '\0';
            char *q = strchr(target, '?');
            if (q) {
                *q = '\0';
                snprintf(req.query, sizeof(req.query), "%s", q + 1);
            }
            snprintf(req.path, sizeof(req.path), "%s", target);
        }

        req.body     = raw + header_bytes;
        req.body_len = content_length;

        HttpResponse res;
        handle_http_request(&req, &res, g_google_client_id);

        StrBuf out;
        sb_init(&out);
        sb_appendf(&out,
            "HTTP/1.1 %d %s\r\n"
            "Content-Type: %s\r\n"
            "Content-Length: %zu\r\n"
            "Access-Control-Allow-Origin: *\r\n"
            "Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\n"
            "Access-Control-Allow-Headers: Content-Type, Accept, Authorization\r\n"
            "Connection: %s\r\n"
            "\r\n",
            res.status_code, http_status_text(res.status_code),
            res.content_type, res.body.len,
            close_after ? "close" : "keep-alive");

        bool sent_ok = send_all(client, out.data, out.len);
        if (sent_ok && res.body.len > 0) {
            sent_ok = send_all(client, res.body.data, res.body.len);
        }

        if (!g_quiet_mode) {
            printf("[%s] %s -> %d (%zu bytes)\n", req.method, req.path, res.status_code, res.body.len);
            fflush(stdout);
        }

        sb_free(&out);
        sb_free(&res.body);

        if (!sent_ok || close_after) break;

        /* Shift any pipelined bytes to start of buffer */
        raw[total_needed] = saved_after_body;
        size_t leftover = len - total_needed;
        if (leftover > 0) {
            memmove(raw, raw + total_needed, leftover);
        }
        len = leftover;
        raw[len] = '\0';
    }

    free(raw);
    close_sock(client);
}

#ifdef _WIN32
static unsigned __stdcall client_worker(void *arg) {
    ClientTask *task = (ClientTask *)arg;
    sock_t s = task->client;
    free(task);
    handle_client_socket(s);
    return 0;
}
#else
static void *client_worker(void *arg) {
    ClientTask *task = (ClientTask *)arg;
    sock_t s = task->client;
    free(task);
    handle_client_socket(s);
    return NULL;
}
#endif

int run_http_server(int port, const char *google_client_id) {
    if (google_client_id) g_google_client_id = google_client_id;
    const char *q = getenv("MUTA_QUIET");
    g_quiet_mode = (q && (q[0] == '1' || q[0] == 't' || q[0] == 'T'));

#ifdef _WIN32
    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        fprintf(stderr, "WSAStartup failed.\n");
        return 1;
    }
#endif

    sock_t srv = socket(AF_INET, SOCK_STREAM, 0);
    if (srv == INVALID_SOCK) {
        fprintf(stderr, "Failed to create socket.\n");
        return 1;
    }

    int opt = 1;
    setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, (const char *)&opt, sizeof(opt));

    struct sockaddr_in addr;
    memset(&addr, 0, sizeof(addr));
    addr.sin_family      = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_ANY);
    addr.sin_port        = htons((uint16_t)port);

    if (bind(srv, (struct sockaddr *)&addr, sizeof(addr)) != 0) {
        fprintf(stderr, "Failed to bind port %d. Is another server already running?\n", port);
        close_sock(srv);
        return 1;
    }

    if (listen(srv, SOMAXCONN) != 0) {
        fprintf(stderr, "Listen failed on port %d.\n", port);
        close_sock(srv);
        return 1;
    }

    printf("============================================================\n");
    printf("  MUTA-PRIMER C BACKEND SERVER (v%s)\n", MUTA_BACKEND_VERSION);
    printf("  Listening on: http://127.0.0.1:%d\n", port);
    printf("============================================================\n");
    fflush(stdout);

    while (1) {
        struct sockaddr_in cli_addr;
        socklen_t cli_len = sizeof(cli_addr);
        sock_t cli = accept(srv, (struct sockaddr *)&cli_addr, &cli_len);
        if (cli == INVALID_SOCK) continue;

        ClientTask *task = (ClientTask *)malloc(sizeof(ClientTask));
        if (!task) { close_sock(cli); continue; }
        task->client = cli;

#ifdef _WIN32
        uintptr_t th = _beginthreadex(NULL, 0, client_worker, task, 0, NULL);
        if (th == 0) {
            free(task);
            handle_client_socket(cli);
        } else {
            CloseHandle((HANDLE)th);
        }
#else
        pthread_t th;
        if (pthread_create(&th, NULL, client_worker, task) == 0) {
            pthread_detach(th);
        } else {
            free(task);
            handle_client_socket(cli);
        }
#endif
    }

    close_sock(srv);
#ifdef _WIN32
    WSACleanup();
#endif
    return 0;
}


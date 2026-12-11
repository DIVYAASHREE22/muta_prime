#include "muta_backend.h"
#include <stdio.h>
#include <stdlib.h>

int main(int argc, char **argv) {
    int port = 5000;
    const char *env_port = getenv("PORT");
    if (env_port && *env_port) {
        int p = atoi(env_port);
        if (p > 0 && p <= 65535) port = p;
    }
    if (argc > 1) {
        int p = atoi(argv[1]);
        if (p > 0 && p <= 65535) port = p;
    }

    const char *data_dir = getenv("MUTA_DATA_DIR");
    if (!data_dir || !*data_dir) data_dir = "data";

    const char *google_client_id = getenv("GOOGLE_CLIENT_ID");
    if (!google_client_id || !*google_client_id) {
        google_client_id = DEFAULT_GOOGLE_CLIENT_ID;
    }

    if (!storage_init(data_dir)) {
        fprintf(stderr, "Failed to initialize persistent storage in '%s'.\n", data_dir);
        return 1;
    }

    int rc = run_http_server(port, google_client_id);
    storage_shutdown();
    return rc;
}


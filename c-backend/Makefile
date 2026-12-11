CC = gcc
CFLAGS = -O2 -Wall -Wextra -Iinclude -std=c11 -D_POSIX_C_SOURCE=200809L
SRCS = src/main.c src/http_server.c src/routes.c src/storage.c src/primer.c src/thermo.c src/json.c src/sha256.c

ifeq ($(OS),Windows_NT)
	TARGET = muta_backend.exe
	LIBS = -lws2_32 -lwinhttp -lm
else
	TARGET = muta_backend
	LIBS = -lpthread -lm
endif

all: $(TARGET)

$(TARGET): $(SRCS) include/muta_backend.h
	$(CC) $(CFLAGS) -o $(TARGET) $(SRCS) $(LIBS)

clean:
	rm -f $(TARGET) muta_backend.exe muta_backend


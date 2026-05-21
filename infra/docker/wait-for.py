import socket
import sys
import time


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: python wait-for.py <host> <port> [timeout_seconds]", file=sys.stderr)
        return 1

    host = sys.argv[1]
    port = int(sys.argv[2])
    timeout = int(sys.argv[3]) if len(sys.argv) > 3 else 60
    deadline = time.time() + timeout

    while time.time() < deadline:
        try:
            with socket.create_connection((host, port), timeout=2):
                return 0
        except OSError:
            time.sleep(1)

    print(f"Timed out waiting for {host}:{port}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

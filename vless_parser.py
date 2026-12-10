import ipaddress
import re
import uuid
from urllib.parse import urlsplit, parse_qs


class VlessProfileError(ValueError):
    pass


def parse_vless_uri(uri):
    if not isinstance(uri, str):
        raise VlessProfileError("Profile must be text.")

    uri = uri.strip()

    if not uri or len(uri) > 8192:
        raise VlessProfileError("Invalid profile length.")

    if any(ord(char) < 32 for char in uri):
        raise VlessProfileError("Control characters are not permitted.")

    try:
        parsed = urlsplit(uri)

        if parsed.scheme.lower() != "vless":
            raise VlessProfileError("Only VLESS links are supported.")

        if parsed.fragment:
            # Fragment is a display name; it is not used in configuration.
            pass

        if parsed.password is not None:
            raise VlessProfileError("Password fields are not supported.")

        user_id = parsed.username
        if not user_id:
            raise VlessProfileError("Missing VLESS UUID.")

        user_id = str(uuid.UUID(user_id))

        host = parsed.hostname
        port = parsed.port

        if not host or not port or not 1 <= port <= 65535:
            raise VlessProfileError("Invalid server address or port.")

        if len(host) > 253:
            raise VlessProfileError("Server address is too long.")

        try:
            ipaddress.ip_address(host)
        except ValueError:
            if not re.fullmatch(
                r"(?=.{1,253}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)(?:\.(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?))*",
                host
            ):
                raise VlessProfileError("Invalid server hostname.")

        query = parse_qs(
            parsed.query,
            keep_blank_values=True,
            strict_parsing=False
        )

        allowed = {
            "type", "security", "sni", "fp", "alpn",
            "path", "host", "serviceName", "mode",
            "flow", "encryption", "pcs",
            "insecure", "allowInsecure"
        }

        unknown = set(query) - allowed
        if unknown:
            raise VlessProfileError(
                "Unsupported profile parameters: " +
                ", ".join(sorted(unknown))
            )

        def get_one(name, default=""):
            values = query.get(name, [default])
            if len(values) != 1:
                raise VlessProfileError(
                    "Repeated parameter: " + name
                )
            return values[0]

        transport = get_one("type", "tcp").lower()
        security = get_one("security", "none").lower()

        if transport not in {"tcp", "ws", "grpc"}:
            raise VlessProfileError("Unsupported transport.")

        if security not in {"tls", "none"}:
            raise VlessProfileError(
                "Unsupported security. REALITY requires a separate implementation."
            )

        if security != "tls":
            raise VlessProfileError(
                "This initial importer requires TLS security."
            )

        flow = get_one("flow")
        if flow not in {"", "xtls-rprx-vision"}:
            raise VlessProfileError("Unsupported VLESS flow.")

        if flow and transport != "tcp":
            raise VlessProfileError(
                "Vision flow requires TCP transport."
            )

        if get_one("encryption", "none") != "none":
            raise VlessProfileError(
                "Unsupported VLESS encryption setting."
            )

        # Legacy share-link flags are accepted only when explicitly safe.
        for flag in ("insecure", "allowInsecure"):
            if flag in query:
                value = get_one(flag).strip().lower()
                if value not in ("0", "false"):
                    raise VlessProfileError(
                        "Insecure TLS settings are not permitted."
                    )

        # Xray certificate pin: one or more SHA-256 hexadecimal hashes.
        pin_value = get_one("pcs").strip()
        pins = []

        if pin_value:
            raw_pins = pin_value.split(",")

            if len(raw_pins) > 8:
                raise VlessProfileError("Too many TLS certificate pins.")

            for raw_pin in raw_pins:
                pin = raw_pin.strip().replace(":", "").lower()

                if not re.fullmatch(r"[0-9a-f]{64}", pin):
                    raise VlessProfileError(
                        "Invalid TLS certificate pin. Expected SHA-256 hex."
                    )

                pins.append(pin)

        sni = get_one("sni") or host
        if len(sni) > 253:
            raise VlessProfileError("Invalid SNI hostname.")

        fingerprint = get_one("fp", "chrome")

        if fingerprint not in {
            "chrome", "firefox", "safari",
            "ios", "android", "edge", "randomized"
        }:
            raise VlessProfileError("Unsupported TLS fingerprint.")

        alpn_value = get_one("alpn")
        alpn = [
            item.strip()
            for item in alpn_value.split(",")
            if item.strip()
        ]

        if any(item not in {"h2", "http/1.1"} for item in alpn):
            raise VlessProfileError("Unsupported ALPN value.")

        path = get_one("path")
        ws_host = get_one("host")
        service_name = get_one("serviceName")
        mode = get_one("mode")

        if transport == "ws":
            if len(path) > 2048 or len(ws_host) > 253:
                raise VlessProfileError("WebSocket settings are too long.")

        if transport == "grpc":
            if not service_name or len(service_name) > 256:
                raise VlessProfileError(
                    "A valid gRPC serviceName is required."
                )

            if mode not in {"", "gun", "multi"}:
                raise VlessProfileError("Unsupported gRPC mode.")

        if transport != "ws" and (path or ws_host):
            raise VlessProfileError(
                "WebSocket parameters supplied for another transport."
            )

        if transport != "grpc" and (service_name or mode):
            raise VlessProfileError(
                "gRPC parameters supplied for another transport."
            )

        return {
            "protocol": "vless",
            "server": host,
            "port": port,
            "uuid": user_id,
            "transport": transport,
            "security": security,
            "sni": sni,
            "fingerprint": fingerprint,
            "alpn": alpn,
            "pinned_peer_cert_sha256": ",".join(pins),
            "flow": flow,
            "path": path,
            "host": ws_host,
            "service_name": service_name,
            "grpc_mode": mode
        }

    except VlessProfileError:
        raise
    except Exception:
        raise VlessProfileError("Invalid VLESS profile.")


if __name__ == "__main__":
    import sys

    if len(sys.argv) != 1:
        print("This parser accepts test input only through Python imports.")
        raise SystemExit(2)

    print("VLESS parser module loaded successfully.")

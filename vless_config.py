def build_xray_config(profile):
    if not isinstance(profile, dict):
        raise ValueError("Invalid profile")

    if profile.get("protocol") != "vless":
        raise ValueError("Only VLESS is supported")

    transport = profile.get("transport")

    if transport not in ("tcp", "ws", "grpc"):
        raise ValueError("Unsupported transport")

    if profile.get("security") != "tls":
        raise ValueError("TLS is required")

    user = {
        "id": profile["uuid"],
        "encryption": "none"
    }

    if profile.get("flow"):
        user["flow"] = profile["flow"]

    stream = {
        "network": transport,
        "security": "tls",
        "tlsSettings": {
            "serverName": profile["sni"],
            "fingerprint": profile["fingerprint"],
            "allowInsecure": False
        }
    }

    if profile.get("alpn"):
        stream["tlsSettings"]["alpn"] = profile["alpn"]

    if profile.get("pinned_peer_cert_sha256"):
        stream["tlsSettings"]["pinnedPeerCertSha256"] = (
            profile["pinned_peer_cert_sha256"]
        )

    if transport == "ws":
        ws = {"path": profile["path"]}

        if profile.get("host"):
            ws["headers"] = {"Host": profile["host"]}

        stream["wsSettings"] = ws

    elif transport == "grpc":
        stream["grpcSettings"] = {
            "serviceName": profile["service_name"],
            "multiMode": profile.get("grpc_mode") == "multi"
        }

    return {
        "log": {"loglevel": "warning"},
        "inbounds": [{
            "tag": "local-socks",
            "listen": "127.0.0.1",
            "port": 10808,
            "protocol": "socks",
            "settings": {
                "auth": "noauth",
                "udp": False
            }
        }],
        "outbounds": [
            {
                "tag": "vless-out",
                "protocol": "vless",
                "settings": {
                    "vnext": [{
                        "address": profile["server"],
                        "port": profile["port"],
                        "users": [user]
                    }]
                },
                "streamSettings": stream
            },
            {
                "tag": "direct",
                "protocol": "freedom"
            }
        ]
    }

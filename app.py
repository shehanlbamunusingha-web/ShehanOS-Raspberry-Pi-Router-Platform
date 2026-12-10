import json
from flask import Flask, render_template, jsonify, request
import subprocess
import re
import os
import time
import shutil

from vless_parser import parse_vless_uri, VlessProfileError
from vless_config import build_xray_config

app = Flask(__name__)

PAGES = {
    "dashboard": ("Dashboard", "Your complete network overview"),
    "devices": ("Connected Devices", "Monitor every connected wireless client"),
    "bandwidth": ("Traffic Monitor", "Live network traffic and interface statistics"),
    "network": ("Network Management", "WAN, LAN and wireless configuration"),
    "security": ("Security Centre", "Firewall and network protection status"),
    "system": ("System Monitor", "Raspberry Pi hardware and performance"),
    "settings": ("Administration", "Router configuration and system information"),
    "vless": ("VPN & Proxy", "Manage encrypted proxy connections and router traffic")
}


def command(args, timeout=5):
    try:
        result = subprocess.run(
            args, capture_output=True, text=True, timeout=timeout
        )
        return result.stdout.strip()
    except Exception:
        return ""


def service_status(name):
    result = command(["systemctl", "is-active", name])
    return result or "unknown"


def interface(name):
    output = command(["ip", "-br", "addr", "show", name])
    parts = output.split()
    match = re.search(r'(\d+\.\d+\.\d+\.\d+/\d+)', output)

    return {
        "name": name,
        "status": "Connected" if len(parts) > 1 and "UP" in parts else "Disconnected",
        "ip": match.group(1) if match else "Unavailable"
    }


def traffic():
    result = {}
    try:
        with open("/proc/net/dev") as file:
            for line in file.readlines()[2:]:
                if ":" not in line:
                    continue
                name, values = line.split(":", 1)
                values = values.split()
                if len(values) >= 9:
                    result[name.strip()] = {
                        "rx": int(values[0]),
                        "tx": int(values[8])
                    }
    except Exception:
        pass
    return result


def devices():
    output = command(["iw", "dev", "wlan0", "station", "dump"])
    neighbours = command(["ip", "neigh", "show", "dev", "wlan0"])

    # Read DHCP leases to obtain the names supplied by connected clients.
    lease_names = {}
    lease_files = [
        "/var/lib/misc/dnsmasq.leases",
        "/var/lib/dnsmasq/dnsmasq.leases",
        "/var/lib/dnsmasq/leases"
    ]

    for lease_file in lease_files:
        lease_output = command(["cat", lease_file])
        if not lease_output:
            continue

        for line in lease_output.splitlines():
            parts = line.split()
            if len(parts) < 4:
                continue

            mac = parts[1].lower()
            hostname = parts[3]

            if hostname == "*" or not re.fullmatch(
                r"[A-Za-z0-9._ -]{1,64}", hostname
            ):
                continue

            lease_names[mac] = hostname.strip()

    ip_map = {}
    for line in neighbours.splitlines():
        ip = re.search(r'(\d+\.\d+\.\d+\.\d+)', line)
        mac = re.search(r'lladdr\s+([0-9a-fA-F:]{17})', line)
        if ip and mac:
            ip_map[mac.group(1).lower()] = ip.group(1)

    result = []

    for block in re.split(r'(?=Station\s+)', output):
        match = re.search(r'Station\s+([0-9a-fA-F:]{17})', block)
        if not match:
            continue

        mac = match.group(1).lower()
        signal_match = re.search(r'signal:\s*(-?\d+)\s*dBm', block)
        rx_match = re.search(r'rx bytes:\s*(\d+)', block)
        tx_match = re.search(r'tx bytes:\s*(\d+)', block)
        rx_rate = re.search(r'rx bitrate:\s*(.+)', block)
        tx_rate = re.search(r'tx bitrate:\s*(.+)', block)

        signal = int(signal_match.group(1)) if signal_match else None

        if signal is None:
            quality = "Unavailable"
        elif signal >= -55:
            quality = "Excellent"
        elif signal >= -67:
            quality = "Good"
        elif signal >= -75:
            quality = "Fair"
        else:
            quality = "Weak"

        result.append({
            "name": lease_names.get(mac, "Unknown Device"),
            "mac": mac,
            "ip": ip_map.get(mac, "Pending"),
            "signal": signal,
            "quality": quality,
            "rx": int(rx_match.group(1)) if rx_match else 0,
            "tx": int(tx_match.group(1)) if tx_match else 0,
            "rx_rate": rx_rate.group(1).strip() if rx_rate else "Unavailable",
            "tx_rate": tx_rate.group(1).strip() if tx_rate else "Unavailable"
        })

    return result

def system_info():
    mem = {}

    try:
        with open("/proc/meminfo") as file:
            for line in file:
                parts = line.split()
                if len(parts) >= 2:
                    mem[parts[0].rstrip(":")] = int(parts[1])
    except Exception:
        pass

    total = mem.get("MemTotal", 0)
    available = mem.get("MemAvailable", 0)
    used = max(0, total - available)

    try:
        load = open("/proc/loadavg").read().split()[0]
    except Exception:
        load = "Unavailable"

    temp = command(["vcgencmd", "measure_temp"])
    if not temp:
        try:
            raw = open("/sys/class/thermal/thermal_zone0/temp").read().strip()
            temp = f"{int(raw) / 1000:.1f}°C"
        except Exception:
            temp = "Unavailable"
    else:
        temp = temp.replace("temp=", "").replace("'", "°")

    disk = shutil.disk_usage("/")

    return {
        "hostname": os.uname().nodename,
        "uptime": command(["uptime", "-p"]) or "Unavailable",
        "memory_total": round(total / 1024),
        "memory_used": round(used / 1024),
        "memory_percent": round(used * 100 / total) if total else 0,
        "load": load,
        "temperature": temp,
        "disk_total": round(disk.total / (1024 ** 3), 1),
        "disk_used": round(disk.used / (1024 ** 3), 1),
        "disk_percent": round(disk.used * 100 / disk.total) if disk.total else 0,
        "kernel": os.uname().release,
        "platform": os.uname().machine,
        "processor": command(["sh", "-c", "tr -d '\\0' </proc/device-tree/model"]) or "Raspberry Pi",
        "os": command(["sh", "-c", ". /etc/os-release 2>/dev/null; echo \"$PRETTY_NAME\""]) or "Linux"
    }


def network_info():
    ssid = "Unavailable"
    channel = "Unavailable"

    config_paths = [
        "/etc/hostapd/hostapd.conf",
        "/etc/hostapd.conf"
    ]

    for path in config_paths:
        try:
            with open(path) as file:
                for line in file:
                    if line.strip().startswith("ssid="):
                        ssid = line.strip().split("=", 1)[1]
        except Exception:
            pass

    wifi = command(["iw", "dev", "wlan0", "info"])
    channel_match = re.search(r'channel\s+(\d+)', wifi)
    if channel_match:
        channel = channel_match.group(1)

    gateway = command(["ip", "route", "show", "default"])
    gateway_match = re.search(r'default via (\S+)', gateway)

    return {
        "wan": interface("eth0"),
        "lan": interface("wlan0"),
        "ssid": ssid,
        "channel": channel,
        "gateway": gateway_match.group(1) if gateway_match else "Unavailable",
        "dns": command(["sh", "-c", "grep '^nameserver' /etc/resolv.conf | head -3"]) or "Unavailable",
        "hostapd": service_status("hostapd"),
        "dnsmasq": service_status("dnsmasq"),
        "network_manager": service_status("NetworkManager")
    }


def firewall_info():
    rules = command(["nft", "list", "ruleset"])
    return {
        "active": service_status("nftables") == "active" and bool(rules),
        "service": service_status("nftables"),
        "rules": rules[:9000] if rules else "No nftables rules could be read."
    }


def xray_manager_status():
    try:
        result = subprocess.run(
            [
                "sudo", "-n",
                "/usr/local/sbin/shehan-xray-manager"
            ],
            input='{"action":"status"}',
            capture_output=True,
            text=True,
            timeout=35
        )

        data = json.loads(result.stdout)

        if not isinstance(data, dict) or "ok" not in data:
            raise ValueError("Invalid controller response")

        if result.returncode != 0 or not data["ok"]:
            return {
                "available": False,
                "error": "Xray controller reported an error."
            }

        return {
            "available": True,
            "active": bool(data.get("active")),
            "enabled": bool(data.get("enabled")),
            "config_valid": bool(data.get("config_valid"))
        }

    except Exception:
        return {
            "available": False,
            "error": "Xray status is temporarily unavailable."
        }


@app.route("/api/vless/status")
def api_vless_status():
    data = xray_manager_status()
    return jsonify(data), 200 if data["available"] else 503




def xray_manager_request(payload, timeout=40):
    try:
        result = subprocess.run(
            ["sudo", "-n", "/usr/local/sbin/shehan-xray-manager"],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            timeout=timeout
        )
        data = json.loads(result.stdout)

        if not isinstance(data, dict):
            raise ValueError("Invalid controller response")

        if result.returncode != 0 or not data.get("ok"):
            return False, data.get("error", "Xray operation failed.")

        return True, data

    except Exception:
        return False, "Xray controller is unavailable."


@app.route("/api/vless/import", methods=["POST"])
def api_vless_import():
    if not request.is_json:
        return jsonify({"ok": False, "error": "Send a JSON request."}), 400

    body = request.get_json(silent=True)

    if not isinstance(body, dict) or set(body) != {"uri"}:
        return jsonify({"ok": False, "error": "Invalid request fields."}), 400

    uri = body.get("uri")

    try:
        profile = parse_vless_uri(uri)
        config = build_xray_config(profile)
    except VlessProfileError as error:
        return jsonify({"ok": False, "error": str(error)}), 400
    except Exception:
        return jsonify({"ok": False, "error": "Could not build configuration."}), 400

    ok, result = xray_manager_request(
        {"action": "install", "config": config},
        timeout=45
    )

    if not ok:
        return jsonify({"ok": False, "error": result}), 400

    return jsonify({
        "ok": True,
        "installed": True,
        "message": "Profile validated and installed. Press RUN to activate it."
    })


@app.route("/api/vless/activate", methods=["POST"])
def api_vless_activate():
    if request.get_json(silent=True) not in ({}, None):
        return jsonify({"ok": False, "error": "Invalid request."}), 400

    ok, result = xray_manager_request(
        {"action": "activate"},
        timeout=55
    )

    if not ok:
        return jsonify({"ok": False, "error": result}), 400

    return jsonify({"ok": True, "active": True})


@app.route("/api/vless/stop", methods=["POST"])
def api_vless_stop():
    if request.get_json(silent=True) not in ({}, None):
        return jsonify({"ok": False, "error": "Invalid request."}), 400

    ok, result = xray_manager_request(
        {"action": "stop"},
        timeout=40
    )

    if not ok:
        return jsonify({"ok": False, "error": result}), 400

    return jsonify({"ok": True, "active": False})


@app.route("/classic")
def home():
    return render_template(
        "page.html", page="dashboard",
        title="Dashboard", pages=PAGES
    )


@app.route("/<page>")
def section(page):
    if page not in PAGES:
        return "Page not found", 404

    return render_template(
        "page.html", page=page,
        title=PAGES[page][0], pages=PAGES
    )


def performance_info():
    """Lightweight live system readings for the performance gauges."""
    mem = {}

    try:
        with open("/proc/meminfo") as file:
            for line in file:
                parts = line.split()
                if len(parts) >= 2:
                    mem[parts[0].rstrip(":")] = int(parts[1])
    except Exception:
        pass

    total = mem.get("MemTotal", 0)
    available = mem.get("MemAvailable", 0)
    used = max(0, total - available)

    try:
        load = open("/proc/loadavg").read().split()[0]
    except Exception:
        load = "Unavailable"

    try:
        raw = open("/sys/class/thermal/thermal_zone0/temp").read().strip()
        temperature = f"{int(raw) / 1000:.1f}°C"
    except Exception:
        temperature = command(["vcgencmd", "measure_temp"])
        if temperature:
            temperature = temperature.replace("temp=", "").replace("'", "°")
        else:
            temperature = "Unavailable"

    disk = shutil.disk_usage("/")

    return {
        "memory_total": round(total / 1024),
        "memory_used": round(used / 1024),
        "memory_percent": round(used * 100 / total) if total else 0,
        "load": load,
        "temperature": temperature,
        "disk_total": round(disk.total / (1024 ** 3), 1),
        "disk_used": round(disk.used / (1024 ** 3), 1),
        "disk_percent": round(disk.used * 100 / disk.total) if disk.total else 0
    }


@app.route("/api/performance")
def api_performance():
    return jsonify({"system": performance_info()})


@app.route("/api/status")
def api_status():
    return jsonify({
        "system": system_info(),
        "network": network_info(),
        "devices": devices(),
        "traffic": traffic(),
        "firewall": firewall_info(),
        "time": time.strftime("%H:%M:%S"),
        "timestamp": time.time()
    })




def mother_router_info():
    """Read-only information about the upstream router on eth0."""

    route = command(["ip", "-4", "route", "show", "default"])
    gateway_match = re.search(r"\bvia\s+(\d{1,3}(?:\.\d{1,3}){3})", route)
    gateway = gateway_match.group(1) if gateway_match else None

    def probe(host, count):
        if not host:
            return {"reachable": False, "latency": None, "loss": None}

        try:
            result = subprocess.run(
                ["ping", "-n", "-c", str(count), "-W", "1", host],
                capture_output=True,
                text=True,
                timeout=4
            )
            output = result.stdout + "\n" + result.stderr

            loss_match = re.search(
                r"(\d+(?:\.\d+)?)%\s*packet loss", output
            )
            latency_match = re.search(
                r"=\s*[\d.]+/([\d.]+)/", output
            )

            loss = float(loss_match.group(1)) if loss_match else None
            latency = float(latency_match.group(1)) if latency_match else None

            return {
                "reachable": result.returncode == 0 and (loss is None or loss < 100),
                "latency": round(latency, 2) if latency is not None else None,
                "loss": loss
            }
        except Exception:
            return {"reachable": False, "latency": None, "loss": None}

    gateway_probe = probe(gateway, 2)
    internet_probe = probe("1.1.1.1", 1) if gateway_probe["reachable"] else {
        "reachable": False, "latency": None, "loss": None
    }

    neighbour = command(
        ["ip", "neigh", "show", gateway, "dev", "eth0"]
    ) if gateway else ""

    mac_match = re.search(
        r"\blladdr\s+([0-9a-fA-F:]{17})", neighbour
    )
    mac = mac_match.group(1).lower() if mac_match else "Unavailable"

    vendor = "Unknown"
    if mac.startswith("98:a9:42:"):
        vendor = "Guangzhou Tozed Kangwei Intelligent Technology Co., Ltd. (OUI registrant)"

    def read_sysfs(name):
        try:
            sysfs_path = "/sys/class/net/eth0/" + name
            with open(sysfs_path, "r") as sysfs_file:
                return sysfs_file.read().strip()
        except (OSError, IOError):
            return ""

    speed_value = read_sysfs("speed")
    speed_text = (
        speed_value + " Mbps"
        if speed_value.isdigit() and int(speed_value) > 0
        else "Unavailable"
    )

    duplex = read_sysfs("duplex")
    carrier = read_sysfs("carrier")
    wan = interface("eth0")

    dns_servers = []
    try:
        with open("/etc/resolv.conf") as f:
            for line in f:
                match = re.match(r"\s*nameserver\s+(\S+)", line)
                if match:
                    dns_servers.append(match.group(1))
    except Exception:
        pass

    if not gateway_probe["reachable"]:
        quality = "Disconnected"
        bars = 0
    else:
        latency = gateway_probe["latency"]
        loss = gateway_probe["loss"] or 0

        if loss >= 50:
            quality, bars = "Poor", 1
        elif latency is not None and latency <= 20 and loss == 0:
            quality, bars = "Excellent", 4
        elif latency is not None and latency <= 50 and loss <= 0:
            quality, bars = "Good", 3
        elif latency is not None and latency <= 100 and loss < 50:
            quality, bars = "Fair", 2
        else:
            quality, bars = "Poor", 1

    return {
        "gateway": gateway or "Unavailable",
        "gateway_status": "Connected" if gateway_probe["reachable"] else "Unreachable",
        "gateway_latency": gateway_probe["latency"],
        "packet_loss": gateway_probe["loss"],
        "internet_status": (
            "Reachable" if internet_probe["reachable"] else "Not confirmed"
        ),
        "internet_latency": internet_probe["latency"],
        "wan_ip": wan["ip"],
        "ethernet_status": "Connected" if carrier == "1" else "Disconnected",
        "link_speed": speed_text,
        "duplex": duplex.title() if duplex else "Unavailable",
        "mac": mac,
        "vendor": vendor,
        "dns": ", ".join(dns_servers) if dns_servers else "Unavailable",
        "quality": quality,
        "quality_bars": bars,
        "rx_errors": read_sysfs("statistics/rx_errors") or "Unavailable",
        "tx_errors": read_sysfs("statistics/tx_errors") or "Unavailable",
        "updated": time.strftime("%H:%M:%S")
    }


@app.route("/api/mother-router")
def api_mother_router():
    return jsonify(mother_router_info())


# SHEHAN_WIFI_MANAGEMENT_API
from werkzeug.security import check_password_hash

WIFI_ADMIN_HASH = "/etc/shehan-router-os/admin.hash"
WIFI_FAILURES = {}

def wifi_admin_ok():
    from flask import request
    import time
    # Reject cross-origin browser writes.
    origin = request.headers.get("Origin")
    if origin:
        expected = request.host_url.rstrip("/")
        if origin.rstrip("/") != expected:
            return False
    ip = request.remote_addr or "unknown"
    now = time.time()
    state = WIFI_FAILURES.get(ip, [0, 0])
    if state[1] > now:
        return False
    pin = request.headers.get("X-Admin-PIN", "")
    try:
        with open(WIFI_ADMIN_HASH) as f:
            valid = check_password_hash(f.read().strip(), pin)
    except Exception:
        valid = False
    if not valid:
        count = state[0] + 1
        WIFI_FAILURES[ip] = [count, now + 300 if count >= 5 else 0]
        return False
    WIFI_FAILURES.pop(ip, None)
    return True

def wifi_manager(payload):
    result = subprocess.run(
        ["sudo", "-n", "/usr/local/sbin/shehan-wifi-manager"],
        input=json.dumps(payload), capture_output=True,
        text=True, timeout=40
    )
    try:
        data = json.loads(result.stdout)
    except Exception:
        raise RuntimeError("Wi-Fi controller returned an invalid response")
    if result.returncode or not data.get("ok"):
        raise RuntimeError(data.get("error", "Wi-Fi operation failed"))
    return data

@app.route("/api/wifi/status")
def api_wifi_status():
    try:
        return jsonify(wifi_manager({"action": "status"}))
    except Exception:
        return jsonify({"ok": False, "error": "Wi-Fi status unavailable"}), 503

@app.route("/api/wifi/apply", methods=["POST"])
def api_wifi_apply():
    if not wifi_admin_ok():
        return jsonify({"ok": False, "error": "Administrator PIN rejected or temporarily locked."}), 403
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify({"ok": False, "error": "Invalid JSON request."}), 400
    try:
        return jsonify(wifi_manager({"action": "apply", **body}))
    except Exception as e:
        return jsonify({"ok": False, "error": str(e)}), 400

@app.route("/api/wifi/power", methods=["POST"])
def api_wifi_power():
    if not wifi_admin_ok():
        return jsonify({"ok": False, "error": "Administrator PIN rejected or temporarily locked."}), 403
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or set(body) != {"enabled"} or type(body["enabled"]) is not bool:
        return jsonify({"ok": False, "error": "Invalid request."}), 400
    try:
        return jsonify(wifi_manager({"action": "enable" if body["enabled"] else "disable"}))
    except Exception as e:
        return jsonify({"ok": False, "error": str(e)}), 400


@app.route("/")
def new_home():
    return render_template(
        "page.html",
        page="dashboard",
        title="Dashboard",
        pages=PAGES
    )

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)



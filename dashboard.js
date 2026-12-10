"use strict";

const $ = id => document.getElementById(id);
let previousTraffic = null;
let previousTime = null;
const historyDown = Array(36).fill(0);
const historyUp = Array(36).fill(0);

function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value ?? "--";
}

function setBar(id, value) {
    const element = $(id);
    if (element) element.style.width = Math.max(0, Math.min(100, Number(value) || 0)) + "%";
}


function updateGauge(ringId, value, displayId, displayValue, scaleMax = 100) {
    const rings = document.querySelectorAll(`[id="${ringId}"]`);
    const displays = document.querySelectorAll(`[id="${displayId}"]`);

    const numeric = Number(value);
    const valid = Number.isFinite(numeric);
    const percentage = valid
        ? Math.max(0, Math.min(100, numeric / scaleMax * 100))
        : 0;

    rings.forEach(ring => {
        const circumference = 326.73;
        ring.style.strokeDasharray = circumference;
        ring.style.strokeDashoffset =
            circumference * (1 - percentage / 100);
    });

    displays.forEach(display => {
        display.textContent = valid ? displayValue : "--";
    });
}
function updateGauges(system) {
    if (!system) return;

    const memory = Number(system.memory_percent);
    const storage = Number(system.disk_percent);
    const load = Number(system.load);
    const tempMatch = String(system.temperature || "").match(/-?[0-9]+(?:\.[0-9]+)?/);
    const temperature = tempMatch ? Number(tempMatch[0]) : NaN;

    updateGauge(
        "gauge-ram-ring",
        memory,
        "gauge-ram-value",
        Number.isFinite(memory) ? Math.round(memory) + "%" : "--"
    );

    updateGauge(
        "gauge-storage-ring",
        storage,
        "gauge-storage-value",
        Number.isFinite(storage) ? Math.round(storage) + "%" : "--"
    );

    // Raspberry Pi 3 has four CPU cores.
    // This is load average relative to four cores, not CPU utilisation.
    updateGauge(
        "gauge-cpu-ring",
        load,
        "gauge-cpu-value",
        Number.isFinite(load) ? load.toFixed(2) : "--",
        4
    );

    updateGauge(
        "gauge-temp-ring",
        temperature,
        "gauge-temp-value",
        Number.isFinite(temperature) ? temperature.toFixed(1) + "°" : "--",
        85
    );

    setText(
        "gauge-ram-detail",
        Number.isFinite(Number(system.memory_used)) &&
        Number.isFinite(Number(system.memory_total))
            ? system.memory_used + " / " + system.memory_total + " MB"
            : "Memory data unavailable"
    );

    setText(
        "gauge-storage-detail",
        Number.isFinite(Number(system.disk_used)) &&
        Number.isFinite(Number(system.disk_total))
            ? system.disk_used + " / " + system.disk_total + " GB"
            : "Storage data unavailable"
    );
}

function bytes(value) {
    if (!Number.isFinite(Number(value))) return "--";
    let n = Number(value);
    const units = ["B", "KB", "MB", "GB", "TB"];
    let i = 0;
    while (n >= 1024 && i < units.length - 1) {
        n /= 1024;
        i++;
    }
    return n.toFixed(1) + " " + units[i];
}

function speed(value) {
    return bytes(value) + "/s";
}

function safe(value) {
    return String(value ?? "--").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&#39;"
    })[char]);
}

function setStatus(id, status) {
    const element = $(id);
    if (!element) return;
    element.textContent = status;
    element.style.color = status === "Connected" || status === "ACTIVE" || status === "active"
        ? "#65dfb0" : "#ffb77c";
}

function renderDevices(list) {
    const body = $("device-table");
    if (!body) return;

    if (!list || list.length === 0) {
        body.innerHTML = '<tr><td colspan="7">No wireless clients are currently connected.</td></tr>';
        return;
    }

    body.innerHTML = list.map(device => {
        const signal = device.signal === null ? "Unavailable" : device.signal + " dBm";
        const qualityClass = ["Excellent", "Good"].includes(device.quality)
            ? "signal-good"
            : device.quality === "Fair" ? "signal-fair" : "signal-weak";

        return `<tr>
            <td><strong>${safe(device.name || "Unknown Device")}</strong><br>
                <small>${safe(device.mac)}</small></td>
            <td>${safe(device.ip)}</td>
            <td class="${qualityClass}">${safe(signal)}<br><small>${safe(device.quality)}</small></td>
            <td>${bytes(device.rx)}</td>
            <td>${bytes(device.tx)}</td>
            <td>↓ ${safe(device.rx_rate)}<br>↑ ${safe(device.tx_rate)}</td>
            <td><span class="badge">CONNECTED</span></td>
        </tr>`;
    }).join("");
}


function drawChart() {
    const canvas = $("traffic-chart");
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;

    const width = Math.max(260, rect.width);
    const height = canvas.clientHeight || 280;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(width * ratio) ||
        canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const values = [...historyDown, ...historyUp];
    const max = Math.max(1024, ...values) * 1.25;

    const left = 48;
    const right = width - 16;
    const top = 22;
    const baseY = height - 38;

    const plotWidth = right - left;
    const plotHeight = baseY - top;

    const depthX = Math.min(34, width * 0.075);
    const depthY = 19;

    function project(index, value, depth) {
        const t = index / (historyDown.length - 1);

        return {
            x: left + t * plotWidth + depth * depthX,
            y: baseY - (value / max) * (plotHeight - 12) - depth * depthY
        };
    }

    function formatAxis(value) {
        if (value >= 1024 * 1024) {
            return (value / (1024 * 1024)).toFixed(1) + " MB/s";
        }

        if (value >= 1024) {
            return (value / 1024).toFixed(0) + " KB/s";
        }

        return value.toFixed(0) + " B/s";
    }

    // Background
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "rgba(18, 35, 66, .18)");
    background.addColorStop(1, "rgba(5, 12, 27, .05)");

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    // Perspective floor
    ctx.beginPath();
    ctx.moveTo(left, baseY);
    ctx.lineTo(right, baseY);
    ctx.lineTo(right + depthX, baseY - depthY);
    ctx.lineTo(left + depthX, baseY - depthY);
    ctx.closePath();

    const floorGradient = ctx.createLinearGradient(0, baseY - depthY, 0, baseY);
    floorGradient.addColorStop(0, "rgba(48, 100, 170, .12)");
    floorGradient.addColorStop(1, "rgba(20, 45, 85, .02)");

    ctx.fillStyle = floorGradient;
    ctx.fill();

    // Horizontal perspective grid
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(115, 160, 225, .16)";

    for (let i = 0; i <= 4; i++) {
        const y = baseY - i * plotHeight / 4;

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.lineTo(right + depthX, y - depthY);
        ctx.stroke();

        if (i > 0) {
            ctx.fillStyle = "rgba(166, 190, 230, .65)";
            ctx.font = "10px sans-serif";
            ctx.textAlign = "right";
            ctx.fillText(formatAxis(max * i / 4), left - 7, y + 3);
        }
    }

    // Perspective vertical grid
    for (let i = 0; i <= 9; i++) {
        const x = left + plotWidth * i / 9;

        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, baseY);
        ctx.lineTo(x + depthX, baseY - depthY);
        ctx.stroke();
    }

    // Back wall edge
    ctx.strokeStyle = "rgba(120, 165, 230, .25)";
    ctx.beginPath();
    ctx.moveTo(left + depthX, top - depthY);
    ctx.lineTo(right + depthX, top - depthY);
    ctx.lineTo(right + depthX, baseY - depthY);
    ctx.stroke();

    function drawRibbon(data, colour, fillTop, fillBottom, depth) {
        const thickness = 0.30;

        const front = data.map((value, index) =>
            project(index, value, depth)
        );

        const rear = data.map((value, index) =>
            project(index, value, depth + thickness)
        );

        // 3D surface connecting the two depth planes
        ctx.beginPath();

        front.forEach((point, index) => {
            if (index === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
        });

        for (let i = rear.length - 1; i >= 0; i--) {
            ctx.lineTo(rear[i].x, rear[i].y);
        }

        ctx.closePath();

        const gradient = ctx.createLinearGradient(0, top, 0, baseY);
        gradient.addColorStop(0, fillTop);
        gradient.addColorStop(1, fillBottom);

        ctx.fillStyle = gradient;
        ctx.fill();

        // Front side face
        const firstFront = front[0];
        const firstRear = rear[0];
        const lastFront = front[front.length - 1];
        const lastRear = rear[rear.length - 1];

        ctx.fillStyle = fillBottom;

        ctx.beginPath();
        ctx.moveTo(firstFront.x, firstFront.y);
        ctx.lineTo(firstRear.x, firstRear.y);
        ctx.lineTo(firstRear.x, baseY - (depth + thickness) * depthY);
        ctx.lineTo(firstFront.x, baseY - depth * depthY);
        ctx.closePath();
        ctx.fill();

        // End face
        ctx.beginPath();
        ctx.moveTo(lastFront.x, lastFront.y);
        ctx.lineTo(lastRear.x, lastRear.y);
        ctx.lineTo(lastRear.x, baseY - (depth + thickness) * depthY);
        ctx.lineTo(lastFront.x, baseY - depth * depthY);
        ctx.closePath();
        ctx.fill();

        // Glowing front edge
        ctx.beginPath();

        front.forEach((point, index) => {
            if (index === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
        });

        ctx.strokeStyle = colour;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.shadowColor = colour;
        ctx.shadowBlur = 13;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Rear edge
        ctx.beginPath();

        rear.forEach((point, index) => {
            if (index === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
        });

        ctx.strokeStyle = colour;
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Live endpoint
        const last = front[front.length - 1];

        ctx.beginPath();
        ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = colour;
        ctx.shadowColor = colour;
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    // Download and upload are shown at different perspective depths.
    drawRibbon(
        historyDown,
        "#58aaff",
        "rgba(65, 150, 255, .55)",
        "rgba(65, 150, 255, .07)",
        0.40
    );

    drawRibbon(
        historyUp,
        "#38e5ba",
        "rgba(56, 229, 186, .42)",
        "rgba(56, 229, 186, .06)",
        0.02
    );

    // Time axis
    ctx.fillStyle = "rgba(166, 190, 230, .7)";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("OLDER", left, height - 7);
    ctx.textAlign = "right";
    ctx.fillText("LIVE", right, height - 7);
}

function render(data) {
    const system = data.system;
    const network = data.network;

    setStatus("wan-status", network.wan.status);
    setStatus("lan-status", network.lan.status);

    setText("wan-ip", network.wan.ip);
    setText("lan-ip", network.lan.ip);
    setText("device-count", data.devices.length);
    setText("cpu-load", system.load);
    setText("temperature", system.temperature);

    const memoryText = system.memory_used + " / " + system.memory_total + " MB";
    const storageText = system.disk_used + " / " + system.disk_total + " GB";

    setText("memory", memoryText);
    setText("memory-system", memoryText);
    setText("memory-detail", system.memory_percent + "% memory used");
    setText("storage", storageText);
    setText("storage-detail", system.disk_percent + "% storage used");
    setBar("memory-bar", system.memory_percent);
    setBar("storage-bar", system.disk_percent);

    setText("hostname", system.hostname);
    setText("uptime", system.uptime);
    setText("kernel", system.kernel);
    setText("platform", system.platform);
    setText("processor", system.processor);
    setText("os-name", system.os);

    setText("gateway", network.gateway);
    setText("ssid", network.ssid);
    setText("channel", network.channel);
    setText("hostapd", network.hostapd);
    setText("dnsmasq", network.dnsmasq);
    setText("network-manager", network.network_manager);
    setText("dns-info", network.dns);

    setText("topology-wan", network.wan.ip);
    setText("topology-lan", network.lan.ip);

    setText("firewall-status", data.firewall.active ? "ACTIVE" : "CHECK");
    setText("firewall-service", data.firewall.service);
    setText("firewall-available", data.firewall.rules.startsWith("No nftables") ? "Unavailable" : "Rules loaded");
    setText("firewall-rules", data.firewall.rules);

    setText("device-update", "Updated " + data.time);
    renderDevices(data.devices);

    const wan = data.traffic.eth0 || {rx: 0, tx: 0};
    const now = Number(data.timestamp);

    if (previousTraffic !== null && previousTime !== null) {
        const elapsed = Math.max(0.1, now - previousTime);
        const down = Math.max(0, (wan.rx - previousTraffic.rx) / elapsed);
        const up = Math.max(0, (wan.tx - previousTraffic.tx) / elapsed);

        historyDown.push(down);
        historyUp.push(up);
        historyDown.shift();
        historyUp.shift();

        document.querySelectorAll("#down-speed").forEach(element => {
            element.textContent = speed(down);
        });
        document.querySelectorAll("#up-speed").forEach(element => {
            element.textContent = speed(up);
        });
    }

    previousTraffic = wan;
    previousTime = now;

    setText("rx-total", bytes(wan.rx));
    setText("tx-total", bytes(wan.tx));
    drawChart();

    setText("last-update", "UPDATED " + data.time);
}


async function refreshMotherRouter() {
    if (!$("mother-router-panel")) return;

    try {
        const response = await fetch("/api/mother-router", {
            cache: "no-store"
        });
        if (!response.ok) throw new Error("Mother router API unavailable");

        const data = await response.json();

        setText("mother-gateway-status", data.gateway_status);
        setText("mother-gateway", data.gateway);
        setText("mother-wan-ip", data.wan_ip);
        setText("mother-mac", data.mac);
        setText("mother-vendor", data.vendor);
        setText("mother-latency",
            data.gateway_latency === null ? "Unavailable" : data.gateway_latency + " ms");
        setText("mother-loss",
            data.packet_loss === null ? "Unavailable" : data.packet_loss + "%");
        setText("mother-internet", data.internet_status);
        setText("mother-speed", data.link_speed);
        setText("mother-duplex", data.duplex);
        setText("mother-dns", data.dns);
        setText("mother-rx-errors", data.rx_errors);
        setText("mother-tx-errors", data.tx_errors);
        setText("mother-quality", data.quality);
        setText("mother-updated", "Updated " + data.updated);

        const bars = $("mother-quality-bars");
        if (bars) {
            bars.querySelectorAll("i").forEach((bar, index) => {
                bar.classList.toggle("active", index < data.quality_bars);
            });
        }

        const status = $("mother-gateway-status");
        if (status) {
            status.style.color = data.gateway_status === "Connected"
                ? "#65dfb0" : "#ffb77c";
        }
    } catch (error) {
        setText("mother-gateway-status", "UNAVAILABLE");
        setText("mother-quality", "Data unavailable");
        console.error("Mother router monitor:", error);
    }
}

async function refresh() {
    try {
        const response = await fetch("/api/status", {cache: "no-store"});
        if (!response.ok) throw new Error("Router API returned " + response.status);

        const data = await response.json();
        render(data);
    } catch (error) {
        setText("last-update", "ROUTER DATA UNAVAILABLE");
        console.error("Dashboard refresh:", error);
    }
}

let performanceRefreshInFlight = false;

async function refreshPerformance() {
    if (performanceRefreshInFlight) return;

    performanceRefreshInFlight = true;

    try {
        const response = await fetch("/api/performance", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Performance API returned " + response.status);
        }

        const data = await response.json();
        updateGauges(data.system);
    } catch (error) {
        console.error("Performance refresh:", error);
    } finally {
        performanceRefreshInFlight = false;
    }
}

function toggleMenu(event) {
    if (event) event.stopPropagation();
    const sidebar = $("sidebar");
    if (sidebar) sidebar.classList.toggle("open");
}

document.addEventListener("click", event => {
    const sidebar = $("sidebar");
    if (sidebar && sidebar.classList.contains("open") &&
        !sidebar.contains(event.target) &&
        !event.target.closest(".menu-button")) {
        sidebar.classList.remove("open");
    }
});

refresh();
setInterval(refresh, 5000);

// Live Performance Intelligence refresh
refreshPerformance();
setInterval(refreshPerformance, 2000);
refreshMotherRouter();
setInterval(refreshMotherRouter, 10000);
window.addEventListener("resize", drawChart);


// ============================================================
// VLESS MANAGER - LIVE XRAY STATUS
// ============================================================

async function refreshVlessStatus() {
    if (!$("vless-status")) return;

    try {
        const response = await fetch("/api/vless/status", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("VLESS status API unavailable");
        }

        const data = await response.json();

        setText("vless-status",
            data.active ? "Service Active" : "Stopped");

        setText("vless-service-status",
            data.active ? "Active" : "Inactive");

        setText("vless-service-enabled",
            data.enabled ? "Enabled" : "Disabled");

        setText("vless-action-message",
            data.config_valid
                ? "Configuration validated."
                : "Import a valid VLESS profile before starting.");

        const runButton = $("vless-run");
        const stopButton = $("vless-stop");

        if (runButton) {
            runButton.disabled = data.active || !data.config_valid;
        }

        if (stopButton) {
            stopButton.disabled = !data.active;
        }

        const status = $("vless-status");

        if (status) {
            status.style.color = data.active
                ? "#65dfb0" : "#ffb77c";
        }

    } catch (error) {
        setText("vless-status", "Unavailable");
        setText("vless-service-status", "Unavailable");
        setText("vless-service-enabled", "Unavailable");
        setText("vless-action-message", "Cannot retrieve Xray status.");
    }
}

refreshVlessStatus();
setInterval(refreshVlessStatus, 10000);


// ============================================================


// ============================================================
// VLESS MANAGER - PROFILE ACTIONS
// ============================================================

function vlessMessage(message) {
    setText("vless-action-message", message);
}

async function vlessPost(url, payload) {
    const response = await fetch(url, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(payload),
        cache: "no-store"
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
        throw new Error(data.error || "Request failed.");
    }

    return data;
}

function extractVlessLink(text) {
    const match = String(text || "").match(/vless:\/\/[^\s"'<>]+/i);
    return match ? match[0].replace(/[),;]+$/, "") : "";
}

async function importVlessProfile() {
    const button = $("vless-import");
    const textarea = $("vless-uri");
    const fileInput = $("vless-file");

    if (button) button.disabled = true;

    try {
        let uri = textarea ? textarea.value.trim() : "";

        if (uri) {
            uri = extractVlessLink(uri) || uri;
        } else if (fileInput && fileInput.files.length) {
            const file = fileInput.files[0];

            if (file.size === 0) {
                throw new Error("The selected file is empty.");
            }

            if (file.size > 16384) {
                throw new Error("File is too large. Maximum size is 16 KB.");
            }

            const extension = file.name.split(".").pop().toLowerCase();

            if (!["txt", "conf", "json"].includes(extension)) {
                throw new Error("Unsupported file. Select a .txt, .conf or .json file.");
            }

            vlessMessage("Reading selected profile...");
            const content = await file.text();

            if (extension === "json") {
                let parsed;

                try {
                    parsed = JSON.parse(content);
                } catch (_) {
                    throw new Error("Invalid JSON file. Check its formatting.");
                }

                if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)
                    || typeof parsed.uri !== "string") {
                    throw new Error(
                        'JSON profile must contain one string field named "uri" with a VLESS link.'
                    );
                }

                uri = extractVlessLink(parsed.uri) || parsed.uri.trim();
            } else {
                uri = extractVlessLink(content);
            }
        }

        if (!uri || !/^vless:\/\//i.test(uri)) {
            throw new Error(
                "No valid VLESS link found. Paste a link or select a supported profile file."
            );
        }

        vlessMessage("Validating and installing profile...");

        const result = await vlessPost("/api/vless/import", {uri});

        vlessMessage(result.message || "Profile installed. Press RUN to activate.");

        if (textarea) textarea.value = "";
        if (fileInput) fileInput.value = "";
        setText("vless-file-name", "No file selected");

        await refreshVlessStatus();

    } catch (error) {
        vlessMessage(error.message || "Profile import failed.");
    } finally {
        if (button) button.disabled = false;
    }
}

async function activateVless() {
    const button = $("vless-run");
    if (button) button.disabled = true;

    vlessMessage("Activating Xray. Please wait...");

    try {
        await vlessPost("/api/vless/activate", {});
        vlessMessage("Xray is active.");
    } catch (error) {
        vlessMessage(error.message);
    }

    await refreshVlessStatus();
}

async function stopVless() {
    const button = $("vless-stop");
    if (button) button.disabled = true;

    vlessMessage("Stopping Xray...");

    try {
        await vlessPost("/api/vless/stop", {});
        vlessMessage("Xray stopped.");
    } catch (error) {
        vlessMessage(error.message);
    }

    await refreshVlessStatus();
}

if ($("vless-import")) {
    $("vless-import").addEventListener("click", importVlessProfile);
}

if ($("vless-run")) {
    $("vless-run").addEventListener("click", activateVless);
}

if ($("vless-stop")) {
    $("vless-stop").addEventListener("click", stopVless);
}

if ($("vless-file")) {
    $("vless-file").addEventListener("change", function () {
        const file = this.files[0];
        setText("vless-file-name", file ? file.name : "No file selected");
    });
}


/* SHEHAN ROUTER OS - WI-FI MANAGEMENT */
(function () {
    const el = id => document.getElementById(id);
    const message = text => { if (el("wifi-message")) el("wifi-message").textContent = text; };

    async function request(url, method = "GET", body = null) {
        const headers = {};
        if (body !== null) headers["Content-Type"] = "application/json";
        if (method !== "GET") headers["X-Admin-PIN"] = el("wifi-admin-pin").value;
        const response = await fetch(url, {
            method, headers, body: body === null ? undefined : JSON.stringify(body),
            cache: "no-store"
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "Request failed");
        return data;
    }

    async function refresh() {
        try {
            const d = await request("/api/wifi/status");
            el("wifi-live-status").textContent = d.enabled ? "ACTIVE" : "DISABLED";
            el("wifi-state").textContent = d.enabled ? "Enabled" : "Disabled";
            el("wifi-current-ssid").textContent = d.ssid;
            el("wifi-current-channel").textContent = d.channel;
            el("wifi-current-clients").textContent = d.max_clients;
            el("wifi-ssid").value = d.ssid;
            el("wifi-channel").value = String(d.channel);
            el("wifi-max-clients").value = String(d.max_clients);
            el("wifi-hidden").checked = d.hidden;
            message("Wi-Fi status updated.");
        } catch (e) {
            message(e.message);
        }
    }

    async function apply() {
        const button = el("wifi-apply");
        button.disabled = true;
        message("Applying configuration. The access point may disconnect briefly...");
        try {
            const body = {
                ssid: el("wifi-ssid").value,
                channel: Number(el("wifi-channel").value),
                max_clients: Number(el("wifi-max-clients").value),
                hidden: el("wifi-hidden").checked
            };
            const password = el("wifi-password").value;
            if (password) body.password = password;
            const d = await request("/api/wifi/apply", "POST", body);
            el("wifi-password").value = "";
            message("Settings applied. Wi-Fi service is " + (d.enabled ? "active." : "not active."));
            await refresh();
        } catch (e) {
            message(e.message);
        } finally {
            button.disabled = false;
        }
    }

    async function power(enabled) {
        if (!enabled && !confirm("Disable the Wi-Fi access point? Wireless clients will disconnect.")) return;
        message(enabled ? "Enabling Wi-Fi..." : "Disabling Wi-Fi...");
        try {
            await request("/api/wifi/power", "POST", {enabled});
            message(enabled ? "Wi-Fi access point enabled." : "Wi-Fi access point disabled.");
            await refresh();
        } catch (e) {
            message(e.message);
        }
    }

    if (!el("wifi-management-panel")) return;
    el("wifi-apply").addEventListener("click", apply);
    if (el("wifi-enable")) el("wifi-enable").addEventListener("click", () => power(true));
    if (el("wifi-disable")) el("wifi-disable").addEventListener("click", () => power(false));
    el("wifi-refresh").addEventListener("click", refresh);
    refresh();
})();



/* SHEHAN DASHBOARD WIFI SWITCH */
(function () {
    "use strict";

    const toggle = document.getElementById("dashboard-wifi-toggle");
    if (!toggle) return;

    const indicator = document.getElementById("dashboard-wifi-indicator");
    const state = document.getElementById("dashboard-wifi-state");
    const ssid = document.getElementById("dashboard-wifi-ssid");
    const message = document.getElementById("dashboard-wifi-message");

    let changing = false;

    function showStatus(enabled, network) {
        toggle.checked = enabled;
        toggle.disabled = false;
        indicator.textContent = enabled ? "ONLINE" : "OFFLINE";
        indicator.className = "dashboard-wifi-indicator " +
            (enabled ? "online" : "offline");
        state.textContent = enabled ? "Wi-Fi is ON" : "Wi-Fi is OFF";
        ssid.textContent = enabled
            ? "Network: " + (network || "Pi Router")
            : "Wireless access point is disabled";
    }

    async function refreshDashboardWifi() {
        try {
            const response = await fetch("/api/wifi/status", {
                cache: "no-store"
            });
            const data = await response.json();
            if (!response.ok || !data.ok) {
                throw new Error(data.error || "Status unavailable");
            }
            showStatus(data.enabled, data.ssid);
            message.textContent = "Wi-Fi status updated.";
        } catch (error) {
            indicator.textContent = "UNKNOWN";
            indicator.className = "dashboard-wifi-indicator checking";
            state.textContent = "Unable to read Wi-Fi status";
            message.textContent = error.message;
        }
    }

    toggle.addEventListener("change", async function () {
        if (changing) return;

        const desired = toggle.checked;
        if (!desired &&
            !confirm("Turn OFF the Wi-Fi access point? Connected wireless devices will disconnect.")) {
            toggle.checked = true;
            return;
        }

        const pin = prompt("Enter your Shehan Router OS administrator PIN:");
        if (pin === null || pin.length === 0) {
            await refreshDashboardWifi();
            return;
        }

        changing = true;
        toggle.disabled = true;
        message.textContent = desired ? "Enabling Wi-Fi..." : "Disabling Wi-Fi...";

        try {
            const response = await fetch("/api/wifi/power", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Admin-PIN": pin
                },
                body: JSON.stringify({enabled: desired})
            });

            const data = await response.json();
            if (!response.ok || !data.ok) {
                throw new Error(data.error || "Wi-Fi operation failed");
            }

            showStatus(data.enabled, data.ssid);
            message.textContent = desired
                ? "Wi-Fi access point enabled."
                : "Wi-Fi access point disabled.";
        } catch (error) {
            message.textContent = error.message;
            await refreshDashboardWifi();
        } finally {
            changing = false;
            toggle.disabled = false;
        }
    });

    refreshDashboardWifi();
    window.setInterval(refreshDashboardWifi, 10000);
})();

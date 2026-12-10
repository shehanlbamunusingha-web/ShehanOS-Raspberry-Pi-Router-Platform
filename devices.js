function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";

    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(
        Math.floor(Math.log(bytes) / Math.log(1024)),
        units.length - 1
    );

    return (bytes / Math.pow(1024, index)).toFixed(1) + " " + units[index];
}

function signalClass(quality) {
    const classes = {
        "Excellent": "signal-excellent",
        "Good": "signal-good",
        "Fair": "signal-fair",
        "Weak": "signal-weak"
    };

    return classes[quality] || "";
}

async function updateDevices() {
    const body = document.getElementById("device-table-body");

    try {
        const response = await fetch("/api/devices", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Device API returned an error");
        }

        const data = await response.json();

        document.getElementById("total-devices").textContent = data.count;

        if (data.devices.length === 0) {
            body.innerHTML = `
                <tr>
                    <td colspan="7" class="device-empty">
                        No Wi-Fi clients are currently connected.
                    </td>
                </tr>`;
        } else {
            body.innerHTML = data.devices.map(device => {
                const signal = device.signal_dbm === null
                    ? "Unavailable"
                    : `${device.signal_dbm} dBm`;

                const signalText = device.signal_quality;
                const speed = `↓ ${device.rx_bitrate}<br>↑ ${device.tx_bitrate}`;

                return `
                    <tr>
                        <td>
                            <span class="device-mac">${device.mac}</span>
                            <span class="device-subtext">Wi-Fi client</span>
                        </td>
                        <td>${device.ip}</td>
                        <td>
                            <span class="device-signal ${signalClass(signalText)}">
                                ${signal}
                            </span>
                            <span class="device-subtext">${signalText}</span>
                        </td>
                        <td>${formatBytes(device.rx_bytes)}</td>
                        <td>${formatBytes(device.tx_bytes)}</td>
                        <td>${speed}</td>
                        <td><span class="device-status">CONNECTED</span></td>
                    </tr>`;
            }).join("");
        }

        document.getElementById("device-refresh-time").textContent =
            "Updated: " + new Date().toLocaleTimeString();

    } catch (error) {
        body.innerHTML = `
            <tr>
                <td colspan="7" class="device-empty">
                    Unable to retrieve connected device information.
                </td>
            </tr>`;
        console.error(error);
    }
}

updateDevices();
setInterval(updateDevices, 5000);

# 🚀 ShehanRouterOS

### A Custom Raspberry Pi-Based Router & Network Management Platform

\<p align="center">   \<strong>Turning a Raspberry Pi into an intelligent network management platform.\</strong> \</p>

\<p align="center">   \<img src="[https://img.shields.io/badge/Platform-Raspberry%20Pi-C51A4A?style=for-the-badge&logo=raspberrypi&logoColor=white](https://img.shields.io/badge/Platform-Raspberry%20Pi-C51A4A?style=for-the-badge\&logo=raspberrypi\&logoColor=white)" alt="Raspberry Pi">   \<img src="[https://img.shields.io/badge/Backend-Python-blue?style=for-the-badge&logo=python&logoColor=white](https://img.shields.io/badge/Backend-Python-blue?style=for-the-badge\&logo=python\&logoColor=white)" alt="Python">   \<img src="[https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JS-orange?style=for-the-badge](https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JS-orange?style=for-the-badge)" alt="Frontend">   \<img src="[https://img.shields.io/badge/OS-Linux-black?style=for-the-badge&logo=linux&logoColor=white](https://img.shields.io/badge/OS-Linux-black?style=for-the-badge\&logo=linux\&logoColor=white)" alt="Linux"> \</p>

---

## 🌐 Overview

**ShehanRouterOS** is a customised Raspberry Pi-based router platform developed to combine network connectivity, system monitoring and network administration within a unified web-based interface.

The platform integrates Linux networking services with a custom-built dashboard, transforming a Raspberry Pi into a compact and configurable network management solution.

## ✨ Core Features

\<table>
&#x20; \<tr>
&#x20;   \<td width="50%">
&#x20;     \<h3>📊 Network Dashboard\</h3>
&#x20;     \<ul>
&#x20;       \<li>Real-time network traffic monitoring\</li>
&#x20;       \<li>Upload and download speed visualisation\</li>
&#x20;       \<li>Network status overview\</li>
&#x20;     \</ul>
&#x20;   \</td>
&#x20;   \<td width="50%">
&#x20;     \<h3>📡 Wireless Networking\</h3>
&#x20;     \<ul>
&#x20;       \<li>Custom Wi-Fi access point\</li>
&#x20;       \<li>DHCP and DNS management\</li>
&#x20;       \<li>Ethernet-to-Wi-Fi internet sharing\</li>
&#x20;     \</ul>
&#x20;   \</td>
&#x20; \</tr>
&#x20; \<tr>
&#x20;   \<td width="50%">
&#x20;     \<h3>💻 System Monitoring\</h3>
&#x20;     \<ul>
&#x20;       \<li>CPU utilisation\</li>
&#x20;       \<li>RAM consumption\</li>
&#x20;       \<li>System temperature\</li>
&#x20;       \<li>Performance indicators\</li>
&#x20;     \</ul>
&#x20;   \</td>
&#x20;   \<td width="50%">
&#x20;     \<h3>🔌 Device Management\</h3>
&#x20;     \<ul>
&#x20;       \<li>Connected client monitoring\</li>
&#x20;       \<li>Network interface information\</li>
&#x20;       \<li>Network activity monitoring\</li>
&#x20;     \</ul>
&#x20;   \</td>
&#x20; \</tr>
\</table>

### 🔐 Proxy Technology

- V2Ray / VLESS-related integration components
- Support for proxy-based network connectivity

## 🧠 System Architecture

```text
                    INTERNET
                        |
                  Ethernet (WAN)
                        |
              +---------------------+
              |    Raspberry Pi     |
              |    ShehanRouterOS   |
              +---------------------+
                        |
              Linux Network Services
                 /      |       \
               DHCP    DNS      NAT
                 \      |       /
                  Wi-Fi Access Point
                        |
                Connected Devices
                        |
              Web Management Dashboard
```

## 🛠️ Technology Stack

| Component             | Technologies                  |
| :-------------------- | :---------------------------- |
| Hardware              | Raspberry Pi                  |
| Operating System      | Linux                         |
| Backend               | Python, Flask                 |
| Frontend              | HTML, CSS, JavaScript         |
| Networking            | DHCP, DNS, NAT, IP Forwarding |
| Wireless Access Point | Hostapd                       |
| DHCP / DNS Services   | dnsmasq                       |
| Proxy Components      | V2Ray / VLESS                 |

## 📦 Source Code

The public source package is available in this repository.

**Source package:** `ShehanRouterOS-Public.zip`

1. Download the ZIP package from this repository.
2. Extract the archive.
3. Explore the source code and deployment configuration files.

## 🎯 Development Objectives

- Develop a customised Linux-based router platform.
- Integrate wireless access point and routing services.
- Build a centralised network administration dashboard.
- Implement real-time network and hardware performance monitoring.
- Explore advanced networking and proxy technologies.

## 👨‍💻 Developer

**Shehan Lakshitha Bamunusinghe**

Electronics Engineering Technology Undergraduate
**Rajarata University of Sri Lanka**

*Interested in embedded systems, electronics, networking and intelligent engineering solutions.*

## 📄 Licence

Currently provided for educational and development purposes. A formal open-source licence may be added in a future release.

---

\<p align="center">   \<strong>ShehanRouterOS\</strong>   \<br>   Built with curiosity, engineering and innovation. ⚡ \</p>

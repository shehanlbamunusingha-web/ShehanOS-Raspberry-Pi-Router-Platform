# 🚀 ShehanRouterOS

### A Custom Raspberry Pi-Based Router & Network Management Platform

**Turning a Raspberry Pi into an intelligent network management platform.**

![Raspberry Pi](https://img.shields.io/badge/Platform-Raspberry%20Pi-C51A4A?style=for-the-badge&logo=raspberrypi&logoColor=white)
![Python](https://img.shields.io/badge/Backend-Python-blue?style=for-the-badge&logo=python&logoColor=white)
![Frontend](https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JS-orange?style=for-the-badge)
![Linux](https://img.shields.io/badge/OS-Linux-black?style=for-the-badge&logo=linux&logoColor=white)

---

## 🌐 Overview

**ShehanRouterOS** is a customised Raspberry Pi-based router platform developed to combine network connectivity, system monitoring and network administration within a unified web-based interface.

It integrates Linux networking services with a custom-built dashboard, transforming a Raspberry Pi into a compact and configurable network management solution.

## ✨ Core Features

### 📊 Network Dashboard
- Real-time network traffic monitoring
- Upload and download speed visualisation
- Network status overview

### 📡 Wireless Networking
- Custom Wi-Fi access point
- DHCP and DNS management
- Ethernet-to-Wi-Fi internet sharing

### 💻 System Monitoring
- CPU utilisation
- RAM consumption
- System temperature
- Performance indicators

### 🔌 Device Management
- Connected client monitoring
- Network interface information
- Network activity monitoring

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

| Component | Technologies |
|:---|:---|
| Hardware | Raspberry Pi |
| Operating System | Linux |
| Backend | Python, Flask |
| Frontend | HTML, CSS, JavaScript |
| Networking | DHCP, DNS, NAT, IP Forwarding |
| Wireless Access Point | Hostapd |
| DHCP / DNS | dnsmasq |
| Proxy Components | V2Ray / VLESS |

## 📦 Source Code

The public source package is available in this repository.

**Source package:** `ShehanRouterOS-Public.zip`

1. Download the ZIP package.
2. Extract the archive.
3. Explore the project source code and deployment configuration files.

## 🎯 Development Objectives

- Develop a customised Linux-based router platform.
- Integrate wireless access point and routing services.
- Build a centralised network administration dashboard.
- Implement real-time network and hardware performance monitoring.
- Explore advanced networking and proxy technologies.

## 👨‍💻 Developer

**Shehan Lakshitha Bamunusinghe**

Electronics Engineering Technology Undergraduate  
Rajarata University of Sri Lanka

*Interested in embedded systems, electronics, networking and intelligent engineering solutions.*

## 📄 Licence

Currently provided for educational and development purposes. A formal open-source licence may be added in a future release.

---

**ShehanRouterOS** ⚡  
*Built with curiosity, engineering and innovation.*

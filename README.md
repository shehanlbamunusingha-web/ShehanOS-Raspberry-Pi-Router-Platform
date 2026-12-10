# ShehanOS – Raspberry Pi Router Platform

A customised Raspberry Pi-based router and network management platform
with a web-based administration dashboard.

## Overview

ShehanOS is a software project designed to provide network management,
system monitoring and router administration through a web interface.

## Technologies

- Python
- Flask
- HTML5
- CSS3
- JavaScript
- REST API
- Linux
- Raspberry Pi

## Main Features

- Web-based router dashboard
- Network traffic monitoring
- Download and upload speed monitoring
- Network traffic visualisation
- Connected device monitoring
- CPU and RAM monitoring
- System temperature monitoring
- Router management interface
- VLESS configuration and parsing components

## Hardware

- Raspberry Pi 3B
- Ethernet connectivity
- Linux-based operating environment

## Project Structure

- app.py – Main Python application
- templates/ – Frontend HTML templates
- static/css/ – Stylesheets
- static/js/ – Frontend JavaScript
- vless_config.py – VLESS configuration component
- vless_parser.py – VLESS parsing component

## Installation

1. Clone this repository.
2. Install the required Python dependencies.
3. Configure the Raspberry Pi network interfaces.
4. Configure the application settings.
5. Start the Flask application.

## Author

Shehan Lakshitha Bamunusinghe

## Project Status

Development release.

## Wi-Fi Access Point and Network Gateway

The Raspberry Pi wireless interface can operate as a Wi-Fi access point.

- Access point management: hostapd
- DHCP and DNS: dnsmasq
- Wireless gateway: 10.3.141.1/24
- Client address range: 10.3.141.50–10.3.141.254
- Internet interface: Ethernet (eth0)
- IP forwarding: IPv4 forwarding
- Network address translation: nftables

### Persistent Wi-Fi Gateway Service

The project includes:

`deploy/systemd/shehan-wlan0-address.service`

Install the service on a compatible Raspberry Pi OS system:

```bash
sudo cp deploy/systemd/shehan-wlan0-address.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now shehan-wlan0-address.service
```

The service restores the wireless gateway address during startup.

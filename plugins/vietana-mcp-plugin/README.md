# VIETANA Travel Assistant MCP Plugin

This plugin exposes the **VIETANA AI Travel Gateway** over the open **Model Context Protocol (MCP)** standard via stdio.

## Features
- **Deterministic Custom Itinerary Engine**: Assembles complete day-by-day travel plans.
- **Verified Product Catalogues**: 52 tours, 228 attraction tickets, 82 packages, and 33 Indian/Jain dining spots.
- **Pricing Truth Contract**: Transparently differentiates published catalog rates from indicative package budget estimates.
- **Strict Data Sanitization**: Deep recursive filtering removes all confidential supplier buy rates, margins, and internal notes.
- **Lead Capture & WhatsApp Concierge**: Captures booking inquiries and generates 1-click WhatsApp handoffs to the VIETANA Operations Desk.

## Usage
Run the MCP server locally with:
```bash
node server.js
```
The server listens for standard line-delimited JSON-RPC messages on `stdin` and responds on `stdout`.

# OMEN Twin

Gemelo digital 3D en tiempo real y panel de control remoto móvil (PWA) diseñado a medida para **HP OMEN 16-n0xxx** (`AMD Ryzen 7 6800H`, `NVIDIA GeForce RTX 3050 Ti Laptop GPU 4 GB`, `16 GB DDR5-4800`, `WD PC SN810 512 GB NVMe`).

- **Backend nativo en Rust (`backend/`):** Axum + Tokio + WebSocket 1 Hz + `nvml-wrapper` + Win32 CoreAudio/GDI + WMI (hilo COM dedicado) + puente opcional LibreHardwareMonitor.
- **Frontend PWA 3D (`frontend/`):** React 18 + Three.js + React Three Fiber + Tailwind CSS v4 con estética *Obsidian Liquid Glass*.

## Roadmap de Pull Requests

1. **PR #1 (`feat/rust-telemetry-backend`):** Backend nativo en Rust (telemetría real, WebSocket 1 Hz, autenticación PIN, captura de pantalla GDI y reglas inteligentes).
2. **PR #2 (`feat/frontend-core-and-3d-twin`):** Scaffold PWA + gemelo digital 3D procedural interactivo del HP OMEN 16 (Luces, Calor FLIR, Rayos X/Flujo de aire, Explosión).
3. **PR #3 (`feat/liquid-glass-ui-and-telemetry-tabs`):** Interfaz *Liquid Glass* (bottom sheet móvil + dock escritorio) y pestañas de telemetría en vivo.
4. **PR #4 (`feat/remote-controls-replay-and-security`):** Controles remotos, seguridad PIN, emparejamiento QR, vista previa en vivo de escritorio, *Replay Térmico* y reglas automáticas.
5. **PR #5 (`chore/launchers-e2e-verification-and-docs`):** Launchers 1-clic, script de Firewall, verificación E2E en hardware real y documentación final.

# OMEN Twin

Gemelo digital 3D en tiempo real y control remoto móvil (**PWA**) diseñado específicamente para **HP OMEN 16-n0xxx** (`AMD Ryzen 7 6800H`, `NVIDIA GeForce RTX 3050 Ti Laptop GPU 4 GB`, `16 GB DDR5-4800`, `WD PC SN810 512 GB NVMe`, placa `HP 8A41`, batería `73,4 Wh`, `MediaTek Wi-Fi 6E` + `ProtonVPN`).

Inspirado en los monitores 3D *liquid glass* con cámara térmica, pero ampliado con **4 modos visuales**, **vista previa de escritorio en vivo dentro del portátil 3D**, **Replay térmico de 60 minutos**, **reglas inteligentes**, **control de brillo/volumen/procesos** y **seguridad con PIN + código QR**.

---

## Arquitectura

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| **Backend (`server/`)** | Node.js + TypeScript + Express 5 + WebSocket (`ws`) | API REST, streaming 1 Hz, worker persistente de PowerShell (`CoreAudio`, `WMI`, `GDI`), streaming `nvidia-smi`, historial circular de 60 min, reglas automáticas y auth por PIN |
| **Frontend 3D (`src/scene/`)** | React 18 + Three.js 0.170 + React Three Fiber + Drei + Postprocessing | Gemelo digital procedural del HP OMEN 16 (chasis, tapa con HUD dinámico / escritorio en vivo, teclado RGB 4 zonas, placa HP 8A41 interactiva, heatpipes, doble ventilador Tempest, flujo de aire) |
| **UI PWA (`src/components/`)** | Tailwind CSS v4 + Zustand + Lucide | Estética *Obsidian Liquid Glass*, hoja inferior arrastrable en móvil + dock lateral en PC, sparklines SVG, Replay bar y modales de seguridad |

> **Migración futura a Rust / Tauri:** el contrato REST + WebSocket entre `server/` y `src/` está completamente desacoplado. Si más adelante se quiere un `.exe` nativo en Rust (`axum` + `windows-rs` + `nvml-wrapper`), solo se sustituye la carpeta `server/` sin tocar el gemelo 3D ni la interfaz móvil.

---

## Inicio rápido (1 clic)

1. Haz doble clic en **`Iniciar-OmenTwin.bat`**.
2. Se abrirá automáticamente en tu PC en **`http://localhost:4789`**.
3. Pulsa el botón **`Móvil`** dentro de la app para ver el **código QR** y tu **PIN de 4 dígitos** (el PIN solo se muestra cuando accedes desde el propio PC por seguridad).

### Instalar como app en tu móvil (PWA)
- Escanea el QR con tu móvil conectado a la **misma red Wi-Fi**.
- **iOS (Safari):** *Compartir → Añadir a pantalla de inicio*.
- **Android (Chrome):** *Menú (⋮) → Instalar aplicación / Añadir a pantalla de inicio*.

### Sincronización real del teclado RGB (4 zonas HP OMEN 16)
Windows restringe la interfaz WMI del BIOS (`root\wmi\hpqBIntM`) a procesos elevados. Si quieres que los presets y colores por zona (`Z1–Z4`) cambien también el **teclado físico de tu laptop**, abre **`Iniciar-OmenTwin-Admin.bat`** y acepta el aviso de permisos de Windows (reemplaza automáticamente cualquier instancia previa en el puerto `4789`). En modo normal seguirá funcionando el RGB 3D reactivo a la temperatura y carga.

### ¿El móvil no logra conectar?
Ejecuta **`Permitir-Firewall.ps1`** en PowerShell **como Administrador** para añadir una regla entrante TCP en el puerto `4789` (solo en red **Privada**).

---

## Modo Pro opcional: LibreHardwareMonitor

OMEN Twin funciona al 100 % sin instalar software adicional (GPU RTX completa por `nvidia-smi`, 16 hilos CPU, RAM, batería, red, Wi-Fi, VPN, brillo, volumen, procesos y zona térmica ACPI).

Si además quieres **temperatura exacta Tctl/Tdie del Ryzen 7**, **vatios CPU**, **RPM reales de ambos ventiladores OMEN** y **temperaturas NVMe/RAM**:
1. Abre **LibreHardwareMonitor** como Administrador.
2. Ve a *Options → Remote Web Server → Run* (puerto `8085`).
3. OMEN Twin lo detectará automáticamente y cambiará el badge a **`LHM Pro`**.

---

## Comandos de desarrollo y verificación

```powershell
pnpm install          # Instalar dependencias
pnpm typecheck        # Comprobar tipos cliente + servidor
pnpm build            # Compilar Vite (dist/) y servidor (dist-server/)
pnpm test             # Ejecutar tests unitarios del backend
pnpm start            # Iniciar servidor en puerto 4789
```

Verificación E2E en vivo contra el hardware real (puerto aislado `4799`, sin ejecutar acciones destructivas):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\verify-e2e.ps1
```

---

## Historial de Pull Requests

| PR | Rama | Descripción |
|---|---|---|
| [PR #1](https://github.com/andresrodriiguez/omen-twin/pull/1) | `feat/telemetry-backend-ts` | Backend en tiempo real TypeScript, worker PowerShell persistente, `nvidia-smi`, LHM, WebSocket 1 Hz, auth PIN y reglas inteligentes |
| [PR #2](https://github.com/andresrodriiguez/omen-twin/pull/2) | `feat/3d-digital-twin-omen16` | Scaffold PWA y gemelo digital 3D procedural interactivo del HP OMEN 16 (Luces, Calor FLIR, Rayos X, Explosión) |
| [PR #3](https://github.com/andresrodriiguez/omen-twin/pull/3) | `feat/liquid-glass-ui-and-tabs` | Interfaz *Obsidian Liquid Glass* (`BottomSheet` móvil + dock PC), sparklines y pestañas en tiempo real |
| [PR #4](https://github.com/andresrodriiguez/omen-twin/pull/4) | `feat/remote-controls-replay-and-security` | Controles remotos (brillo, volumen, energía, procesos), PIN 4 dígitos, QR, vista de escritorio en vivo y *Replay Térmico* |
| [PR #5](https://github.com/andresrodriiguez/omen-twin/pull/5) | `chore/launchers-e2e-verification-and-docs` | Launchers 1-clic, script de Firewall, verificación E2E en hardware real y documentación final |
| PR #6 | `feat/omen-physical-keyboard-rgb` | Sincronización física real del teclado RGB 4 zonas HP OMEN (`hpqBIntM`), selectores `Z1–Z4`, RGB 3D vívido/térmico y `Iniciar-OmenTwin-Admin.bat` |

## Licencia

MIT — Andrés Rodríguez

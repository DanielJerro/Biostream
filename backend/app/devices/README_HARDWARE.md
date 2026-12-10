# BIOSTREAM Hardware Integration Architecture & SDK Guide

BIOSTREAM enforces strict separation between **real hardware streams** and **SIMULATED / DEMO streams**. A device is never reported as `connected` unless a live SDK handle or LSL inlet is established.

## Supported Integration Paths

1. **Lab Streaming Layer (`pylsl 1.19.1` installed)**
   - Works on Windows/macOS/Linux over localhost or LAN.
   - Supported modalities: EEG, EMG, ECG, Eye Tracking, Motion Capture, and Marker/TMS streams.
   - Usage: Start any LSL outlet (e.g., OpenBCI, BrainProducts, Pupil Labs LSL, Xsens LSL), then click **Discover Hardware** -> **Connect** on the LSL adapter in Device Manager.

2. **g.tec Unicorn Hybrid Black / g.tec GDS (`gtec_unicorn`, `gtec_gds`, `gtec_ble` installed)**
   - OS Requirements: Windows 10/11 x64 with Bluetooth LE dongle & g.tec Unicorn Suite / `UnicornPy` C++ runtime installed.
   - Channel Map: `Fz, C3, Cz, C4, Pz, PO7, Oz, PO8` @ `250 Hz` (`uV`).
   - Status: Adapter probes `UnicornPy.GetAvailableDevices()`; if the native Bluetooth driver is absent or unpaired, BIOSTREAM reports `disconnected` with the exact diagnostic reason.

3. **TMS TTL Trigger Interface (Pending Hardware Driver)**
   - Interface: `BaseDeviceAdapter` in `backend/app/devices/base.py`.
   - To integrate: Implement `read_samples()` reading rising-edge 5V TTL pulses via NI-DAQmx, parallel port, or FTDI USB serial and emit `events` with hardware `t_device_ns` timestamps.

4. **Eye Trackers (Tobii Pro SDK / Pupil Labs)**
   - Connect via LSL Gaze outlet or implement `EyeTrackerAdapter` subclassing `BaseDeviceAdapter` emitting `[Gaze_X, Gaze_Y, Pupil_L_mm, Pupil_R_mm, Confidence]`.

5. **Motion Capture & Force Plates (OptiTrack NatNet / Vicon / AMTI / Bertec)**
   - Implement a UDP/LSL adapter emitting 18 anatomical joints (`54` float64 coordinates in meters, Y-up) and `[Fz_Left_N, Fz_Right_N, F_AP_N, CoP_X_m, CoP_Y_m]`.

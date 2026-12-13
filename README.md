# ReverbRooms

Native iOS SwiftUI + Accelerate (`vDSP`) app for capturing real room acoustics with an iPhone microphone and Bluetooth speaker, calibrating out hardware coloration, analyzing room dynamics, and playing audio inside the captured space in real time.

## GitHub Actions CI Build (No Mac Required)

1. Create a GitHub repository and push `main`.
2. Open the **Actions** tab and run/wait for the **iOS Build** workflow (`macos-15` + `xcodegen`).
3. Download the `ReverbRooms-unsigned-ipa` artifact (`ReverbRooms-unsigned.ipa`) and sign/sideload it to your iPhone (e.g. AltStore, Sideloadly, or your Apple Developer signing tool).

## Capture Workflow

1. **Connect Bluetooth Speaker** (uses A2DP playback + built-in iPhone `.measurement` mic to avoid HFP call-quality degradation).
2. **Step 1 — Near-Field Calibration**: Hold the speaker ~15 cm from the iPhone mic and run the calibration sweep to strip out speaker + mic frequency coloration.
3. **Step 2 — Multi-Position Capture**: Place the speaker in the room, tap spots on the floorplan, and record logarithmic sine sweeps.
4. **Dynamics & Live Room**: Inspect 3D waterfall decay, ETC reflection radar, and drag the listener across the room to hear real-time stereo interpolated convolution reverb (or export `.wav` IRs).

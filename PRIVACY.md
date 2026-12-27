# Privacy Policy — ReverbRooms

**Effective Date:** December 26, 2026  
**Developer:** Timothy Gee (`timspin@gmail.com`)

## Summary
ReverbRooms processes audio, room profiles, and augmented reality (AR) room maps **entirely on your device**. We do **not** operate user accounts, tracking SDKs, advertising networks, or remote analytics servers, and we do **not** collect, sell, or share your personal data.

## Permissions Used
- **Microphone (`NSMicrophoneUsageDescription`):** Used locally to calibrate your speaker, capture room impulse responses, and power real-time **Speak Live** playback and **Mic Live** AR wave reactivity. Audio stays on your device unless you explicitly export or share a `.WAV` file using the iOS Share Sheet.
- **Camera (`NSCameraUsageDescription`):** Used locally by Apple ARKit to display 3D standing-wave visualizations inside rooms you record. Camera frames are never recorded, stored remotely, or transmitted off your device.
- **Bluetooth (`NSBluetoothAlwaysUsageDescription`):** Used to play acoustic test sweeps through your connected Bluetooth speaker.

## Data Storage & Export
- Saved room profiles and optional `ARWorldMap` files are stored locally on your device.
- You can delete any recorded room directly inside the app at any time.
- Deleting the app removes all locally stored data.

## Third-Party Acoustic Assets
ReverbRooms bundles publicly licensed, attributed acoustic impulse responses from:
- **OpenAIR Library** (Audiolab, University of York — CC BY)
- **MIT Impulse Response Survey** (Traer & McDermott, PNAS 2016 — CC BY 4.0)
- **RWTH Aachen AIR Database v1.4** (Jeub et al. — MIT License)

## Contact
If you have any questions about this policy, email **timspin@gmail.com**.

import SwiftUI
import UniformTypeIdentifiers

struct WAVExportFile: Transferable {
    let filename: String
    let data: Data

    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .wav) { item in
            item.data
        }
        .suggestedFileName { $0.filename }
    }
}

struct ContentView: View {
    @EnvironmentObject var store: RoomStore
    @EnvironmentObject var audio: AudioEngineManager

    @State private var selectedTab: Int = 0
    @State private var selectedSpotName: String = "Center"
    @State private var spotCoords: (Double, Double) = (0.50, 0.58)
    @State private var newRoomName: String = ""
    @State private var showNewRoomAlert: Bool = false

    // Live Room shaping parameters
    @State private var decayScale: Float = 1.0
    @State private var damping: Float = 0.25
    @State private var stereoWidth: Float = 0.75

    private let presetSpots: [(String, Double, Double)] = [
        ("Center", 0.50, 0.58),
        ("Near", 0.50, 0.34),
        ("Corner", 0.84, 0.82),
        ("Back Wall", 0.50, 0.88)
    ]

    var body: some View {
        TabView(selection: $selectedTab) {
            captureTab
                .tabItem { Label("Capture", systemImage: "waveform.and.mic") }
                .tag(0)

            dynamicsTab
                .tabItem { Label("Dynamics", systemImage: "chart.xyaxis.line") }
                .tag(1)

            liveRoomTab
                .tabItem { Label("Live Room", systemImage: "dot.radiowaves.left.and.right") }
                .tag(2)

            roomsTab
                .tabItem { Label("Rooms", systemImage: "square.stack.3d.up") }
                .tag(3)
        }
        .tint(Theme.cyan)
        .onChange(of: store.selectedRoomID) { _, _ in
            syncLiveRoom()
        }
        .onAppear {
            syncLiveRoom()
        }
        .alert("New Room", isPresented: $showNewRoomAlert) {
            TextField("e.g. Garage, Living Room", text: $newRoomName)
            Button("Create") {
                _ = store.createRoom(name: newRoomName)
                newRoomName = ""
            }
            Button("Cancel", role: .cancel) { newRoomName = "" }
        }
    }

    // MARK: - Tab 1: Capture

    private var captureTab: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    routeBanner

                    // Live Sound Orb
                    ZStack {
                        GlowingWaveOrb(
                            level: audio.inputLevel,
                            spectrum: audio.liveSpectrum,
                            waveform: audio.liveWaveform,
                            isActive: audio.isRecordingSweep
                        )
                        .frame(height: 190)

                        VStack(spacing: 4) {
                            Text(audio.isRecordingSweep ? "\(Int(audio.captureProgress * 100))%" : (store.selectedRoom?.name ?? "No Room"))
                                .font(.headline.monospacedDigit())
                                .foregroundStyle(.white)
                            Text(audio.statusMessage)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                    }
                    .cardStyle()

                    // Step 1: Near-field Calibration
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Label("Step 1 · Near-Field Calibration", systemImage: "ruler")
                                .font(.subheadline.bold())
                                .foregroundStyle(Theme.cyan)
                            Spacer()
                            if let cal = store.calibration {
                                Text("Calibrated (\(cal.speakerName))")
                                    .font(.caption2.bold())
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(Theme.mint.opacity(0.2))
                                    .foregroundStyle(Theme.mint)
                                    .clipShape(Capsule())
                            }
                        }

                        Text("Hold the Bluetooth speaker ~15 cm from the iPhone mic to strip out speaker & mic coloration before room sweeps.")
                            .font(.caption)
                            .foregroundStyle(.secondary)

                        Button {
                            audio.runSweepCapture(isCalibration: true, calibrationIR: nil) { ir, analysis, sr in
                                store.setCalibration(HardwareCalibration(
                                    speakerName: audio.outputRouteName,
                                    date: Date(),
                                    sampleRate: sr,
                                    irSamples: ir,
                                    spectrumDb: analysis.spectrumDb
                                ))
                            }
                        } label: {
                            Label(store.calibration == nil ? "Run Near-Field Calibration" : "Recalibrate Speaker", systemImage: "tuningfork")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(Theme.cyan)
                        .foregroundStyle(.black)
                        .disabled(audio.isRecordingSweep)
                    }
                    .cardStyle()

                    // Step 2: Multi-Position Room Sweep
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Label("Step 2 · Multi-Position Room Capture", systemImage: "mappin.and.ellipse")
                                .font(.subheadline.bold())
                                .foregroundStyle(Theme.violet)
                            Spacer()
                            Button("New Room") { showNewRoomAlert = true }
                                .font(.caption.bold())
                                .foregroundStyle(Theme.cyan)
                        }

                        if let room = store.selectedRoom {
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 8) {
                                    ForEach(presetSpots, id: \.0) { spot in
                                        let captured = room.positions.contains { $0.name == spot.0 }
                                        Button {
                                            selectedSpotName = spot.0
                                            spotCoords = (spot.1, spot.2)
                                        } label: {
                                            HStack(spacing: 4) {
                                                if captured {
                                                    Image(systemName: "checkmark.circle.fill")
                                                        .foregroundStyle(Theme.mint)
                                                }
                                                Text(spot.0)
                                            }
                                            .font(.caption.bold())
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 8)
                                            .background(selectedSpotName == spot.0 ? Theme.violet.opacity(0.35) : Color.white.opacity(0.06))
                                            .clipShape(Capsule())
                                            .overlay(Capsule().stroke(selectedSpotName == spot.0 ? Theme.violet : .clear, lineWidth: 1))
                                        }
                                        .foregroundStyle(.white)
                                    }
                                }
                            }

                            Button {
                                audio.runSweepCapture(isCalibration: false, calibrationIR: store.calibration?.irSamples) { ir, analysis, sr in
                                    let pos = CapturePosition(
                                        name: selectedSpotName,
                                        x: spotCoords.0,
                                        y: spotCoords.1,
                                        irSamples: ir,
                                        rt60: analysis.rt60,
                                        edt: analysis.edt,
                                        clarityC50: analysis.clarityC50,
                                        bandRT60: analysis.bandRT60,
                                        etcEnvelope: analysis.etcEnvelope,
                                        reflections: analysis.reflections,
                                        spectrumDb: analysis.spectrumDb
                                    )
                                    store.addOrUpdatePosition(pos, to: room.id, sampleRate: sr)
                                    syncLiveRoom()
                                }
                            } label: {
                                Label("Capture \"\(selectedSpotName)\" Sweep", systemImage: "record.circle")
                                    .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.borderedProminent)
                            .tint(Theme.violet)
                            .disabled(audio.isRecordingSweep)

                            if !room.positions.isEmpty {
                                Text("Captured spots: \(room.positions.map { "\($0.name) (\(String(format: "%.2fs", $0.rt60)))" }.joined(separator: " · "))")
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                    .cardStyle()
                }
                .padding()
            }
            .background(Theme.bg)
            .navigationTitle("ReverbRooms")
        }
    }

    private var routeBanner: some View {
        HStack(spacing: 10) {
            Image(systemName: audio.isBluetoothRoute ? "speaker.wave.2.circle.fill" : "iphone.radiowaves.left.and.right")
                .font(.title3)
                .foregroundStyle(audio.isBluetoothRoute ? Theme.mint : Theme.amber)
            VStack(alignment: .leading, spacing: 2) {
                Text("Output: \(audio.outputRouteName)")
                    .font(.caption.bold())
                Text(audio.isBluetoothRoute ? "A2DP Stereo Active · Built-in Measurement Mic" : "Connect a Bluetooth speaker for room sweeps")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            Button {
                audio.refreshRouteInfo()
            } label: {
                Image(systemName: "arrow.clockwise")
                    .font(.caption)
            }
            .foregroundStyle(Theme.cyan)
        }
        .cardStyle()
    }

    // MARK: - Tab 2: Dynamics

    private var dynamicsTab: some View {
        NavigationStack {
            ScrollView {
                if let room = store.selectedRoom, let pos = room.primaryPosition {
                    VStack(spacing: 16) {
                        // KPIs
                        HStack(spacing: 10) {
                            kpiPill("RT60", String(format: "%.2fs", pos.rt60), Theme.cyan)
                            kpiPill("EDT", String(format: "%.2fs", pos.edt), Theme.violet)
                            kpiPill("C50", String(format: "%.1fdB", pos.clarityC50), Theme.mint)
                            kpiPill("Type", room.acousticTag, Theme.amber)
                        }

                        VStack(alignment: .leading, spacing: 8) {
                            Label("3D Spectral Decay Waterfall", systemImage: "mountain.2")
                                .font(.subheadline.bold())
                                .foregroundStyle(Theme.cyan)
                            Waterfall3DView(spectrumDb: pos.spectrumDb, bandRT60: pos.bandRT60)
                                .frame(height: 190)
                        }
                        .cardStyle()

                        VStack(alignment: .leading, spacing: 8) {
                            Label("Energy-Time Curve & Wall Echo Radar", systemImage: "scope")
                                .font(.subheadline.bold())
                                .foregroundStyle(Theme.amber)
                            ETCRadarView(etcEnvelope: pos.etcEnvelope, reflections: pos.reflections)
                                .frame(height: 150)
                        }
                        .cardStyle()

                        VStack(alignment: .leading, spacing: 8) {
                            Label("Room Frequency Resonance & Band RT60", systemImage: "waveform.path.ecg")
                                .font(.subheadline.bold())
                                .foregroundStyle(Theme.mint)
                            FrequencyResonanceView(spectrumDb: pos.spectrumDb, bandRT60: pos.bandRT60)
                        }
                        .cardStyle()
                    }
                    .padding()
                } else {
                    ContentUnavailableView("No Room Captured Yet", systemImage: "waveform", description: Text("Capture a room sweep or select a room in the Rooms tab."))
                }
            }
            .background(Theme.bg)
            .navigationTitle("Room Dynamics")
        }
    }

    private func kpiPill(_ title: String, _ value: String, _ color: Color) -> some View {
        VStack(spacing: 4) {
            Text(title)
                .font(.caption2)
                .foregroundStyle(.secondary)
            Text(value)
                .font(.caption.bold().monospacedDigit())
                .foregroundStyle(color)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 10)
        .background(Theme.card)
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.cardBorder, lineWidth: 1))
    }

    // MARK: - Tab 3: Live Room

    private var liveRoomTab: some View {
        NavigationStack {
            ScrollView {
                if let room = store.selectedRoom {
                    VStack(spacing: 16) {
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Label("Walkable Acoustic Space", systemImage: "figure.walk")
                                    .font(.subheadline.bold())
                                    .foregroundStyle(Theme.mint)
                                Spacer()
                                Text(room.name)
                                    .font(.caption.bold())
                                    .foregroundStyle(.secondary)
                            }

                            WalkableFloorplanView(
                                speakerX: room.speakerX,
                                speakerY: room.speakerY,
                                listenerX: room.listenerX,
                                listenerY: room.listenerY,
                                positions: room.positions,
                                isPlaying: audio.isLiveMonitoring
                            ) { nx, ny in
                                store.updateListener(x: nx, y: ny, for: room.id)
                                syncLiveRoom()
                            }
                            .frame(height: 220)
                        }
                        .cardStyle()

                        // Audition + Live Mic
                        VStack(alignment: .leading, spacing: 12) {
                            Text("Audition Inside Room")
                                .font(.subheadline.bold())
                                .foregroundStyle(Theme.cyan)

                            HStack(spacing: 10) {
                                ForEach(AuditionPreset.allCases) { preset in
                                    Button {
                                        audio.triggerAudition(preset)
                                    } label: {
                                        Text(preset.rawValue)
                                            .font(.caption.bold())
                                            .frame(maxWidth: .infinity)
                                            .padding(.vertical, 10)
                                            .background(Theme.cyan.opacity(0.18))
                                            .foregroundStyle(Theme.cyan)
                                            .clipShape(RoundedRectangle(cornerRadius: 10))
                                    }
                                }
                            }

                            Toggle(isOn: Binding(
                                get: { audio.isLiveMicEnabled },
                                set: { enabled in
                                    if enabled && !audio.isLiveMonitoring {
                                        audio.startLiveMonitoring()
                                    }
                                    audio.setLiveMic(enabled)
                                }
                            )) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("Live Mic Monitor")
                                        .font(.subheadline.bold())
                                    Text("Use headphones to prevent acoustic feedback")
                                        .font(.caption2)
                                        .foregroundStyle(Theme.amber)
                                }
                            }
                            .tint(Theme.mint)

                            if audio.isLiveMonitoring {
                                Button("Stop Live Audio") {
                                    audio.stopLiveMonitoring()
                                }
                                .font(.caption.bold())
                                .foregroundStyle(.red)
                            }
                        }
                        .cardStyle()

                        // Shaping sliders + Export
                        VStack(spacing: 12) {
                            sliderRow("Wet / Dry", value: $audio.wetMix, range: 0...1)
                            sliderRow("Decay Scale", value: $decayScale, range: 0.35...1.35)
                            sliderRow("Wall Damping", value: $damping, range: 0...0.95)
                            sliderRow("Stereo Width", value: $stereoWidth, range: 0...1)

                            let wavItem = makeWAVExport(for: room)
                            ShareLink(item: wavItem, preview: SharePreview("\(room.name) Impulse Response")) {
                                Label("Export Stereo .WAV Impulse Response", systemImage: "square.and.arrow.up")
                                    .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.borderedProminent)
                            .tint(Theme.violet)
                        }
                        .cardStyle()
                        .onChange(of: decayScale) { _, _ in syncLiveRoom() }
                        .onChange(of: damping) { _, _ in syncLiveRoom() }
                        .onChange(of: stereoWidth) { _, _ in syncLiveRoom() }
                    }
                    .padding()
                }
            }
            .background(Theme.bg)
            .navigationTitle("Live Room")
        }
    }

    private func sliderRow(_ label: String, value: Binding<Float>, range: ClosedRange<Float>) -> some View {
        HStack {
            Text(label)
                .font(.caption.bold())
                .frame(width: 96, alignment: .leading)
            Slider(value: value, in: range)
                .tint(Theme.cyan)
            Text(String(format: "%.0f%%", value.wrappedValue * 100))
                .font(.caption.monospacedDigit())
                .foregroundStyle(.secondary)
                .frame(width: 44, alignment: .trailing)
        }
    }

    // MARK: - Tab 4: Rooms

    private var roomsTab: some View {
        NavigationStack {
            List {
                ForEach(store.rooms) { room in
                    Button {
                        store.selectRoom(room.id)
                    } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 4) {
                                HStack {
                                    Text(room.name)
                                        .font(.headline)
                                        .foregroundStyle(.white)
                                    if store.selectedRoom?.id == room.id {
                                        Image(systemName: "checkmark.seal.fill")
                                            .foregroundStyle(Theme.mint)
                                    }
                                }
                                Text("\(room.acousticTag) · \(room.positions.count) spots · RT60 \(String(format: "%.2fs", room.averageRT60))")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "waveform.circle.fill")
                                .font(.title2)
                                .foregroundStyle(Theme.cyan.opacity(0.8))
                        }
                        .padding(.vertical, 4)
                    }
                    .listRowBackground(Theme.card)
                }
                .onDelete(perform: store.deleteRoom)
            }
            .scrollContentBackground(.hidden)
            .background(Theme.bg)
            .navigationTitle("Saved Rooms")
            .toolbar {
                Button {
                    showNewRoomAlert = true
                } label: {
                    Image(systemName: "plus")
                }
            }
        }
    }

    // MARK: - Helpers

    private func syncLiveRoom() {
        guard let room = store.selectedRoom else { return }
        audio.updateRoomIR(room: room, decayScale: decayScale, damping: damping, stereoWidth: stereoWidth)
    }

    private func makeWAVExport(for room: RoomProfile) -> WAVExportFile {
        let stereo = AcousticDSP.interpolateStereoIR(
            positions: room.positions,
            listenerX: room.listenerX,
            listenerY: room.listenerY,
            decayScale: decayScale,
            damping: damping,
            stereoWidth: stereoWidth,
            sampleRate: room.sampleRate
        )
        let data = AcousticDSP.encodeWAV(left: stereo.left, right: stereo.right, sampleRate: room.sampleRate)
        let safeName = room.name.replacingOccurrences(of: " ", with: "_")
        return WAVExportFile(filename: "\(safeName)_IR.wav", data: data)
    }
}

private extension View {
    func cardStyle() -> some View {
        self
            .padding(14)
            .background(Theme.card)
            .clipShape(RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Theme.cardBorder, lineWidth: 1))
    }
}

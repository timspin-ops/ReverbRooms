import Foundation
import SwiftUI

struct ReflectionPeak: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var timeMs: Float
    var distanceMeters: Float
    var amplitudeDb: Float
}

struct CapturePosition: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var name: String
    var x: Double // Normalized 0.0...1.0
    var y: Double // Normalized 0.0...1.0
    var irSamples: [Float]
    var rt60: Float
    var edt: Float
    var clarityC50: Float
    var bandRT60: [Float]      // 6 octave bands: 125, 250, 500, 1k, 2k, 4k
    var etcEnvelope: [Float]   // 120 dB envelope samples (-80...0)
    var reflections: [ReflectionPeak]
    var spectrumDb: [Float]    // 64 log-spaced magnitude bins (-80...0)
}

struct HardwareCalibration: Codable, Equatable {
    var speakerName: String
    var date: Date
    var sampleRate: Double
    var irSamples: [Float]
    var spectrumDb: [Float]
}

struct RoomProfile: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var name: String
    var createdAt: Date = Date()
    var sampleRate: Double
    var speakerX: Double
    var speakerY: Double
    var listenerX: Double
    var listenerY: Double
    var positions: [CapturePosition]
    var acousticTag: String

    var averageRT60: Float {
        guard !positions.isEmpty else { return 0 }
        return positions.map(\.rt60).reduce(0, +) / Float(positions.count)
    }

    var primaryPosition: CapturePosition? {
        positions.first
    }
}

private struct PersistedStore: Codable {
    var rooms: [RoomProfile]
    var selectedRoomID: UUID?
    var calibration: HardwareCalibration?
}

@MainActor
final class RoomStore: ObservableObject {
    @Published var rooms: [RoomProfile] = []
    @Published var selectedRoomID: UUID?
    @Published var calibration: HardwareCalibration?

    private let fileURL: URL

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        self.fileURL = docs.appendingPathComponent("reverb_rooms_store.json")
        load()
        if rooms.isEmpty {
            seedDemoRooms()
        }
    }

    var selectedRoom: RoomProfile? {
        get {
            if let id = selectedRoomID, let match = rooms.first(where: { $0.id == id }) {
                return match
            }
            return rooms.first
        }
        set {
            guard let updated = newValue else { return }
            if let idx = rooms.firstIndex(where: { $0.id == updated.id }) {
                rooms[idx] = updated
                selectedRoomID = updated.id
                save()
            }
        }
    }

    func selectRoom(_ id: UUID) {
        selectedRoomID = id
        save()
    }

    func createRoom(name: String, sampleRate: Double = 48_000) -> RoomProfile {
        let room = RoomProfile(
            name: name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Captured Room" : name,
            sampleRate: sampleRate,
            speakerX: 0.5,
            speakerY: 0.2,
            listenerX: 0.5,
            listenerY: 0.65,
            positions: [],
            acousticTag: "Uncaptured"
        )
        rooms.insert(room, at: 0)
        selectedRoomID = room.id
        save()
        return room
    }

    func addOrUpdatePosition(_ pos: CapturePosition, to roomID: UUID, sampleRate: Double) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        if let pIdx = rooms[idx].positions.firstIndex(where: { $0.name == pos.name }) {
            rooms[idx].positions[pIdx] = pos
        } else {
            rooms[idx].positions.append(pos)
        }
        rooms[idx].sampleRate = sampleRate
        let analysisTag = AcousticDSP.classifyTag(rt60: rooms[idx].averageRT60, spectrumDb: pos.spectrumDb)
        rooms[idx].acousticTag = analysisTag
        save()
    }

    func updateListener(x: Double, y: Double, for roomID: UUID) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        rooms[idx].listenerX = min(0.95, max(0.05, x))
        rooms[idx].listenerY = min(0.95, max(0.05, y))
        save()
    }

    func updateSpeaker(x: Double, y: Double, for roomID: UUID) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        rooms[idx].speakerX = min(0.95, max(0.05, x))
        rooms[idx].speakerY = min(0.95, max(0.05, y))
        save()
    }

    func deleteRoom(at offsets: IndexSet) {
        let removedIDs = offsets.map { rooms[$0].id }
        rooms.remove(atOffsets: offsets)
        if let current = selectedRoomID, removedIDs.contains(current) {
            selectedRoomID = rooms.first?.id
        }
        save()
    }

    func deleteRoom(id: UUID) {
        rooms.removeAll { $0.id == id }
        if selectedRoomID == id {
            selectedRoomID = rooms.first?.id
        }
        save()
    }

    func setCalibration(_ cal: HardwareCalibration?) {
        calibration = cal
        save()
    }

    func save() {
        let payload = PersistedStore(rooms: rooms, selectedRoomID: selectedRoomID, calibration: calibration)
        do {
            let data = try JSONEncoder().encode(payload)
            try data.write(to: fileURL, options: [.atomic])
        } catch {
            // Keep UI resilient if disk write fails
        }
    }

    private func load() {
        guard let data = try? Data(contentsOf: fileURL),
              let decoded = try? JSONDecoder().decode(PersistedStore.self, from: data) else {
            return
        }
        rooms = decoded.rooms
        selectedRoomID = decoded.selectedRoomID ?? decoded.rooms.first?.id
        calibration = decoded.calibration
    }

    private func seedDemoRooms() {
        let sr: Double = 48_000
        let specs: [(String, Float, Float, Float, UInt64)] = [
            ("Warm Studio", 0.38, 0.45, 4.0, 101),
            ("Concrete Stairwell", 1.15, 0.72, 9.0, 202),
            ("Stone Cathedral", 2.10, 0.58, 18.0, 303)
        ]

        var seeded: [RoomProfile] = []
        for (name, rt60, bright, predelay, seed) in specs {
            let centerIR = AcousticDSP.synthesizeDemoIR(rt60: rt60, brightness: bright, predelayMs: predelay, sampleRate: sr, seed: seed)
            let cornerIR = AcousticDSP.synthesizeDemoIR(rt60: rt60 * 1.15, brightness: bright * 0.85, predelayMs: predelay + 4.5, sampleRate: sr, seed: seed + 17)
            let centerAnalysis = AcousticDSP.analyze(ir: centerIR, sampleRate: sr)
            let cornerAnalysis = AcousticDSP.analyze(ir: cornerIR, sampleRate: sr)

            let pos1 = CapturePosition(
                name: "Center",
                x: 0.50,
                y: 0.58,
                irSamples: centerIR,
                rt60: centerAnalysis.rt60,
                edt: centerAnalysis.edt,
                clarityC50: centerAnalysis.clarityC50,
                bandRT60: centerAnalysis.bandRT60,
                etcEnvelope: centerAnalysis.etcEnvelope,
                reflections: centerAnalysis.reflections,
                spectrumDb: centerAnalysis.spectrumDb
            )
            let pos2 = CapturePosition(
                name: "Corner",
                x: 0.82,
                y: 0.80,
                irSamples: cornerIR,
                rt60: cornerAnalysis.rt60,
                edt: cornerAnalysis.edt,
                clarityC50: cornerAnalysis.clarityC50,
                bandRT60: cornerAnalysis.bandRT60,
                etcEnvelope: cornerAnalysis.etcEnvelope,
                reflections: cornerAnalysis.reflections,
                spectrumDb: cornerAnalysis.spectrumDb
            )
            seeded.append(RoomProfile(
                name: name,
                sampleRate: sr,
                speakerX: 0.50,
                speakerY: 0.18,
                listenerX: 0.50,
                listenerY: 0.58,
                positions: [pos1, pos2],
                acousticTag: centerAnalysis.acousticTag
            ))
        }
        rooms = seeded
        selectedRoomID = seeded.first?.id
        save()
    }
}

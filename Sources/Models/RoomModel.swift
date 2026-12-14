import Foundation
import SwiftUI

struct ReflectionPeak: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var timeMs: Float
    var distanceMeters: Float
    var amplitudeDb: Float
}

enum SpaceType: String, Codable, CaseIterable, Equatable, Sendable {
    case indoor = "Indoor Room"
    case outdoor = "Outdoor Space"
}

struct CapturePosition: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var name: String
    var x: Double // Normalized 0.0...1.0
    var y: Double // Normalized 0.0...1.0
    var z: Double = 0.45 // Normalized 0.0...1.0 height
    var irSamples: [Float]
    var rt60: Float
    var edt: Float
    var clarityC50: Float
    var bandRT60: [Float]      // 6 octave bands: 125, 250, 500, 1k, 2k, 4k
    var etcEnvelope: [Float]   // 120 dB envelope samples (-80...0)
    var reflections: [ReflectionPeak]
    var spectrumDb: [Float]    // 64 log-spaced magnitude bins (-80...0)

    init(
        id: UUID = UUID(),
        name: String,
        x: Double,
        y: Double,
        z: Double = 0.45,
        irSamples: [Float],
        rt60: Float,
        edt: Float,
        clarityC50: Float,
        bandRT60: [Float],
        etcEnvelope: [Float],
        reflections: [ReflectionPeak],
        spectrumDb: [Float]
    ) {
        self.id = id
        self.name = name
        self.x = x
        self.y = y
        self.z = z
        self.irSamples = irSamples
        self.rt60 = rt60
        self.edt = edt
        self.clarityC50 = clarityC50
        self.bandRT60 = bandRT60
        self.etcEnvelope = etcEnvelope
        self.reflections = reflections
        self.spectrumDb = spectrumDb
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        name = try c.decode(String.self, forKey: .name)
        x = try c.decode(Double.self, forKey: .x)
        y = try c.decode(Double.self, forKey: .y)
        z = try c.decodeIfPresent(Double.self, forKey: .z) ?? 0.45
        irSamples = try c.decode([Float].self, forKey: .irSamples)
        rt60 = try c.decode(Float.self, forKey: .rt60)
        edt = try c.decode(Float.self, forKey: .edt)
        clarityC50 = try c.decode(Float.self, forKey: .clarityC50)
        bandRT60 = try c.decode([Float].self, forKey: .bandRT60)
        etcEnvelope = try c.decode([Float].self, forKey: .etcEnvelope)
        reflections = try c.decode([ReflectionPeak].self, forKey: .reflections)
        spectrumDb = try c.decode([Float].self, forKey: .spectrumDb)
    }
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
    var spaceType: SpaceType = .indoor
    var speakerX: Double
    var speakerY: Double
    var seatBX: Double = 0.78
    var seatBY: Double = 0.82
    var listenerX: Double
    var listenerY: Double
    var listenerZ: Double = 0.42
    var roomToneSamples: [Float]? = nil
    var positions: [CapturePosition]
    var acousticTag: String

    init(
        id: UUID = UUID(),
        name: String,
        createdAt: Date = Date(),
        sampleRate: Double,
        spaceType: SpaceType = .indoor,
        speakerX: Double,
        speakerY: Double,
        seatBX: Double = 0.78,
        seatBY: Double = 0.82,
        listenerX: Double,
        listenerY: Double,
        listenerZ: Double = 0.42,
        roomToneSamples: [Float]? = nil,
        positions: [CapturePosition],
        acousticTag: String
    ) {
        self.id = id
        self.name = name
        self.createdAt = createdAt
        self.sampleRate = sampleRate
        self.spaceType = spaceType
        self.speakerX = speakerX
        self.speakerY = speakerY
        self.seatBX = seatBX
        self.seatBY = seatBY
        self.listenerX = listenerX
        self.listenerY = listenerY
        self.listenerZ = listenerZ
        self.roomToneSamples = roomToneSamples
        self.positions = positions
        self.acousticTag = acousticTag
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        name = try c.decode(String.self, forKey: .name)
        createdAt = try c.decodeIfPresent(Date.self, forKey: .createdAt) ?? Date()
        sampleRate = try c.decode(Double.self, forKey: .sampleRate)
        spaceType = try c.decodeIfPresent(SpaceType.self, forKey: .spaceType) ?? .indoor
        speakerX = try c.decode(Double.self, forKey: .speakerX)
        speakerY = try c.decode(Double.self, forKey: .speakerY)
        seatBX = try c.decodeIfPresent(Double.self, forKey: .seatBX) ?? 0.78
        seatBY = try c.decodeIfPresent(Double.self, forKey: .seatBY) ?? 0.82
        listenerX = try c.decode(Double.self, forKey: .listenerX)
        listenerY = try c.decode(Double.self, forKey: .listenerY)
        listenerZ = try c.decodeIfPresent(Double.self, forKey: .listenerZ) ?? 0.42
        roomToneSamples = try c.decodeIfPresent([Float].self, forKey: .roomToneSamples)
        positions = try c.decode([CapturePosition].self, forKey: .positions)
        acousticTag = try c.decode(String.self, forKey: .acousticTag)
    }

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

    func updateListenerZ(_ z: Double, for roomID: UUID) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        rooms[idx].listenerZ = min(0.95, max(0.05, z))
        save()
    }

    func setSpaceType(_ type: SpaceType, for roomID: UUID) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        rooms[idx].spaceType = type
        save()
    }

    func setRoomTone(_ samples: [Float], for roomID: UUID) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        rooms[idx].roomToneSamples = samples
        save()
    }

    func swapSpeakerAndListener(for roomID: UUID) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        let sx = rooms[idx].speakerX
        let sy = rooms[idx].speakerY
        rooms[idx].speakerX = rooms[idx].listenerX
        rooms[idx].speakerY = rooms[idx].listenerY
        rooms[idx].listenerX = sx
        rooms[idx].listenerY = sy
        save()
    }

    func setActiveSeat(_ seatB: Bool, for roomID: UUID) {
        guard let idx = rooms.firstIndex(where: { $0.id == roomID }) else { return }
        if seatB {
            rooms[idx].speakerX = rooms[idx].seatBX
            rooms[idx].speakerY = rooms[idx].seatBY
        } else {
            rooms[idx].speakerX = 0.50
            rooms[idx].speakerY = 0.18
        }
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
        let specs: [(String, Float, Float, Float, UInt64, SpaceType)] = [
            ("Warm Studio", 0.38, 0.45, 4.0, 101, .indoor),
            ("Concrete Stairwell", 1.15, 0.72, 9.0, 202, .indoor),
            ("Stone Cathedral", 2.10, 0.58, 18.0, 303, .indoor),
            ("Mountain Canyon", 2.40, 0.48, 82.0, 641, .outdoor)
        ]

        var seeded: [RoomProfile] = []
        for (name, rt60, bright, predelay, seed, spType) in specs {
            let centerIR = AcousticDSP.synthesizeDemoIR(rt60: rt60, brightness: bright, predelayMs: predelay, sampleRate: sr, seed: seed)
            let cornerIR = AcousticDSP.synthesizeDemoIR(rt60: rt60 * 1.15, brightness: bright * 0.85, predelayMs: predelay + 4.5, sampleRate: sr, seed: seed + 17)
            let centerAnalysis = AcousticDSP.analyze(ir: centerIR, sampleRate: sr)
            let cornerAnalysis = AcousticDSP.analyze(ir: cornerIR, sampleRate: sr)

            let pos1 = CapturePosition(
                name: "Center",
                x: 0.50,
                y: 0.58,
                z: 0.45,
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
                z: 0.42,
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
                spaceType: spType,
                speakerX: 0.50,
                speakerY: 0.18,
                seatBX: 0.78,
                seatBY: 0.82,
                listenerX: 0.50,
                listenerY: 0.58,
                listenerZ: 0.42,
                positions: [pos1, pos2],
                acousticTag: centerAnalysis.acousticTag
            ))
        }
        rooms = seeded
        selectedRoomID = seeded.first?.id
        save()
    }
}

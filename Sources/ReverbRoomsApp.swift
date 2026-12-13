import SwiftUI

enum Theme {
    static let bg = Color(red: 0.04, green: 0.05, blue: 0.09)
    static let card = Color(red: 0.08, green: 0.10, blue: 0.16)
    static let cardBorder = Color.white.opacity(0.08)
    static let cyan = Color(red: 0.15, green: 0.88, blue: 0.96)
    static let violet = Color(red: 0.62, green: 0.38, blue: 0.98)
    static let amber = Color(red: 0.98, green: 0.68, blue: 0.22)
    static let mint = Color(red: 0.20, green: 0.92, blue: 0.64)
}

@main
struct ReverbRoomsApp: App {
    @StateObject private var store = RoomStore()
    @StateObject private var audio = AudioEngineManager()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
                .environmentObject(audio)
                .preferredColorScheme(.dark)
        }
    }
}

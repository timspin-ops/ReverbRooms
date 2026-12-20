import AVFoundation
import Foundation
import Network
import SwiftUI
import UIKit
import WebKit

final class LocalWebServer: @unchecked Sendable {
    private let rootURL: URL?
    private let queue = DispatchQueue(label: "com.reverbrooms.localserver")
    private var listener: NWListener?
    private let onReady: @Sendable (UInt16) -> Void

    init(rootURL: URL?, onReady: @escaping @Sendable (UInt16) -> Void) {
        self.rootURL = rootURL
        self.onReady = onReady
    }

    func start(preferredPort: UInt16 = 18765) {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let l: NWListener
        if let port = NWEndpoint.Port(rawValue: preferredPort), let fixed = try? NWListener(using: params, on: port) {
            l = fixed
        } else if let ephemeral = try? NWListener(using: params) {
            l = ephemeral
        } else {
            return
        }
        self.listener = l

        l.stateUpdateHandler = { [weak self, weak l] state in
            guard let self else { return }
            if case .ready = state, let actualPort = l?.port?.rawValue {
                self.onReady(actualPort)
            }
        }
        l.newConnectionHandler = { [weak self] conn in
            self?.handleConnection(conn)
        }
        l.start(queue: queue)
    }

    func stop() {
        listener?.cancel()
        listener = nil
    }

    private func handleConnection(_ conn: NWConnection) {
        conn.start(queue: queue)
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, _, _ in
            guard let self else {
                conn.cancel()
                return
            }
            let response = self.buildResponse(for: data)
            conn.send(content: response, completion: .contentProcessed { _ in
                conn.cancel()
            })
        }
    }

    private func buildResponse(for requestData: Data?) -> Data {
        var relPath = "index.html"
        if let requestData, let reqStr = String(data: requestData, encoding: .utf8),
           let firstLine = reqStr.split(separator: "\r\n").first {
            let parts = firstLine.split(separator: " ")
            if parts.count >= 2 {
                let rawTarget = String(parts[1]).split(separator: "?").first.map(String.init) ?? "/"
                let cleaned = rawTarget.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
                if !cleaned.isEmpty && !cleaned.contains("..") {
                    relPath = cleaned
                }
            }
        }

        if let rootURL {
            let fileURL = rootURL.appendingPathComponent(relPath)
            if let body = try? Data(contentsOf: fileURL) {
                let mime = Self.mimeType(for: fileURL.pathExtension.lowercased())
                let header = "HTTP/1.1 200 OK\r\nContent-Type: \(mime)\r\nContent-Length: \(body.count)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
                var out = Data(header.utf8)
                out.append(body)
                return out
            }
        }

        let notFound = Data("Not Found".utf8)
        let header = "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: \(notFound.count)\r\nConnection: close\r\n\r\n"
        var out = Data(header.utf8)
        out.append(notFound)
        return out
    }

    private static func mimeType(for ext: String) -> String {
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "wav": return "audio/wav"
        default: return "application/octet-stream"
        }
    }
}

@MainActor
final class WebServerController: ObservableObject {
    @Published var serverURL: URL?
    private var server: LocalWebServer?

    init() {
        configureAudioSession()
        let webRoot = Bundle.main.resourceURL?.appendingPathComponent("web")
        let srv = LocalWebServer(rootURL: webRoot) { [weak self] port in
            Task { @MainActor [weak self] in
                self?.serverURL = URL(string: "http://localhost:\(port)/")
            }
        }
        self.server = srv
        srv.start(preferredPort: 18765)
    }

    private func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(
                .playAndRecord,
                mode: .default,
                options: [.defaultToSpeaker, .allowBluetoothA2DP, .allowBluetooth]
            )
            try? session.setPreferredIOBufferDuration(0.015)
            try session.setActive(true)
        } catch {
            // Keep WebView resilient if session setup needs later user gesture
        }
    }
}

struct WebStudioView: UIViewRepresentable {
    let url: URL
    let onOpenAR: (ARRoomConfig) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onOpenAR: onOpenAR)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(context.coordinator, name: "shareWav")
        config.userContentController.add(context.coordinator, name: "openAR")

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
        webView.isOpaque = false
        let bg = UIColor(red: 0.965, green: 0.953, blue: 0.933, alpha: 1.0)
        webView.backgroundColor = bg
        webView.scrollView.backgroundColor = bg
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        if context.coordinator.loadedURL != url {
            context.coordinator.loadedURL = url
            uiView.load(URLRequest(url: url))
        }
    }

    final class Coordinator: NSObject, WKUIDelegate, WKScriptMessageHandler {
        var loadedURL: URL?
        let onOpenAR: (ARRoomConfig) -> Void

        init(onOpenAR: @escaping (ARRoomConfig) -> Void) {
            self.onOpenAR = onOpenAR
        }

        @available(iOS 15.0, *)
        func webView(
            _ webView: WKWebView,
            requestMediaCapturePermissionFor origin: WKSecurityOrigin,
            initiatedByFrame frame: WKFrameInfo,
            type: WKMediaCaptureType,
            decisionHandler: @escaping (WKPermissionDecision) -> Void
        ) {
            decisionHandler(.grant)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            if message.name == "openAR", let dict = message.body as? [String: Any] {
                let cfg = ARRoomConfig(
                    id: (dict["id"] as? String) ?? "default-room",
                    name: (dict["name"] as? String) ?? "Space",
                    lengthM: (dict["l"] as? Double) ?? 5.0,
                    widthM: (dict["w"] as? Double) ?? 4.0,
                    heightM: (dict["h"] as? Double) ?? 2.8,
                    geometry: (dict["geometry"] as? String) ?? "room",
                    rt60: (dict["rt60"] as? Double) ?? 1.0
                )
                Task { @MainActor in
                    onOpenAR(cfg)
                }
                return
            }
            guard message.name == "shareWav",
                  let dict = message.body as? [String: Any],
                  let b64 = dict["base64"] as? String,
                  let data = Data(base64Encoded: b64) else {
                return
            }
            let rawName = (dict["filename"] as? String) ?? "ReverbRooms.wav"
            let safeName = rawName.replacingOccurrences(of: "/", with: "_")
            let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName)
            do {
                try data.write(to: tempURL, options: .atomic)
                Task { @MainActor in
                    Self.presentShareSheet(for: tempURL)
                }
            } catch {
                // Ignore transient write errors
            }
        }

        @MainActor
        private static func presentShareSheet(for fileURL: URL) {
            guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
                  let root = scene.windows.first(where: \.isKeyWindow)?.rootViewController ?? scene.windows.first?.rootViewController else {
                return
            }
            var presenter = root
            while let next = presenter.presentedViewController {
                presenter = next
            }
            let av = UIActivityViewController(activityItems: [fileURL], applicationActivities: nil)
            if let pop = av.popoverPresentationController {
                pop.sourceView = presenter.view
                pop.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
            }
            presenter.present(av, animated: true)
        }
    }
}

struct WebStudioHostScreen: View {
    @StateObject private var server = WebServerController()
    @State private var arRoom: ARRoomConfig?

    var body: some View {
        ZStack {
            Color(red: 0.965, green: 0.953, blue: 0.933)
                .ignoresSafeArea()
            if let url = server.serverURL {
                WebStudioView(url: url) { cfg in
                    arRoom = cfg
                }
                .ignoresSafeArea()
            } else {
                VStack(spacing: 12) {
                    ProgressView()
                        .tint(Color(red: 0.612, green: 0.259, blue: 0.129))
                    Text("ReverbRooms")
                        .font(.custom("Georgia", size: 22))
                        .foregroundStyle(Color(red: 0.102, green: 0.098, blue: 0.090))
                }
            }
        }
        .fullScreenCover(item: $arRoom) { cfg in
            ARStandingWaveScreen(config: cfg)
        }
    }
}

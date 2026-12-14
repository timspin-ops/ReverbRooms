import SwiftUI

struct GlowingWaveOrb: View {
    let level: Float
    let spectrum: [Float]
    let waveform: [Float]
    let isActive: Bool

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            Canvas { ctx, size in
                let center = CGPoint(x: size.width * 0.5, y: size.height * 0.5)
                let baseRadius = min(size.width, size.height) * 0.27
                let energy = CGFloat(max(0.08, level))

                // Outer pulsing concentric acoustic rings
                for ring in 0..<4 {
                    let phase = (t * 0.75 + Double(ring) * 0.25).truncatingRemainder(dividingBy: 1.0)
                    let r = baseRadius + CGFloat(phase) * baseRadius * (1.1 + energy * 0.6)
                    let alpha = (1.0 - phase) * (isActive ? 0.55 : 0.20)
                    let rect = CGRect(x: center.x - r, y: center.y - r, width: r * 2, height: r * 2)
                    ctx.stroke(
                        Path(ellipseIn: rect),
                        with: .color(Theme.cyan.opacity(alpha)),
                        lineWidth: isActive ? 2.0 : 1.0
                    )
                }

                // Radial ambient glow
                let glowR = baseRadius * (1.35 + energy * 0.45)
                let glowRect = CGRect(x: center.x - glowR, y: center.y - glowR, width: glowR * 2, height: glowR * 2)
                ctx.fill(
                    Path(ellipseIn: glowRect),
                    with: .radialGradient(
                        Gradient(colors: [
                            Theme.cyan.opacity(isActive ? 0.38 : 0.14),
                            Theme.violet.opacity(isActive ? 0.16 : 0.05),
                            .clear
                        ]),
                        center: center,
                        startRadius: 2,
                        endRadius: glowR
                    )
                )

                // Circular frequency spectrum bars
                let barCount = max(1, spectrum.count)
                for i in 0..<barCount {
                    let angle = (Double(i) / Double(barCount)) * .pi * 2.0 - .pi / 2.0
                    let mag = isActive ? CGFloat(spectrum[i]) : CGFloat(0.12 + 0.06 * sin(t * 2.0 + Double(i) * 0.3))
                    let inner = baseRadius * 0.92
                    let outer = inner + mag * baseRadius * 0.85
                    let p1 = CGPoint(x: center.x + CGFloat(cos(angle)) * inner, y: center.y + CGFloat(sin(angle)) * inner)
                    let p2 = CGPoint(x: center.x + CGFloat(cos(angle)) * outer, y: center.y + CGFloat(sin(angle)) * outer)
                    var bar = Path()
                    bar.move(to: p1)
                    bar.addLine(to: p2)
                    let color = i % 2 == 0 ? Theme.cyan : Theme.violet
                    ctx.stroke(bar, with: .color(color.opacity(0.85)), style: StrokeStyle(lineWidth: 2.4, lineCap: .round))
                }

                // Core waveform ribbon
                var wavePath = Path()
                let wCount = max(2, waveform.count)
                let waveWidth = baseRadius * 1.4
                for i in 0..<wCount {
                    let frac = CGFloat(i) / CGFloat(wCount - 1)
                    let x = center.x - waveWidth * 0.5 + frac * waveWidth
                    let sample = isActive ? CGFloat(waveform[i]) : CGFloat(sin(t * 4.0 + Double(i) * 0.25) * 0.15)
                    let y = center.y + sample * baseRadius * 0.42
                    if i == 0 { wavePath.move(to: CGPoint(x: x, y: y)) }
                    else { wavePath.addLine(to: CGPoint(x: x, y: y)) }
                }
                ctx.stroke(wavePath, with: .color(.white.opacity(0.92)), style: StrokeStyle(lineWidth: 2.0, lineCap: .round, lineJoin: .round))
            }
        }
    }
}

struct Waterfall3DView: View {
    let spectrumDb: [Float]
    let bandRT60: [Float]

    var body: some View {
        Canvas { ctx, size in
            let slices = 14
            let bins = max(8, spectrumDb.count)
            let w = size.width
            let h = size.height
            let leftMargin: CGFloat = 14
            let rightMargin: CGFloat = 14
            let usableW = w - leftMargin - rightMargin
            let depthX: CGFloat = 34
            let depthY: CGFloat = h * 0.34
            let baseBottom = h - 18

            // Draw back-to-front time slices
            for s in stride(from: slices - 1, through: 0, by: -1) {
                let depthFrac = CGFloat(s) / CGFloat(slices - 1) // 0 = front (t=0), 1 = back (late tail)
                let xOffset = leftMargin + depthFrac * depthX
                let yBaseline = baseBottom - depthFrac * depthY
                let sliceW = usableW - depthX * 0.8

                var line = Path()
                var fill = Path()
                fill.move(to: CGPoint(x: xOffset, y: yBaseline))

                for b in 0..<bins {
                    let bFrac = CGFloat(b) / CGFloat(bins - 1)
                    let bandIdx = min(max(0, Int(Float(bFrac) * Float(max(1, bandRT60.count) - 1))), max(0, bandRT60.count - 1))
                    let localRT: Float = bandRT60.isEmpty ? 0.6 : bandRT60[bandIdx]
                    let timeSec = Float(depthFrac) * max(0.35, min(1.8, localRT))
                    let decayDb = -60.0 * (timeSec / max(0.2, localRT))

                    let rawDb = spectrumDb[min(b, spectrumDb.count - 1)]
                    let levelDb = max(-80, min(0, rawDb + decayDb * 0.48))
                    let norm = CGFloat((levelDb + 80.0) / 80.0)
                    let x = xOffset + bFrac * sliceW
                    let y = yBaseline - norm * (h * 0.44)

                    if b == 0 {
                        line.move(to: CGPoint(x: x, y: y))
                    } else {
                        line.addLine(to: CGPoint(x: x, y: y))
                    }
                    fill.addLine(to: CGPoint(x: x, y: y))
                }

                fill.addLine(to: CGPoint(x: xOffset + sliceW, y: yBaseline))
                fill.closeSubpath()

                ctx.fill(fill, with: .color(Theme.bg.opacity(0.86)))

                let strokeColor = Color(
                    hue: 0.52 + Double(depthFrac) * 0.24,
                    saturation: 0.85,
                    brightness: 1.0 - Double(depthFrac) * 0.35
                )
                ctx.stroke(
                    line,
                    with: .color(strokeColor.opacity(0.92 - Double(depthFrac) * 0.45)),
                    style: StrokeStyle(lineWidth: s == 0 ? 2.2 : 1.4, lineJoin: .round)
                )
            }
        }
    }
}

struct ETCRadarView: View {
    let etcEnvelope: [Float]
    let reflections: [ReflectionPeak]

    var body: some View {
        Canvas { ctx, size in
            let w = size.width
            let h = size.height
            let padX: CGFloat = 12
            let padY: CGFloat = 18
            let plotW = w - padX * 2
            let plotH = h - padY * 2

            // Horizontal dB grid lines
            for step in 0...4 {
                let y = padY + (CGFloat(step) / 4.0) * plotH
                var grid = Path()
                grid.move(to: CGPoint(x: padX, y: y))
                grid.addLine(to: CGPoint(x: w - padX, y: y))
                ctx.stroke(grid, with: .color(.white.opacity(0.06)), lineWidth: 1)
            }

            guard etcEnvelope.count > 1 else { return }

            var line = Path()
            var area = Path()
            area.move(to: CGPoint(x: padX, y: padY + plotH))

            for (i, db) in etcEnvelope.enumerated() {
                let x = padX + (CGFloat(i) / CGFloat(etcEnvelope.count - 1)) * plotW
                let norm = CGFloat(max(0, min(1, (db + 80.0) / 80.0)))
                let y = padY + (1.0 - norm) * plotH
                if i == 0 { line.move(to: CGPoint(x: x, y: y)) }
                else { line.addLine(to: CGPoint(x: x, y: y)) }
                area.addLine(to: CGPoint(x: x, y: y))
            }
            area.addLine(to: CGPoint(x: padX + plotW, y: padY + plotH))
            area.closeSubpath()

            ctx.fill(
                area,
                with: .linearGradient(
                    Gradient(colors: [Theme.cyan.opacity(0.35), Theme.violet.opacity(0.05)]),
                    startPoint: CGPoint(x: 0, y: padY),
                    endPoint: CGPoint(x: 0, y: padY + plotH)
                )
            )
            ctx.stroke(line, with: .color(Theme.cyan), style: StrokeStyle(lineWidth: 2.0, lineJoin: .round))

            // Reflection peak markers (0...600 ms window)
            for peak in reflections {
                let xFrac = CGFloat(max(0, min(1, peak.timeMs / 600.0)))
                let x = padX + xFrac * plotW
                let norm = CGFloat(max(0, min(1, (peak.amplitudeDb + 80.0) / 80.0)))
                let y = padY + (1.0 - norm) * plotH

                let dotRect = CGRect(x: x - 4, y: y - 4, width: 8, height: 8)
                ctx.fill(Path(ellipseIn: dotRect), with: .color(Theme.amber))

                let label = Text(String(format: "%.1fm", peak.distanceMeters))
                    .font(.system(size: 10, weight: .semibold, design: .monospaced))
                    .foregroundColor(Theme.amber)
                ctx.draw(label, at: CGPoint(x: min(w - 28, max(28, x)), y: max(10, y - 12)))
            }
        }
    }
}

struct FrequencyResonanceView: View {
    let spectrumDb: [Float]
    let bandRT60: [Float]

    private let bandLabels = ["125", "250", "500", "1k", "2k", "4k"]

    var body: some View {
        VStack(spacing: 12) {
            Canvas { ctx, size in
                let w = size.width
                let h = size.height
                let pad: CGFloat = 10
                let plotW = w - pad * 2
                let plotH = h - pad * 2
                guard spectrumDb.count > 1 else { return }

                var path = Path()
                for (i, db) in spectrumDb.enumerated() {
                    let x = pad + (CGFloat(i) / CGFloat(spectrumDb.count - 1)) * plotW
                    let norm = CGFloat(max(0, min(1, (db + 80.0) / 80.0)))
                    let y = pad + (1.0 - norm) * plotH
                    if i == 0 { path.move(to: CGPoint(x: x, y: y)) }
                    else { path.addLine(to: CGPoint(x: x, y: y)) }
                }

                ctx.stroke(
                    path,
                    with: .linearGradient(
                        Gradient(colors: [Theme.violet, Theme.cyan, Theme.mint]),
                        startPoint: CGPoint(x: pad, y: 0),
                        endPoint: CGPoint(x: w - pad, y: 0)
                    ),
                    style: StrokeStyle(lineWidth: 2.4, lineCap: .round, lineJoin: .round)
                )

                // Highlight top modal resonance peak
                if let maxIdx = spectrumDb.indices.max(by: { spectrumDb[$0] < spectrumDb[$1] }) {
                    let x = pad + (CGFloat(maxIdx) / CGFloat(spectrumDb.count - 1)) * plotW
                    let norm = CGFloat(max(0, min(1, (spectrumDb[maxIdx] + 80.0) / 80.0)))
                    let y = pad + (1.0 - norm) * plotH
                    ctx.fill(Path(ellipseIn: CGRect(x: x - 4, y: y - 4, width: 8, height: 8)), with: .color(Theme.mint))
                }
            }
            .frame(height: 110)

            // 6-band RT60 bars
            HStack(alignment: .bottom, spacing: 8) {
                let maxRT = max(0.5, bandRT60.max() ?? 1.0)
                ForEach(0..<min(bandLabels.count, bandRT60.count), id: \.self) { idx in
                    VStack(spacing: 4) {
                        Text(String(format: "%.2fs", bandRT60[idx]))
                            .font(.system(size: 10, design: .monospaced))
                            .foregroundStyle(.secondary)
                        RoundedRectangle(cornerRadius: 4)
                            .fill(
                                LinearGradient(
                                    colors: [Theme.cyan, Theme.violet],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                            .frame(height: max(8, CGFloat(bandRT60[idx] / maxRT) * 48))
                        Text(bandLabels[idx])
                            .font(.system(size: 10, weight: .medium))
                            .foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity)
                }
            }
        }
    }
}

struct WalkableFloorplanView: View {
    let speakerX: Double
    let speakerY: Double
    let listenerX: Double
    let listenerY: Double
    let positions: [CapturePosition]
    let isPlaying: Bool
    let onMoveListener: (Double, Double) -> Void

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            GeometryReader { geo in
                let w = geo.size.width
                let h = geo.size.height
                let spkPt = CGPoint(x: CGFloat(speakerX) * w, y: CGFloat(speakerY) * h)
                let lstPt = CGPoint(x: CGFloat(listenerX) * w, y: CGFloat(listenerY) * h)

                ZStack {
                    Canvas { ctx, size in
                        // Subtle studio grid
                        let cols = 8
                        let rows = 6
                        for c in 1..<cols {
                            let x = size.width * CGFloat(c) / CGFloat(cols)
                            var p = Path()
                            p.move(to: CGPoint(x: x, y: 0))
                            p.addLine(to: CGPoint(x: x, y: size.height))
                            ctx.stroke(p, with: .color(.white.opacity(0.05)), lineWidth: 1)
                        }
                        for r in 1..<rows {
                            let y = size.height * CGFloat(r) / CGFloat(rows)
                            var p = Path()
                            p.move(to: CGPoint(x: 0, y: y))
                            p.addLine(to: CGPoint(x: size.width, y: y))
                            ctx.stroke(p, with: .color(.white.opacity(0.05)), lineWidth: 1)
                        }

                        // Expanding acoustic waves from speaker
                        let ringCount = 3
                        for i in 0..<ringCount {
                            let prog = ((t * (isPlaying ? 0.9 : 0.35)) + Double(i) / Double(ringCount))
                                .truncatingRemainder(dividingBy: 1.0)
                            let radius = CGFloat(prog) * max(size.width, size.height) * 0.85
                            let rect = CGRect(x: spkPt.x - radius, y: spkPt.y - radius, width: radius * 2, height: radius * 2)
                            ctx.stroke(
                                Path(ellipseIn: rect),
                                with: .color(Theme.cyan.opacity((1.0 - prog) * (isPlaying ? 0.35 : 0.14))),
                                lineWidth: 1.5
                            )
                        }

                        // Direct path + 4 first-order image-source wall reflection rays
                        var direct = Path()
                        direct.move(to: spkPt)
                        direct.addLine(to: lstPt)
                        ctx.stroke(direct, with: .color(Theme.mint.opacity(0.55)), style: StrokeStyle(lineWidth: 1.6, dash: [5, 4]))

                        let mirrors: [CGPoint] = [
                            CGPoint(x: -spkPt.x, y: spkPt.y),                      // Left wall
                            CGPoint(x: 2 * size.width - spkPt.x, y: spkPt.y),      // Right wall
                            CGPoint(x: spkPt.x, y: -spkPt.y),                      // Top wall
                            CGPoint(x: spkPt.x, y: 2 * size.height - spkPt.y)      // Bottom wall
                        ]
                        for (idx, m) in mirrors.enumerated() {
                            if let bounce = wallIntersection(from: m, to: lstPt, wallIndex: idx, size: size) {
                                var ray = Path()
                                ray.move(to: spkPt)
                                ray.addLine(to: bounce)
                                ray.addLine(to: lstPt)
                                ctx.stroke(ray, with: .color(Theme.violet.opacity(0.45)), lineWidth: 1.2)
                                ctx.fill(Path(ellipseIn: CGRect(x: bounce.x - 3, y: bounce.y - 3, width: 6, height: 6)), with: .color(Theme.amber.opacity(0.75)))
                            }
                        }

                        // Captured measurement spots
                        for pos in positions {
                            let pt = CGPoint(x: CGFloat(pos.x) * size.width, y: CGFloat(pos.y) * size.height)
                            let r = CGRect(x: pt.x - 5, y: pt.y - 5, width: 10, height: 10)
                            ctx.fill(Path(ellipseIn: r), with: .color(Theme.amber.opacity(0.85)))
                            ctx.draw(
                                Text(pos.name).font(.system(size: 9, weight: .medium)).foregroundColor(.white.opacity(0.7)),
                                at: CGPoint(x: pt.x, y: pt.y + 12)
                            )
                        }
                    }

                    // Speaker badge
                    VStack(spacing: 2) {
                        Image(systemName: "hifispeaker.fill")
                            .font(.system(size: 16))
                            .foregroundStyle(Theme.cyan)
                            .padding(8)
                            .background(Circle().fill(Theme.card).overlay(Circle().stroke(Theme.cyan, lineWidth: 1.5)))
                        Text("Speaker")
                            .font(.system(size: 9, weight: .semibold))
                            .foregroundStyle(Theme.cyan)
                    }
                    .position(spkPt)

                    // Draggable Listener handle
                    VStack(spacing: 2) {
                        Image(systemName: "headphones")
                            .font(.system(size: 17, weight: .bold))
                            .foregroundStyle(.black)
                            .padding(10)
                            .background(
                                Circle()
                                    .fill(Theme.mint)
                                    .shadow(color: Theme.mint.opacity(0.7), radius: 10)
                            )
                        Text("Drag You")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(Theme.mint)
                    }
                    .position(lstPt)
                }
                .contentShape(Rectangle())
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { value in
                            let nx = Double(min(0.94, max(0.06, value.location.x / max(1, w))))
                            let ny = Double(min(0.94, max(0.06, value.location.y / max(1, h))))
                            onMoveListener(nx, ny)
                        }
                )
            }
        }
        .background(Theme.bg.opacity(0.8))
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Theme.cardBorder, lineWidth: 1))
    }

    private func wallIntersection(from mirror: CGPoint, to listener: CGPoint, wallIndex: Int, size: CGSize) -> CGPoint? {
        let dx = listener.x - mirror.x
        let dy = listener.y - mirror.y
        switch wallIndex {
        case 0: // x = 0
            guard abs(dx) > 1 else { return nil }
            let t = -mirror.x / dx
            let y = mirror.y + t * dy
            return (t > 0 && t < 1 && y >= 0 && y <= size.height) ? CGPoint(x: 0, y: y) : nil
        case 1: // x = width
            guard abs(dx) > 1 else { return nil }
            let t = (size.width - mirror.x) / dx
            let y = mirror.y + t * dy
            return (t > 0 && t < 1 && y >= 0 && y <= size.height) ? CGPoint(x: size.width, y: y) : nil
        case 2: // y = 0
            guard abs(dy) > 1 else { return nil }
            let t = -mirror.y / dy
            let x = mirror.x + t * dx
            return (t > 0 && t < 1 && x >= 0 && x <= size.width) ? CGPoint(x: x, y: 0) : nil
        default: // y = height
            guard abs(dy) > 1 else { return nil }
            let t = (size.height - mirror.y) / dy
            let x = mirror.x + t * dx
            return (t > 0 && t < 1 && x >= 0 && x <= size.width) ? CGPoint(x: x, y: size.height) : nil
        }
    }
}

struct AcousticSpace3DView: View {
    let spaceType: SpaceType
    let speakerX: Double
    let speakerY: Double
    let seatBX: Double
    let seatBY: Double
    let listenerX: Double
    let listenerY: Double
    let listenerZ: Double
    let positions: [CapturePosition]
    let spotPressures: [SpotPressure]
    let showStanding: Bool
    let isPlaying: Bool

    @State private var yaw: Double = 0.62
    @State private var pitch: Double = 0.44
    @State private var lastDrag: CGSize = .zero

    private func project(x: Double, y: Double, z: Double, size: CGSize) -> CGPoint {
        let cy = cos(yaw), sy = sin(yaw)
        let cp = cos(pitch), sp = sin(pitch)
        let rx = x * cy - z * sy
        let rz = x * sy + z * cy
        let ry = y * cp - rz * sp
        let depth = rz * cp + y * sp + 3.4
        let scale = min(size.width, size.height) * 0.82 / max(1.0, depth)
        return CGPoint(x: size.width * 0.5 + CGFloat(rx * scale), y: size.height * 0.56 - CGFloat(ry * scale))
    }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            Canvas { ctx, size in
                let halfX = 1.0, halfZ = 0.82, floorY = -0.35, ceilY = 0.45
                let sX = (speakerX - 0.5) * 1.65, sZ = (speakerY - 0.5) * 1.35, sY = floorY + (ceilY - floorY) * 0.38
                let bX = (seatBX - 0.5) * 1.65, bZ = (seatBY - 0.5) * 1.35
                let lX = (listenerX - 0.5) * 1.65, lZ = (listenerY - 0.5) * 1.35, lY = floorY + (ceilY - floorY) * listenerZ

                func seg(_ ax: Double, _ ay: Double, _ az: Double, _ bx: Double, _ by: Double, _ bz: Double, _ color: Color, _ lw: CGFloat = 1.0) {
                    var p = Path()
                    p.move(to: project(x: ax, y: ay, z: az, size: size))
                    p.addLine(to: project(x: bx, y: by, z: bz, size: size))
                    ctx.stroke(p, with: .color(color), lineWidth: lw)
                }

                if spaceType == .outdoor {
                    for idx in 0..<3 {
                        let rr = [0.42, 0.78, 1.15][idx]
                        for i in 0..<32 {
                            let a0 = (Double(i) / 32.0) * .pi * 2.0
                            let a1 = (Double(i + 1) / 32.0) * .pi * 2.0
                            seg(cos(a0) * rr, floorY, sin(a0) * rr, cos(a1) * rr, floorY, sin(a1) * rr, Theme.cyan.opacity(0.45 - Double(idx) * 0.12), 1.0)
                        }
                    }
                    // Horizon cliff/building arc
                    for i in 0..<12 {
                        let a0 = -0.7 + (Double(i) / 12.0) * 1.4
                        let a1 = -0.7 + (Double(i + 1) / 12.0) * 1.4
                        seg(cos(a0) * 1.15, floorY, sin(a0) * 1.15, cos(a1) * 1.15, floorY, sin(a1) * 1.15, Theme.amber.opacity(0.65), 1.4)
                        seg(cos(a0) * 1.15, 0.25, sin(a0) * 1.15, cos(a1) * 1.15, 0.25, sin(a1) * 1.15, Theme.amber.opacity(0.35), 1.0)
                    }
                } else {
                    // 3D Wireframe Box (Floor + Ceiling + 4 vertical walls)
                    let boxCol = Theme.cyan.opacity(0.36)
                    let corners: [(Double, Double)] = [(-halfX, -halfZ), (halfX, -halfZ), (halfX, halfZ), (-halfX, halfZ)]
                    for i in 0..<4 {
                        let a = corners[i], b = corners[(i + 1) % 4]
                        seg(a.0, floorY, a.1, b.0, floorY, b.1, boxCol, 1.1)
                        seg(a.0, ceilY, a.1, b.0, ceilY, b.1, boxCol, 0.9)
                        seg(a.0, floorY, a.1, a.0, ceilY, a.1, boxCol, 0.9)
                    }
                    // Height wave slices (Floor + Listener Z + Ceiling)
                    let slices = [floorY, lY, ceilY * 0.88]
                    for (sIdx, sy) in slices.enumerated() {
                        let alpha = sIdx == 1 ? 0.48 : 0.18
                        for gx in stride(from: -halfX, through: halfX, by: 0.4) {
                            var wave = Path()
                            var first = true
                            for gz in stride(from: -halfZ, through: halfZ, by: 0.14) {
                                let d = sqrt(pow(gx - sX, 2) + pow(sy - sY, 2) + pow(gz - sZ, 2))
                                let amp = isPlaying ? sin(d * 8.5 - t * 6.0) * 0.045 / (1.0 + d) : 0.0
                                let pt = project(x: gx, y: sy + amp, z: gz, size: size)
                                if first { wave.move(to: pt); first = false } else { wave.addLine(to: pt) }
                            }
                            ctx.stroke(wave, with: .color(Theme.cyan.opacity(alpha)), lineWidth: sIdx == 1 ? 1.2 : 0.8)
                        }
                    }
                }

                // Direct + 3D Floor/Ceiling bounce rays
                seg(sX, sY, sZ, lX, lY, lZ, Theme.mint.opacity(0.75), 1.4)
                let tFl = (sY - floorY) / max(0.05, (sY - floorY) + (lY - floorY))
                let flX = sX + (lX - sX) * tFl, flZ = sZ + (lZ - sZ) * tFl
                seg(sX, sY, sZ, flX, floorY, flZ, Theme.violet.opacity(0.55), 1.1)
                seg(flX, floorY, flZ, lX, lY, lZ, Theme.violet.opacity(0.55), 1.1)
                if spaceType == .indoor {
                    let tCe = (ceilY - sY) / max(0.05, (ceilY - sY) + (ceilY - lY))
                    let ceX = sX + (lX - sX) * tCe, ceZ = sZ + (lZ - sZ) * tCe
                    seg(sX, sY, sZ, ceX, ceilY, ceZ, Theme.violet.opacity(0.42), 1.0)
                    seg(ceX, ceilY, ceZ, lX, lY, lZ, Theme.violet.opacity(0.42), 1.0)
                }

                // Pure-model spot pressure dots in 3D space
                if showStanding {
                    for sp in spotPressures {
                        let px = (sp.x - 0.5) * 1.65, pz = (sp.y - 0.5) * 1.35, py = floorY + (ceilY - floorY) * sp.z
                        let pt = project(x: px, y: py, z: pz, size: size)
                        let r = CGFloat(6.0 + Double(sp.pressure01) * 9.0)
                        ctx.fill(Path(ellipseIn: CGRect(x: pt.x - r, y: pt.y - r, width: r * 2, height: r * 2)),
                                 with: .color((sp.pressure01 > 0.6 ? Theme.amber : Theme.cyan).opacity(0.72)))
                    }
                }

                // Vertical height stems + dots for Seat B (Amber), Speaker (Cyan), Listener (Mint)
                seg(bX, floorY, bZ, bX, sY, bZ, Theme.amber.opacity(0.65), 1.5)
                let bPt = project(x: bX, y: sY, z: bZ, size: size)
                ctx.fill(Path(ellipseIn: CGRect(x: bPt.x - 5, y: bPt.y - 5, width: 10, height: 10)), with: .color(Theme.amber))

                seg(sX, floorY, sZ, sX, sY, sZ, Theme.cyan.opacity(0.95), 2.0)
                let sPt = project(x: sX, y: sY, z: sZ, size: size)
                ctx.fill(Path(ellipseIn: CGRect(x: sPt.x - 7, y: sPt.y - 7, width: 14, height: 14)), with: .color(Theme.cyan))

                seg(lX, floorY, lZ, lX, lY, lZ, Theme.mint.opacity(0.95), 2.0)
                let lPt = project(x: lX, y: lY, z: lZ, size: size)
                ctx.fill(Path(ellipseIn: CGRect(x: lPt.x - 8, y: lPt.y - 8, width: 16, height: 16)), with: .color(Theme.mint))
            }
            .contentShape(Rectangle())
            .gesture(
                DragGesture()
                    .onChanged { val in
                        yaw += Double(val.translation.width - lastDrag.width) * 0.01
                        pitch = min(1.3, max(0.12, pitch + Double(val.translation.height - lastDrag.height) * 0.008))
                        lastDrag = val.translation
                    }
                    .onEnded { _ in lastDrag = .zero }
            )
        }
        .background(Theme.bg.opacity(0.88))
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Theme.cardBorder, lineWidth: 1))
    }
}

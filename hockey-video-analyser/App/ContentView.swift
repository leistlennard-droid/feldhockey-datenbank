import CoreMedia
import HockeyCore
import SwiftUI

/// Platzhalter fuer S0. Zeigt bewusst eine Rechnung aus `HockeyCore` an: Wenn
/// dieses Fenster erscheint und Zahlen stehen, sind App-Target und das lokale
/// Paket korrekt verbunden. Das ist der gesamte Zweck dieser Ansicht — sie
/// wird in S6 durch das echte Hauptfenster ersetzt.
struct ContentView: View {

    private let clocks: [(name: String, clock: FrameClock)] = {
        FrameClock.StandardRate.allCases.compactMap { rate in
            let d = rate.frameDuration
            let frames = Int(Int64(3 * 3600) * Int64(d.timescale) / d.value)
            guard let c = FrameClock.make(frameDuration: d, frameCount: frames) else { return nil }
            return (rate.rawValue, c)
        }
    }()

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Hockey Video Analyser")
                .font(.largeTitle.weight(.semibold))

            Text("Schritt S0 — Gerüst steht. Drei Stunden Material, exakt gerechnet:")
                .foregroundStyle(.secondary)

            Grid(alignment: .leading, horizontalSpacing: 24, verticalSpacing: 6) {
                GridRow {
                    Text("Rate").gridColumnAlignment(.leading)
                    Text("Frame-Dauer")
                    Text("Frames")
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(.secondary)

                ForEach(clocks, id: \.name) { entry in
                    GridRow {
                        Text(entry.name)
                        Text("\(entry.clock.frameDuration.value)/\(entry.clock.frameDuration.timescale)")
                        Text(entry.clock.frameCount, format: .number)
                    }
                    .font(.body.monospaced())
                }
            }

            Spacer()
        }
        .padding(32)
        .frame(minWidth: 560, minHeight: 420, alignment: .topLeading)
    }
}

#Preview {
    ContentView()
}

import SwiftUI

/// Schritt S0 aus docs/06-umsetzungsplan.md: ein Fenster, das startet.
/// Mehr soll hier vorerst nicht passieren.
@main
struct HockeyVideoAnalyserApp: App {
    var body: some Scene {
        WindowGroup("Hockey Video Analyser") {
            ContentView()
        }
        .defaultSize(width: 1280, height: 800)
        .commands {
            CommandGroup(replacing: .newItem) {}   // "Neu" kommt erst in S4
        }
    }
}

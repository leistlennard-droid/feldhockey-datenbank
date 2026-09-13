import CoreMedia
import Testing
@testable import HockeyCore

/// Schritt S1 aus docs/06-umsetzungsplan.md.
///
/// Diese Tests brauchen weder eine Videodatei noch einen Player noch eine UI.
/// Sie decken die Fehlerklasse ab, die Paragraph 6 des Briefs meint: Zeit, die
/// beim Hin- und Herrechnen wandert. Derselbe Gedanke wird in S2 gegen den
/// echten `AVPlayer` wiederholt.
@Suite("FrameClock")
struct FrameClockTests {

    /// Drei Stunden — die Projektgroesse aus Paragraph 9 des Briefs.
    static let threeHours = 3 * 60 * 60

    static func clock(_ rate: FrameClock.StandardRate, hours: Int = 3) -> FrameClock {
        let d = rate.frameDuration
        // Framezahl fuer die gewuenschte Dauer, exakt: Sekunden * timescale / value
        let frames = Int(Int64(hours * 3600) * Int64(d.timescale) / d.value)
        return FrameClock.make(frameDuration: d, frameCount: frames)!
    }

    // MARK: - Der zentrale Test

    /// Fuer jeden einzelnen Frame eines Drei-Stunden-Videos muss gelten:
    /// Index -> Zeit -> Index ergibt denselben Index.
    ///
    /// Das sind je nach Rate bis zu 648.000 Pruefungen pro Rate. Sie laufen
    /// schnell, weil nur Ganzzahlarithmetik beteiligt ist — und genau das ist
    /// die Aussage des Tests.
    @Test("Index -> Zeit -> Index ueber alle Frames", arguments: FrameClock.StandardRate.allCases)
    func roundtripOverEveryFrame(rate: FrameClock.StandardRate) {
        let c = Self.clock(rate)
        var firstMismatch: Int?

        for i in 0..<c.frameCount where c.frame(containing: c.time(forFrame: i)) != i {
            firstMismatch = i
            break
        }

        #expect(firstMismatch == nil,
                "\(rate.rawValue) fps: Roundtrip scheitert erstmals bei Frame \(firstMismatch ?? -1)")
    }

    /// Der Testfall aus Paragraph 10 des Briefs, hier auf Arithmetikebene.
    @Test("1000 Schritte vor, 1000 zurueck", arguments: FrameClock.StandardRate.allCases)
    func stepSymmetry(rate: FrameClock.StandardRate) {
        let c = Self.clock(rate)
        let start = 12_345
        var frame = start

        for _ in 0..<1000 { frame = c.clamped(frame + 1) }
        for _ in 0..<1000 { frame = c.clamped(frame - 1) }

        #expect(frame == start)
        #expect(c.time(forFrame: frame) == c.time(forFrame: start))
    }

    // MARK: - Grenzen

    @Test("Frame 0 liegt bei Zeit 0")
    func firstFrame() {
        let c = Self.clock(.fps29_97)
        #expect(c.time(forFrame: 0) == CMTime(value: 0, timescale: 30000))
        #expect(c.frame(containing: .zero) == 0)
    }

    @Test("Letzter Frame liegt vor dem Ende")
    func lastFrame() {
        for rate in FrameClock.StandardRate.allCases {
            let c = Self.clock(rate)
            let last = c.time(forFrame: c.frameCount - 1)
            #expect(last < c.duration, "\(rate.rawValue): letzter Frame liegt nicht vor der Dauer")
        }
    }

    @Test("Klemmen faengt Werte ausserhalb ab")
    func clamping() {
        let c = Self.clock(.fps50)
        #expect(c.clamped(-1) == 0)
        #expect(c.clamped(-999_999) == 0)
        #expect(c.clamped(c.frameCount) == c.frameCount - 1)
        #expect(c.clamped(c.frameCount + 999_999) == c.frameCount - 1)
    }

    @Test("Negative Zeiten runden ab, nicht ab-schneiden")
    func negativeTimesFloor() {
        let c = Self.clock(.fps50)                       // Frame-Dauer 1/50
        // -0,5 Frames -> liegt in Frame -1, nicht in Frame 0
        #expect(c.frame(containing: CMTime(value: -1, timescale: 100)) == -1)
        // genau -1 Frame -> Frame -1
        #expect(c.frame(containing: CMTime(value: -1, timescale: 50)) == -1)
        // knapp vor -1 Frame -> Frame -2
        #expect(c.frame(containing: CMTime(value: -3, timescale: 100)) == -2)
    }

    // MARK: - Rundungsverhalten

    @Test("nearest rundet zum naechsten, containing rundet ab")
    func nearestVersusContaining() {
        let c = Self.clock(.fps50)                       // 1 Frame = 20 ms

        // 0,4 Frames
        let t04 = CMTime(value: 8, timescale: 1000)
        #expect(c.frame(containing: t04) == 0)
        #expect(c.frame(nearest: t04) == 0)

        // 0,6 Frames
        let t06 = CMTime(value: 12, timescale: 1000)
        #expect(c.frame(containing: t06) == 0)
        #expect(c.frame(nearest: t06) == 1)
    }

    @Test("Genau auf halber Frame-Dauer wird immer aufgerundet")
    func halfFrameRoundsUp() {
        let c = Self.clock(.fps50)                       // halbe Frame-Dauer = 10 ms
        #expect(c.frame(nearest: CMTime(value: 10, timescale: 1000)) == 1)
        #expect(c.frame(nearest: CMTime(value: 30, timescale: 1000)) == 2)
        // auch im Negativen dieselbe Richtung
        #expect(c.frame(nearest: CMTime(value: -10, timescale: 1000)) == 0)
    }

    @Test("29,97 fps ist exakt darstellbar")
    func ntscIsExact() {
        let c = Self.clock(.fps29_97)
        let last = c.frameCount - 1

        // Frame n liegt exakt bei n*1001/30000 s, ohne jede Rundung.
        #expect(c.time(forFrame: last) == CMTime(value: Int64(last) * 1001, timescale: 30000))
        #expect(c.frame(containing: c.time(forFrame: last)) == last)
    }

    /// Warum die Frame-Dauer aus `minFrameDuration` kommt und nicht aus
    /// `nominalFrameRate`.
    ///
    /// Der Fehler entsteht nicht durch schleichende Drift der Fliesskommazahl —
    /// die bliebe ueber drei Stunden unter einem Frame. Er entsteht beim
    /// Rueckweg: Aus einem `Float` wieder ein `CMTime` zu machen erzwingt die
    /// Wahl einer Timescale, und die uebliche Wahl 600 kann 1001/30000 schlicht
    /// nicht darstellen. Das Ergebnis ist dann nicht ungenau, sondern eine
    /// andere Rate.
    @Test("Der Rueckweg ueber nominalFrameRate verfehlt die Rate")
    func nominalFrameRateCannotRepresentNTSC() {
        let exact = FrameClock.StandardRate.fps29_97.frameDuration   // 1001/30000

        let nominal = Float(29.97)                                   // was der Track liefert
        let derived = CMTime(seconds: 1.0 / Double(nominal), preferredTimescale: 600)

        // 20/600 — also glatte 30 fps, nicht 29,97.
        #expect(derived.value == 20)
        #expect(derived.timescale == 600)
        #expect(derived != exact)

        // Ueber drei Stunden sind das mehr als zehn Sekunden und damit
        // mehrere hundert Frames Versatz.
        let frames = 323_675
        let a = FrameClock.make(frameDuration: exact, frameCount: frames)!
        let b = FrameClock.make(frameDuration: derived, frameCount: frames)!
        #expect(CMTimeGetSeconds(CMTimeSubtract(a.duration, b.duration)) > 10)
    }

    // MARK: - Erzeugung

    @Test("Angeschnittener letzter Frame zaehlt mit")
    func partialTrailingFrame() {
        let d = CMTime(value: 1, timescale: 50)
        // 100 volle Frames
        #expect(FrameClock(frameDuration: d, duration: CMTime(value: 100, timescale: 50))?.frameCount == 100)
        // 100 volle Frames plus ein halber
        #expect(FrameClock(frameDuration: d, duration: CMTime(value: 201, timescale: 100))?.frameCount == 101)
    }

    @Test("Ungueltige Eingaben ergeben keine Clock")
    func invalidInputs() {
        let ok = CMTime(value: 1, timescale: 50)
        #expect(FrameClock(frameDuration: .invalid, duration: ok) == nil)
        #expect(FrameClock(frameDuration: .zero, duration: ok) == nil)
        #expect(FrameClock(frameDuration: .indefinite, duration: ok) == nil)
        #expect(FrameClock(frameDuration: ok, duration: .invalid) == nil)
        #expect(FrameClock(frameDuration: ok, duration: .indefinite) == nil)
        #expect(FrameClock(frameDuration: CMTime(value: -1, timescale: 50), duration: ok) == nil)
    }

    @Test("Speicherprimitive rekonstruieren dieselbe Clock", arguments: FrameClock.StandardRate.allCases)
    func reconstructionFromStoredPrimitives(rate: FrameClock.StandardRate) {
        let original = Self.clock(rate)

        // So, wie VideoSource in docs/02-domaenenmodell.md es zurueckliest.
        let restored = FrameClock(
            frameDuration: CMTime(value: original.frameDurationValue,
                                  timescale: original.frameDurationTimescale),
            duration: CMTime(value: original.durationValue,
                             timescale: original.durationTimescale)
        )

        #expect(restored == original)
        #expect(restored?.frameCount == original.frameCount)
    }

    // MARK: - Arithmetik-Hilfsfunktion

    @Test("Kuerzen der Timescales veraendert das Ergebnis nicht")
    func splitIsInvariantToTimescale() {
        let d = CMTime(value: 1001, timescale: 30000)
        let c = FrameClock.make(frameDuration: d, frameCount: 1000)!

        // Derselbe Zeitpunkt in vier Timescales ausgedrueckt.
        let inNative      = CMTime(value: 100 * 1001, timescale: 30000)
        let in600         = CMTimeConvertScale(inNative, timescale: 600, method: .roundHalfAwayFromZero)
        let inMillis      = CMTimeConvertScale(inNative, timescale: 1000, method: .roundHalfAwayFromZero)
        let inNanos       = CMTimeConvertScale(inNative, timescale: 1_000_000_000, method: .roundHalfAwayFromZero)

        #expect(c.frame(containing: inNative) == 100)
        // Die konvertierten Werte sind selbst schon gerundet; nearest faengt das auf.
        #expect(c.frame(nearest: in600) == 100)
        #expect(c.frame(nearest: inMillis) == 100)
        #expect(c.frame(nearest: inNanos) == 100)
    }
}

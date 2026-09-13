import CoreMedia
import Foundation

/// Die einzige Stelle im Programm, die Zeit in Frames umrechnet.
///
/// Siehe `docs/03-video-engine.md`. Zwei Entwurfsentscheidungen, die hier
/// sichtbar werden und im Rest des Programms vorausgesetzt sind:
///
/// 1. Gespeichert werden Frame-Indizes als `Int`, nicht `CMTime`. Zwei `CMTime`
///    mit unterschiedlicher Timescale koennen denselben Zeitpunkt meinen;
///    Gleichheit waere damit eine Toleranzfrage. Frame-Indizes sind
///    Ganzzahlen und exakt vergleichbar.
///
/// 2. Die Frame-Dauer kommt aus `AVAssetTrack.minFrameDuration`, nicht aus
///    `nominalFrameRate`. Letzteres ist ein `Float`, und der Rueckweg zu einem
///    `CMTime` erzwingt das Raten einer Timescale: `CMTime(seconds: 1/29.97,
///    preferredTimescale: 600)` ergibt 20/600, also glatte 30 fps. Ueber drei
///    Stunden sind das zehn Sekunden Versatz.
///
/// Die Zeitwerte werden als Primitive gehalten und `CMTime` nur berechnet.
/// Damit ist der Typ zweifelsfrei `Sendable` und die Felder entsprechen eins
/// zu eins denen von `VideoSource` in `docs/02-domaenenmodell.md`.
public struct FrameClock: Sendable, Hashable {

    public let frameDurationValue: Int64
    public let frameDurationTimescale: Int32
    public let durationValue: Int64
    public let durationTimescale: Int32

    /// Anzahl der Frames. Der letzte Frame darf kuerzer als `frameDuration`
    /// sein; er zaehlt trotzdem mit.
    public let frameCount: Int

    public var frameDuration: CMTime {
        CMTime(value: frameDurationValue, timescale: frameDurationTimescale)
    }

    public var duration: CMTime {
        CMTime(value: durationValue, timescale: durationTimescale)
    }

    // MARK: - Erzeugung

    /// Scheitert bei ungueltigen, nicht-numerischen, negativen oder
    /// Null-Werten. Ein Asset, das so etwas liefert, ist kaputt, und ein
    /// stillschweigender Ersatzwert wuerde den Fehler nur verschieben.
    public init?(frameDuration: CMTime, duration: CMTime) {
        guard frameDuration.isValid, frameDuration.isNumeric,
              frameDuration.value > 0, frameDuration.timescale > 0,
              duration.isValid, duration.isNumeric,
              duration.value >= 0, duration.timescale > 0
        else { return nil }

        self.frameDurationValue = frameDuration.value
        self.frameDurationTimescale = frameDuration.timescale
        self.durationValue = duration.value
        self.durationTimescale = duration.timescale

        let split = Self.split(duration, by: frameDuration)
        // Aufrunden: ein angeschnittener letzter Frame ist ein Frame.
        self.frameCount = Int(split.remainder > 0 ? split.quotient + 1 : split.quotient)
    }

    /// Erzeugt eine Clock aus Frame-Dauer und Frame-Anzahl. Die Dauer ist dann
    /// exakt das Produkt. Fuer Tests und fuer die Rekonstruktion aus der
    /// Persistenz.
    public static func make(frameDuration: CMTime, frameCount: Int) -> FrameClock? {
        guard frameCount >= 0, frameDuration.value > 0, frameDuration.timescale > 0
        else { return nil }
        let total = CMTime(value: frameDuration.value * Int64(frameCount),
                           timescale: frameDuration.timescale)
        return FrameClock(frameDuration: frameDuration, duration: total)
    }

    // MARK: - Umrechnung

    /// Startzeitpunkt des Frames mit diesem Index. Exakt, ohne Rundung.
    ///
    /// Bewusst nicht ueber `CMTimeMultiply`: dessen Multiplikator ist ein
    /// `Int32`, was bei langem Material zur Grenze wird. Direkte
    /// `Int64`-Multiplikation kostet nichts und hat die Grenze nicht.
    public func time(forFrame index: Int) -> CMTime {
        CMTime(value: frameDurationValue * Int64(index),
               timescale: frameDurationTimescale)
    }

    /// Der Frame, der zu diesem Zeitpunkt angezeigt wird. Rundet ab, auch bei
    /// negativen Zeiten (Abrunden, nicht Abschneiden).
    public func frame(containing time: CMTime) -> Int {
        Int(Self.split(time, by: frameDuration).quotient)
    }

    /// Der naechstgelegene Frame-Anfang. Fuer Import, Snapping und
    /// Trim-Grenzen.
    ///
    /// Genau auf halber Frame-Dauer wird zum groesseren Index gerundet, in
    /// beiden Vorzeichenrichtungen. Die Richtung ist beliebig, aber sie muss
    /// festgelegt sein und ueberall dieselbe: hier ist sie es.
    public func frame(nearest time: CMTime) -> Int {
        let s = Self.split(time, by: frameDuration)
        return Int(2 * s.remainder >= s.divisor ? s.quotient + 1 : s.quotient)
    }

    /// Begrenzt auf `[0, frameCount)`.
    public func clamped(_ index: Int) -> Int {
        guard frameCount > 0 else { return 0 }
        return min(max(index, 0), frameCount - 1)
    }

    // MARK: - Arithmetik

    /// Teilt `time` durch `unit` in Ganzzahlarithmetik.
    ///
    /// time/unit = (tv * us) / (ts * uv). Die Timescales werden vorher durch
    /// ihren groessten gemeinsamen Teiler gekuerzt — sie teilen sich in der
    /// Praxis fast immer grosse Faktoren (600 und 30000 etwa kuerzen sich auf
    /// 1 und 50), und ohne das Kuerzen wird der Zaehler bei
    /// Nanosekunden-Timescales unnoetig gross.
    ///
    /// `remainder` ist immer in `[0, divisor)`, auch bei negativer Zeit.
    static func split(_ time: CMTime, by unit: CMTime)
        -> (quotient: Int64, remainder: Int64, divisor: Int64)
    {
        let tv = time.value
        let ts = Int64(time.timescale)
        let uv = unit.value
        let us = Int64(unit.timescale)

        let g = greatestCommonDivisor(us, ts)
        let numerator = tv * (us / g)
        let divisor = (ts / g) * uv

        var quotient = numerator / divisor
        var remainder = numerator - quotient * divisor
        if remainder < 0 {
            quotient -= 1
            remainder += divisor
        }
        return (quotient, remainder, divisor)
    }

    static func greatestCommonDivisor(_ a: Int64, _ b: Int64) -> Int64 {
        var x = abs(a), y = abs(b)
        while y != 0 { (x, y) = (y, x % y) }
        return x == 0 ? 1 : x
    }
}

// MARK: - Gebraeuchliche Frameraten

extension FrameClock {

    /// Exakte Frame-Dauern der Raten, die im Sportvideo vorkommen.
    ///
    /// Die vier NTSC-Raten sind der Grund, warum `nominalFrameRate` als
    /// Grundlage ausscheidet: 30000/1001 ist als `Float` nicht darstellbar.
    public enum StandardRate: String, Sendable, CaseIterable {
        case fps24        = "24"
        case fps25        = "25"
        case fps30        = "30"
        case fps50        = "50"
        case fps60        = "60"
        case fps23_976    = "24000/1001"
        case fps29_97     = "30000/1001"
        case fps59_94     = "60000/1001"

        public var frameDuration: CMTime {
            switch self {
            case .fps24:     CMTime(value: 1,    timescale: 24)
            case .fps25:     CMTime(value: 1,    timescale: 25)
            case .fps30:     CMTime(value: 1,    timescale: 30)
            case .fps50:     CMTime(value: 1,    timescale: 50)
            case .fps60:     CMTime(value: 1,    timescale: 60)
            case .fps23_976: CMTime(value: 1001, timescale: 24000)
            case .fps29_97:  CMTime(value: 1001, timescale: 30000)
            case .fps59_94:  CMTime(value: 1001, timescale: 60000)
            }
        }
    }
}

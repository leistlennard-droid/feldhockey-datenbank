// swift-tools-version: 6.0
import PackageDescription

// Lokales Paket, keine externen Abhaengigkeiten.
//
// Der Grund fuer dieses Paket: Die reine Frame-Arithmetik haengt nur an
// CoreMedia. Als eigenstaendiges Paket laesst sie sich mit "swift test" im
// Terminal pruefen, ohne Xcode-Projekt, ohne UI und ohne Videodatei. Das ist
// Schritt S1 aus docs/06-umsetzungsplan.md, und es ist der Schritt, in dem die
// Frame-Genauigkeit aus Paragraph 6 des Briefs tatsaechlich entschieden wird.
//
// Das App-Target bindet dieses Paket spaeter als lokale Abhaengigkeit ein.

let package = Package(
    name: "HockeyCore",
    platforms: [.macOS("26.0")],
    products: [
        .library(name: "HockeyCore", targets: ["HockeyCore"])
    ],
    targets: [
        .target(
            name: "HockeyCore",
            swiftSettings: [.swiftLanguageMode(.v6)]
        ),
        .testTarget(
            name: "HockeyCoreTests",
            dependencies: ["HockeyCore"],
            swiftSettings: [.swiftLanguageMode(.v6)]
        )
    ]
)

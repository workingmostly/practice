import CoreText
import SwiftUI

/// Practice's colours, the same as the website and app: see packages/brand/tokens.css and globals.css.
extension Color {
    /// SwiftUI works colours out away from the main thread while it animates, so this can't be tied to it.
    nonisolated init(light: UInt32, dark: UInt32) {
        self.init(uiColor: UIColor { @Sendable in UIColor(hex: $0.userInterfaceStyle == .dark ? dark : light) })
    }

    /// Behind everything: what shows around the big card each page is on.
    static let paper = Color(light: 0xF4F2EE, dark: 0x131211)
    /// The page itself.
    static let card = Color(light: 0xFFFFFF, dark: 0x1F1E1C)
    /// Panels on the page.
    static let panel = Color(light: 0xF7F5F2, dark: 0x292725)
    static let soft = Color(light: 0xEEEBE6, dark: 0x35322F)
    static let line = Color(light: 0xECE9E3, dark: 0x33302D)
    /// Round the big card, where it meets the paper.
    static let edge = Color(light: 0xE0DCD4, dark: 0x3A3734)
    static let ink = Color(light: 0x111111, dark: 0xF4F2EE)
    static let onInk = Color(light: 0xF4F2EE, dark: 0x111111)
    static let words = Color(light: 0x1F1E1C, dark: 0xECE9E3)
    static let muted = Color(light: 0x6F6B65, dark: 0xA39E97)
    static let faint = Color(light: 0x9A958E, dark: 0x7A756E)
    /// Orange means "needs a look". Never buttons.
    static let accent = Color(light: 0xE8692B, dark: 0xE8692B)
    static let go = Color(light: 0x2DA160, dark: 0x2DA160)
    /// The line across the calendar at the time it is now.
    static let now = Color(light: 0xE5484D, dark: 0xE5484D)
    static let stop = Color(light: 0xC2412D, dark: 0xE0664F)
}

extension UIColor {
    nonisolated convenience init(hex: UInt32) {
        self.init(red: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: 1)
    }
}

/// What to call what it's running on.
enum Device {
    static let isPad = UIDevice.current.userInterfaceIdiom == .pad
    static var name: String { isPad ? "iPad" : "phone" }
}

/// Geist, Practice's typeface, at the sizes the app uses. They grow with the phone's text size.
enum Geist {
    static func register() {
        guard let url = Bundle.main.url(forResource: "Geist", withExtension: "woff2") else { return }
        CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        // The titles UIKit draws at the top of each screen.
        let bar = UINavigationBar.appearance()
        let further = NSMutableParagraphStyle()
        further.firstLineHeadIndent = 6
        bar.largeTitleTextAttributes = [.font: ui("SemiBold", 32, .largeTitle), .kern: -0.8, .paragraphStyle: further]
        bar.titleTextAttributes = [.font: ui("SemiBold", 17, .headline)]
        UISegmentedControl.appearance().setTitleTextAttributes([.font: ui("Medium", 15, .subheadline)], for: .normal)
        // Counts are orange, as on the web, rather than red.
        let tabs = UITabBarAppearance()
        tabs.configureWithTransparentBackground()
        for item in [tabs.stackedLayoutAppearance, tabs.inlineLayoutAppearance, tabs.compactInlineLayoutAppearance] {
            item.normal.badgeBackgroundColor = UIColor(hex: 0xE8692B)
            item.selected.badgeBackgroundColor = UIColor(hex: 0xE8692B)
        }
        UITabBar.appearance().standardAppearance = tabs
        UITabBar.appearance().scrollEdgeAppearance = tabs
    }

    static func ui(_ weight: String, _ size: CGFloat, _ style: UIFont.TextStyle) -> UIFont {
        UIFontMetrics(forTextStyle: style).scaledFont(for: UIFont(name: "Geist-\(weight)", size: size) ?? .systemFont(ofSize: size, weight: .semibold), maximumPointSize: size * 1.4)
    }
}

extension Font {
    static let greeting = custom("Geist-SemiBold", size: 32, relativeTo: .largeTitle)
    static let display = custom("Geist-SemiBold", size: 28, relativeTo: .title)
    static let figure = custom("Geist-SemiBold", size: 24, relativeTo: .title2)
    static let heading = custom("Geist-SemiBold", size: 20, relativeTo: .title3)
    static let strong = custom("Geist-SemiBold", size: 16, relativeTo: .body)
    static let name = custom("Geist-Medium", size: 16, relativeTo: .body)
    static let text = custom("Geist-Regular", size: 16, relativeTo: .body)
    static let small = custom("Geist-Regular", size: 14, relativeTo: .subheadline)
    static let smallStrong = custom("Geist-Medium", size: 14, relativeTo: .subheadline)
    static let tinyText = custom("Geist-Regular", size: 12.5, relativeTo: .caption)
    static let tiny = custom("Geist-Medium", size: 12, relativeTo: .caption)
}

/// The Practice mark, 26 by 20.
nonisolated struct Mark: Shape {
    func path(in rect: CGRect) -> Path {
        let k = min(rect.width / 26, rect.height / 20)
        let top = UnevenRoundedRectangle(topLeadingRadius: 5 * k, bottomLeadingRadius: 0, bottomTrailingRadius: 5 * k, topTrailingRadius: 1.5 * k, style: .circular)
        let bottom = UnevenRoundedRectangle(topLeadingRadius: 5 * k, bottomLeadingRadius: 1.5 * k, bottomTrailingRadius: 5 * k, topTrailingRadius: 0, style: .circular)
        var p = top.path(in: CGRect(x: 13 * k, y: 0, width: 13 * k, height: 10 * k))
        p.addPath(bottom.path(in: CGRect(x: 0, y: 10 * k, width: 13 * k, height: 10 * k)))
        return p.offsetBy(dx: rect.minX + (rect.width - 26 * k) / 2, dy: rect.minY + (rect.height - 20 * k) / 2)
    }
}

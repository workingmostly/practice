import SwiftUI

/// An exercise drawn by the server's own figures (lib/exercises), as shapes in a square 100 across.
struct Figure: Codable, Hashable {
    struct Part: Codable, Hashable { var t: String; var n: [Double]; var fill: String?; var stroke: String?; var outline: Bool? }
    var bg: String
    var outline: Double
    var shapes: [Part]

    /// Part of the way from this moment of a movement to the next.
    func toward(_ next: Figure, _ k: Double) -> Figure {
        guard next.shapes.count == shapes.count else { return self }
        var f = self
        for i in shapes.indices where shapes[i].n.count == next.shapes[i].n.count {
            f.shapes[i].n = zip(shapes[i].n, next.shapes[i].n).map { $0 + ($1 - $0) * k }
        }
        return f
    }

    func draw(_ c: GraphicsContext, _ size: CGSize) {
        var c = c
        let k = min(size.width, size.height) / 100
        c.translateBy(x: (size.width - 100 * k) / 2, y: (size.height - 100 * k) / 2)
        c.scaleBy(x: k, y: k)
        for s in shapes {
            let n = s.n.map { CGFloat($0) }
            let path = Self.path(s.t, n)
            if s.t == "line" {
                c.stroke(path, with: .color(Color(hex: s.stroke)), style: .init(lineWidth: n[4], lineCap: .round))
                continue
            }
            // An edge in the background's colour, so a limb in front stands out from one behind.
            if s.outline == true { c.stroke(path, with: .color(Color(hex: bg)), lineWidth: outline) }
            if let fill = s.fill, fill != "none" { c.fill(path, with: .color(Color(hex: fill))) }
            if s.t == "circle", let stroke = s.stroke, n[3] > 0 { c.stroke(path, with: .color(Color(hex: stroke)), lineWidth: n[3]) }
        }
    }

    private static func path(_ t: String, _ n: [CGFloat]) -> Path {
        func round(_ x: CGFloat, _ y: CGFloat, _ rx: CGFloat, _ ry: CGFloat) -> CGRect { CGRect(x: x - rx, y: y - ry, width: rx * 2, height: ry * 2) }
        switch t {
        case "circle": return Path(ellipseIn: round(n[0], n[1], n[2], n[2]))
        case "ellipse": return Path(ellipseIn: round(n[0], n[1], n[2], n[3]))
        case "line": return Path { $0.move(to: .init(x: n[0], y: n[1])); $0.addLine(to: .init(x: n[2], y: n[3])) }
        case "rect":
            return Path(roundedRect: CGRect(x: -n[2] / 2, y: -n[3] / 2, width: n[2], height: n[3]), cornerRadius: min(n[4], n[2] / 2, n[3] / 2))
                .applying(CGAffineTransform(translationX: n[0], y: n[1]).rotated(by: n[5] * .pi / 180))
        default: // A limb: two circles, and the straight sides that touch them both.
            let a = CGPoint(x: n[0], y: n[1]), b = CGPoint(x: n[2], y: n[3]), ra = n[4], rb = n[5]
            var p = Path(ellipseIn: round(a.x, a.y, ra, ra))
            p.addEllipse(in: round(b.x, b.y, rb, rb))
            let d = hypot(b.x - a.x, b.y - a.y)
            guard d > abs(ra - rb) + 0.01 else { return p }
            let th = atan2(b.y - a.y, b.x - a.x), ph = acos((ra - rb) / d)
            func at(_ c: CGPoint, _ r: CGFloat, _ g: CGFloat) -> CGPoint { .init(x: c.x + r * cos(g), y: c.y + r * sin(g)) }
            // The same way round as the circles, or where they overlap would be left empty.
            p.addLines([at(a, ra, th - ph), at(b, rb, th - ph), at(b, rb, th + ph), at(a, ra, th + ph)])
            p.closeSubpath()
            return p
        }
    }
}

extension Color {
    init(hex: String?) { self.init(uiColor: UIColor(hex: UInt32(hex ?? "", radix: 16) ?? 0)) }
}

/// An exercise's picture, or its initials when a coach's own name for it doesn't say what it is.
struct ExerciseTile: View {
    let exercise: Day.Exercise
    var size: CGFloat = 44
    var body: some View {
        Group {
            if let f = exercise.figure {
                Canvas { c, s in f.draw(c, s) }.background(Color(hex: f.bg))
            } else {
                Text(exercise.name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased())
                    .font(.custom("Geist-SemiBold", fixedSize: size * 0.32)).foregroundStyle(Color.muted)
                    .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.soft)
            }
        }
        .frame(width: size, height: size).clipShape(.rect(cornerRadius: size * 0.27, style: .continuous)).accessibilityHidden(true)
    }
}

/// The movement, over and over. Its start and finish side by side for anyone who'd rather things didn't move.
struct MovingFigure: View {
    let guide: Guide
    @Environment(\.accessibilityReduceMotion) private var still
    var body: some View {
        if let first = guide.frames.first {
            Group {
                if guide.frames.count == 1 { Canvas { c, s in first.draw(c, s) } } else if still {
                    HStack(spacing: 0) {
                        Canvas { c, s in first.draw(c, s) }
                        Canvas { c, s in guide.frames[guide.loops ? guide.frames.count / 2 : guide.frames.count - 1].draw(c, s) }
                    }
                } else {
                    TimelineView(.animation) { t in
                        let at = progress(t.date.timeIntervalSinceReferenceDate) * Double(guide.frames.count - 1)
                        let i = min(Int(at), guide.frames.count - 2)
                        Canvas { c, s in guide.frames[i].toward(guide.frames[i + 1], at - Double(i)).draw(c, s) }
                    }
                }
            }
            .frame(maxWidth: .infinity).background(Color(hex: first.bg)).accessibilityHidden(true)
        }
    }
    /// A short pause at each end, and easing between.
    private func progress(_ t: Double) -> Double {
        let x = (t / max(guide.secs, 0.1)).truncatingRemainder(dividingBy: 1)
        if guide.loops { return x }
        func ease(_ v: Double) -> Double { v < 0.5 ? 2 * v * v : 1 - pow(-2 * v + 2, 2) / 2 }
        if x < 0.08 { return 0 }
        if x < 0.46 { return ease((x - 0.08) / 0.38) }
        return x < 0.54 ? 1 : 1 - ease((x - 0.54) / 0.46)
    }
}

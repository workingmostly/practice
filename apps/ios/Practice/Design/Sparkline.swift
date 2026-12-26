import SwiftUI

/// The web's small trend line: green when the latest point is up, red when it's down. When `partial`, the last
/// stretch is dashed, for a month that hasn't finished.
struct Sparkline: View {
    let trend: Trend
    var partial = false

    static func isWorthDrawing(_ t: Trend) -> Bool { t.points.count > 1 && t.points.contains { $0 != 0 } }

    var body: some View {
        let last = trend.points.count - 1
        let solid = partial ? last - 1 : last
        ZStack {
            Line(points: trend.points, from: 0, to: solid, closed: true).fill(tone.opacity(0.1))
            Line(points: trend.points, from: 0, to: solid).stroke(tone, style: .init(lineWidth: 1.75, lineCap: .round, lineJoin: .round))
            if partial { Line(points: trend.points, from: solid, to: last).stroke(tone, style: .init(lineWidth: 1.75, lineCap: .round, dash: [2, 3.5])) }
        }
        .accessibilityHidden(true)
    }
    private var tone: Color {
        switch trend.direction { case .up: .go; case .down: .stop; case .flat: .faint }
    }

    private nonisolated struct Line: Shape {
        let points: [Double], from: Int, to: Int
        var closed = false
        func path(in r: CGRect) -> Path {
            let low = points.min() ?? 0, high = points.max() ?? 0
            func at(_ i: Int) -> CGPoint {
                // A flat line sits in the middle rather than on the floor.
                let up = high == low ? 0.5 : (points[i] - low) / (high - low)
                return CGPoint(x: r.minX + r.width * CGFloat(i) / CGFloat(points.count - 1), y: r.maxY - r.height * up)
            }
            var p = Path()
            p.move(to: at(from))
            for i in from...to { p.addLine(to: at(i)) }
            if closed {
                p.addLine(to: CGPoint(x: at(to).x, y: r.maxY + 3))
                p.addLine(to: CGPoint(x: at(from).x, y: r.maxY + 3))
                p.closeSubpath()
            }
            return p
        }
    }
}

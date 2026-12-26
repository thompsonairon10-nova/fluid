import Cocoa
import CoreGraphics

// The Electron viewer observes only the exact app named by the successful
// Powers tool receipt. This helper never launches, focuses, or changes anything.
let args = CommandLine.arguments
guard args.count == 3, let app = NSWorkspace.shared.frontmostApplication,
      app.activationPolicy == .regular, !app.isTerminated else { print("{\"visible\":false}"); exit(0) }
let kind = args[1], target = args[2]
let actualName = app.localizedName ?? ""
let appURL = app.bundleURL
let normalized = target.lowercased().hasSuffix(".app") ? String(target.dropLast(4)) : target
let matches: Bool
switch kind {
case "bundle": matches = app.bundleIdentifier?.caseInsensitiveCompare(target) == .orderedSame
case "name": matches = actualName.caseInsensitiveCompare(normalized) == .orderedSame ||
    appURL?.deletingPathExtension().lastPathComponent.caseInsensitiveCompare(normalized) == .orderedSame
case "path": matches = appURL?.standardizedFileURL.resolvingSymlinksInPath().path ==
    URL(fileURLWithPath: target).standardizedFileURL.resolvingSymlinksInPath().path
default: matches = false
}
let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements], kCGNullWindowID) as? [[String:Any]] ?? []
let visible = matches && windows.contains { row in
    guard (row[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value == app.processIdentifier,
          (row[kCGWindowLayer as String] as? NSNumber)?.intValue == 0,
          let bounds = row[kCGWindowBounds as String] as? [String:Any],
          let w = bounds["Width"] as? NSNumber, let h = bounds["Height"] as? NSNumber else { return false }
    return w.doubleValue >= 80 && h.doubleValue >= 60 && ((row[kCGWindowAlpha as String] as? NSNumber)?.doubleValue ?? 1) > 0.01
}
let response: [String:Any] = visible ? ["visible":true,"app":actualName] : ["visible":false]
if let data = try? JSONSerialization.data(withJSONObject: response),
   let result = String(data:data,encoding:.utf8) { print(result) }

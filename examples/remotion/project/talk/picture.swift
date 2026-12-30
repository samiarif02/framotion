// picture in.jpg out.png [x,y] : cuts out what stands in front, in black and white with full contrast. x,y (0 to 1, from the top left) picks one thing when there are several.
import AppKit
import CoreImage
import Vision
let a = CommandLine.arguments
func stop(_ t: String) -> Never { FileHandle.standardError.write((t + "\n").data(using: .utf8)!); exit(1) }
guard a.count > 2, var ci = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true]) else { stop("this image can't be opened") }
guard #available(macOS 14.0, *) else { stop("this needs macOS 14 or newer") }
let long = max(ci.extent.width, ci.extent.height)
if long > 2400 { ci = ci.transformed(by: CGAffineTransform(scaleX: 2400 / long, y: 2400 / long)) }
let ctx = CIContext(), req = VNGenerateForegroundInstanceMaskRequest(), h = VNImageRequestHandler(ciImage: ci)
try h.perform([req])
guard let r = req.results?.first else { stop("nothing stands in front of the background here") }
var which = r.allInstances
if a.count > 3 {
  let p = a[3].split(separator: ",").compactMap { Double($0) }, m = r.instanceMask
  if p.count != 2 { stop("write the place as x,y between 0 and 1") }
  CVPixelBufferLockBaseAddress(m, .readOnly)
  let w = CVPixelBufferGetWidth(m), hh = CVPixelBufferGetHeight(m), row = CVPixelBufferGetBytesPerRow(m), base = CVPixelBufferGetBaseAddress(m)!.assumingMemoryBound(to: UInt8.self)
  let n = Int(base[min(hh - 1, Int(p[1] * Double(hh))) * row + min(w - 1, Int(p[0] * Double(w)))])
  CVPixelBufferUnlockBaseAddress(m, .readOnly)
  if n == 0 { stop("there is only background at \(a[3])") }
  which = IndexSet(integer: n)
}
let cut = CIImage(cvPixelBuffer: try r.generateMaskedImage(ofInstances: which, from: h, croppedToInstancesExtent: true))
let W = Int(cut.extent.width), H = Int(cut.extent.height), space = CGColorSpace(name: CGColorSpace.sRGB)!
var px = [UInt8](repeating: 0, count: W * H * 4)
ctx.render(cut, toBitmap: &px, rowBytes: W * 4, bounds: cut.extent, format: .RGBA8, colorSpace: space)
// Grey, and from full black to full white: pictures from many places then look like one print.
var count = [Int](repeating: 0, count: 256), all = 0, grey = [Double](repeating: 0, count: W * H)
for i in 0..<(W * H) {
  let al = Double(px[i * 4 + 3]); if al < 8 { continue }
  let y = min(255, (0.3 * Double(px[i * 4]) + 0.59 * Double(px[i * 4 + 1]) + 0.11 * Double(px[i * 4 + 2])) * 255 / al)
  grey[i] = y; if al > 200 { count[Int(y)] += 1; all += 1 }
}
if all == 0 { stop("nothing is left of this picture") }
func at(_ q: Double) -> Double { var s = 0; for v in 0..<256 { s += count[v]; if Double(s) >= q * Double(all) { return Double(v) } }; return 255 }
let lo = at(0.02), hi = max(lo + 30, at(0.985)), mid = min(0.9, max(0.1, (at(0.5) - lo) / (hi - lo))), bend = min(1.25, max(0.6, log(0.42) / log(mid)))
for i in 0..<(W * H) {
  let al = Double(px[i * 4 + 3]) / 255, edge = min(1, max(0, (al - 0.3) / 0.55)), v = pow(min(1, max(0, (grey[i] - lo) / (hi - lo))), bend), s = v * 0.6 + v * v * (3 - 2 * v) * 0.4
  let g = UInt8((12 + 236 * s) * edge); px[i * 4] = g; px[i * 4 + 1] = g; px[i * 4 + 2] = g; px[i * 4 + 3] = UInt8(edge * 255)
}
let out = CIImage(bitmapData: Data(px), bytesPerRow: W * 4, size: CGSize(width: W, height: H), format: .RGBA8, colorSpace: space)
try ctx.writePNGRepresentation(of: out, to: URL(fileURLWithPath: a[2]), format: .RGBA8, colorSpace: space)
print("\(W) x \(H)")

// matte <film> <out.mov>: a gray film, white where the person is. Uses macOS Vision, on this Mac only.
import AVFoundation
import CoreImage
import Vision
let a = CommandLine.arguments
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let out = URL(fileURLWithPath: a[2])
try? FileManager.default.removeItem(at: out)
let track = asset.tracks(withMediaType: .video)[0]
let size = track.naturalSize.applying(track.preferredTransform)
let (w, h) = (Int(abs(size.width)), Int(abs(size.height)))
let reader = try AVAssetReader(asset: asset)
let comp = AVVideoComposition(propertiesOf: asset)
let ro = AVAssetReaderVideoCompositionOutput(videoTracks: [track], videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
ro.videoComposition = comp
reader.add(ro)
let writer = try AVAssetWriter(outputURL: out, fileType: .mov)
let wi = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 12_000_000]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: wi, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
writer.add(wi); reader.startReading(); writer.startWriting()
let req = VNGeneratePersonSegmentationRequest()
req.qualityLevel = .accurate
req.outputPixelFormat = kCVPixelFormatType_OneComponent8
let face = VNDetectFaceRectanglesRequest()
let seq = VNSequenceRequestHandler()
let ctx = CIContext()
/// People who pass by far behind are cut out too. Everything that hangs together is one piece: pieces much smaller than the largest one go. A raised hand or a second speaker is large enough to stay.
func keepSpeaker(_ m: CVPixelBuffer) {
  CVPixelBufferLockBaseAddress(m, []); defer { CVPixelBufferUnlockBaseAddress(m, []) }
  let w = CVPixelBufferGetWidth(m), h = CVPixelBufferGetHeight(m), row = CVPixelBufferGetBytesPerRow(m), p = CVPixelBufferGetBaseAddress(m)!.assumingMemoryBound(to: UInt8.self)
  let c = max(4, w / 200), gw = (w + c - 1) / c, gh = (h + c - 1) / c
  var piece = [Int](repeating: 0, count: gw * gh), sizes = [0]
  for y in 0..<gh { for x in 0..<gw where p[min(h - 1, y * c + c / 2) * row + min(w - 1, x * c + c / 2)] > 70 { piece[y * gw + x] = -1 } }
  for i in 0..<(gw * gh) where piece[i] == -1 {
    var todo = [i], n = 0; let id = sizes.count; piece[i] = id
    while let k = todo.popLast() {
      n += 1; let x = k % gw
      for q in [x > 0 ? k - 1 : -1, x < gw - 1 ? k + 1 : -1, k - gw, k + gw] where q >= 0 && q < gw * gh && piece[q] == -1 { piece[q] = id; todo.append(q) }
    }
    sizes.append(n)
  }
  guard let most = sizes.max(), most > 0 else { return }
  let keep = sizes.map { Double($0) > 0.04 * Double(most) }
  // A cell stays when a kept piece is in it or right beside it, so that soft edges stay whole.
  for y in 0..<gh { for x in 0..<gw {
    var stay = false
    for dy in -2...2 { for dx in -2...2 { let a = x + dx, b = y + dy; if a >= 0, b >= 0, a < gw, b < gh, piece[b * gw + a] > 0, keep[piece[b * gw + a]] { stay = true } } }
    if !stay { for yy in (y * c)..<min(h, (y + 1) * c) { memset(p + yy * row + x * c, 0, min(c, w - x * c)) } }
  } }
}
var first: CMTime? = nil
var n = 0
while let sb = ro.copyNextSampleBuffer(), let px = CMSampleBufferGetImageBuffer(sb) {
  autoreleasepool {
    let t = CMSampleBufferGetPresentationTimeStamp(sb)
    if first == nil { first = t; writer.startSession(atSourceTime: t) }
    try! seq.perform([req, face], on: px)
    let found = req.results!.first!.pixelBuffer
    keepSpeaker(found)
    let m = CIImage(cvPixelBuffer: found)
    let big = m.transformed(by: CGAffineTransform(scaleX: CGFloat(w) / m.extent.width, y: CGFloat(h) / m.extent.height))
    let grey = big.applyingFilter("CIColorMatrix", parameters: ["inputRVector": CIVector(x: 1, y: 0, z: 0, w: 0), "inputGVector": CIVector(x: 1, y: 0, z: 0, w: 0), "inputBVector": CIVector(x: 1, y: 0, z: 0, w: 0)])
    var o: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &o)
    ctx.render(grey, to: o!)
    while !wi.isReadyForMoreMediaData { usleep(1000) }
    ad.append(o!, withPresentationTime: t)
    if let f = face.results?.max(by: { $0.boundingBox.width < $1.boundingBox.width }) {
      let b = f.boundingBox
      print(String(format: "%.3f %.4f %.4f %.4f %.4f", (t - first!).seconds, b.minX, 1 - b.maxY, b.width, b.height))
    }
    n += 1
  }
}
wi.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
FileHandle.standardError.write("\(n) frames\n".data(using: .utf8)!)

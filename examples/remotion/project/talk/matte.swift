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
var first: CMTime? = nil
var n = 0
while let sb = ro.copyNextSampleBuffer(), let px = CMSampleBufferGetImageBuffer(sb) {
  autoreleasepool {
    let t = CMSampleBufferGetPresentationTimeStamp(sb)
    if first == nil { first = t; writer.startSession(atSourceTime: t) }
    try! seq.perform([req, face], on: px)
    let m = CIImage(cvPixelBuffer: req.results!.first!.pixelBuffer)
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

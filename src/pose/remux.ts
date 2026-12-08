// Turns a camera recording into a normal, seekable video file (without re-encoding).

/**
 * Browsers write camera recordings for streaming: WebM files (Firefox) have no seek index and
 * no duration, Chrome's MP4 is fragmented. Seeking in such a file lands on the wrong picture
 * (measured in Firefox: always the nearest keyframe, several seconds off), so the player in the
 * report would show a different picture than the skeleton. Rewriting the container only copies
 * the encoded frames (about half a second for 20 s of video) and also gives a proper file for
 * saving. Returns the recording unchanged if that is not possible.
 */
export async function makeSeekable(recording: Blob): Promise<Blob> {
  try {
    const { BlobSource, BufferTarget, Conversion, Input, MATROSKA, MP4, Mp4OutputFormat, Output, QTFF, WEBM, WebMOutputFormat } =
      await import('./mediaWrite')
    const input = new Input({ formats: [MP4, QTFF, WEBM, MATROSKA], source: new BlobSource(recording) })
    try {
      const mp4 = recording.type.startsWith('video/mp4')
      const format = mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat()
      const track = await input.getPrimaryVideoTrack()
      const codec = await track?.getCodec()
      // Only rewrite the container – re-encoding would take long and lose quality.
      if (!track || !codec || !format.getSupportedCodecs().includes(codec)) return recording
      const output = new Output({ format, target: new BufferTarget() })
      const conversion = await Conversion.init({ input, output, tracks: 'primary', audio: { discard: true } })
      if (!conversion.isValid) return recording
      await conversion.execute()
      const buffer = output.target.buffer
      return buffer ? new Blob([buffer], { type: mp4 ? 'video/mp4' : 'video/webm' }) : recording
    } finally {
      input.dispose()
    }
  } catch (error) {
    console.warn('Could not make the recording seekable, keeping it as recorded', error)
    return recording
  }
}

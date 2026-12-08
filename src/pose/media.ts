// The parts of mediabunny for reading videos. Imported statically here (and this module lazily
// elsewhere), so the bundler can leave out the rest of the library.
export { BlobSource, CanvasSink, Input, MATROSKA, MP4, QTFF, WEBM } from 'mediabunny'

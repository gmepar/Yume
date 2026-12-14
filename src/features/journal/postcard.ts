import { PixelRatio, Platform, type ViewInstance } from 'react-native';

type Size = { width: number; height: number };

// Check the PNG signature and IHDR dimensions before handing the file to another app.
export function matchesPostcard(header: Uint8Array, { width, height }: Size) {
  if (header.length < 24 || width <= 0 || height <= width) return false;
  const bytes = new DataView(header.buffer, header.byteOffset, header.byteLength);
  if (bytes.getUint32(0) !== 0x89504e47 || bytes.getUint32(4) !== 0x0d0a1a0a || bytes.getUint32(12) !== 0x49484452) return false;
  const pixels = bytes.getUint32(16);
  return pixels > 0 && Math.abs(bytes.getUint32(20) - pixels * height / width) <= 4;
}

export async function sharePostcard(view: ViewInstance, size: Size) {
  if (size.width <= 0 || size.height <= size.width) return false;
  const { fileSystem } = require('../nativeFileSystem') as typeof import('../nativeFileSystem');
  const { sharing, capture } = require('./nativeSharing') as typeof import('./nativeSharing');
  if (!fileSystem || !capture || !sharing || !await sharing.isAvailableAsync()) return false;
  const { File, FileMode } = fileSystem;
  const { captureRef, releaseCapture } = capture;
  // The Android module takes pixels. iOS renders points at the device's scale.
  const width = Platform.OS === 'ios' ? 1080 / PixelRatio.get() : 1080;
  const uri = await captureRef(view, {
    result: 'tmpfile', format: 'png', width, height: Math.round(width * size.height / size.width),
  });
  try {
    const file = new File(uri).open(FileMode.ReadOnly);
    try {
      if (!matchesPostcard(await file.readBytes(24), size)) return false;
    } finally {
      file.close();
    }
    await sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your dream postcard' });
    return true;
  } finally {
    // Android can resolve the chooser before the receiving app finishes reading.
    setTimeout(() => {
      try { releaseCapture(uri); } catch { /* Cache may already be cleared. */ }
    }, 300_000);
  }
}

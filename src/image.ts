import { fittedSize } from "./calc";

export async function compressImage(
  file: Blob,
  maxEdge = 1280,
  quality = 0.7,
): Promise<{ blob: Blob; width: number; height: number }> {
  const source = await loadSource(file);
  try {
    const measured = sourceSize(source);
    if (measured.width < 2 || measured.height < 2) throw new Error("image");
    const size = fittedSize(measured.width, measured.height, maxEdge);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.drawImage(source, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => (result ? resolve(result) : reject(new Error("encode"))), "image/jpeg", quality);
    });
    return { blob, width: size.width, height: size.height };
  } finally {
    if (source instanceof ImageBitmap) source.close();
  }
}

function sourceSize(source: ImageBitmap | HTMLImageElement): { width: number; height: number } {
  if (source instanceof ImageBitmap) return { width: source.width, height: source.height };
  return { width: source.naturalWidth || source.width, height: source.naturalHeight || source.height };
}

async function loadSource(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.decoding = "async";
      const loaded = new Promise<HTMLImageElement>((resolve, reject) => {
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("image"));
      });
      image.src = url;
      return await loaded;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

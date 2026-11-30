/**
 * Compresses an uploaded image file in-browser via Canvas so it fits safely
 * beneath Firestore's blueprint character limits while preserving sharp detail.
 */
export async function compressImageToDataUrl(
  file: File,
  maxCharLength = 340000,
  maxDimension = 920
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }

    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.8;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > maxCharLength && quality > 0.32) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > maxCharLength) {
      const reducedCanvas = document.createElement('canvas');
      reducedCanvas.width = Math.round(width * 0.72);
      reducedCanvas.height = Math.round(height * 0.72);
      const rCtx = reducedCanvas.getContext('2d');
      if (rCtx) {
        rCtx.drawImage(canvas, 0, 0, reducedCanvas.width, reducedCanvas.height);
        dataUrl = reducedCanvas.toDataURL('image/jpeg', 0.65);
      }
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

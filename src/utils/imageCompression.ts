export interface CompressionResult {
  originalSize: number;
  compressedSize: number;
  reductionPercent: number;
  blob: Blob;
}

export async function compressImage(file: File, maxSize = 800, quality = 0.75): Promise<CompressionResult> {
  const originalSize = file.size;

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error("Falha na compressão"));
          resolve({
            originalSize,
            compressedSize: blob.size,
            reductionPercent: Math.round((1 - blob.size / originalSize) * 100),
            blob,
          });
        },
        "image/jpeg",
        quality,
      );
    };
    img.onerror = () => reject(new Error("Falha ao carregar imagem"));
    img.src = url;
  });
}

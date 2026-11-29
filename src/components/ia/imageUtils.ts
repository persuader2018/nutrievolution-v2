export interface CompressedImagePayload {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

/**
 * Comprime una imagen de archivo mediante HTML5 Canvas para reducir peso antes de enviarla a Gemini.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1024,
  quality = 0.85
): Promise<CompressedImagePayload> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    return drawToCompressedPayload(img, maxDimension, quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Carga una imagen local (ej. /images/dish-salmon-bowl.png) y la convierte a base64 comprimido.
 */
export async function fetchLocalImageAsBase64(
  imagePath: string,
  maxDimension = 1024,
  quality = 0.85
): Promise<CompressedImagePayload> {
  const img = await loadImage(imagePath);
  return drawToCompressedPayload(img, maxDimension, quality);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("No se pudo cargar la imagen seleccionada."));
    img.src = src;
  });
}

function drawToCompressedPayload(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): CompressedImagePayload {
  let width = img.naturalWidth || img.width || 800;
  let height = img.naturalHeight || img.height || 600;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Tu navegador no permite procesar imágenes con Canvas.");
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const mimeType = "image/jpeg";
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const commaIdx = dataUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  return { dataUrl, base64, mimeType };
}

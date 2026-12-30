const SIZE = 128;
const MAX_BYTES = 10 * 1024 * 1024;

/** Image file to a small square PNG data URL. Throws an Error with a message for the user. */
export async function readIcon(file) {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.');
  if (file.size > MAX_BYTES) throw new Error('Use an image smaller than 10 MiB.');

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error('That image could not be read.');
    });

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    // Fill the square and crop what sticks out. SVGs without a size report 0.
    const width = image.naturalWidth || SIZE;
    const height = image.naturalHeight || SIZE;
    const scale = SIZE / Math.min(width, height);
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (SIZE - width * scale) / 2, (SIZE - height * scale) / 2, width * scale, height * scale);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

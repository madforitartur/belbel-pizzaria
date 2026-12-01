import { MAX_IMAGE_CHARS } from '../../shared/images';

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const UNREADABLE = 'Não foi possível ler esta imagem. Use uma fotografia JPG, PNG ou WebP.';

/** Recorta ao centro em 4:3 e reduz a fotografia no próprio dispositivo, antes de a enviar. */
export async function prepareImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error(UNREADABLE);
  if (file.size > MAX_FILE_BYTES) throw new Error('A fotografia tem mais de 25 MB. Escolha uma mais pequena.');
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error(UNREADABLE); });
  try {
    const cropWidth = Math.min(photo.width, (photo.height * 4) / 3);
    const cropHeight = (cropWidth * 3) / 4;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error(UNREADABLE);
    for (const target of [960, 800, 640, 480]) {
      canvas.width = Math.max(1, Math.round(Math.min(target, cropWidth)));
      canvas.height = Math.max(1, Math.round((canvas.width * 3) / 4));
      // fundo branco para imagens com transparência
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = 'high';
      context.drawImage(photo, (photo.width - cropWidth) / 2, (photo.height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.7, 0.58]) {
        let result = canvas.toDataURL('image/webp', quality);
        // o Safari não grava WebP: devolve PNG, e nesse caso usa-se JPEG
        if (!result.startsWith('data:image/webp')) result = canvas.toDataURL('image/jpeg', quality);
        if (result.length <= MAX_IMAGE_CHARS) return result;
      }
    }
    throw new Error('Não foi possível reduzir esta fotografia. Experimente outra.');
  } finally {
    photo.close();
  }
}

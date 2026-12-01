import type { Product } from './types.js';

/** Limite de uma fotografia carregada, em caracteres do endereço de dados (o mesmo das regras do Firestore). */
export const MAX_IMAGE_CHARS = 250_000;

export const EXAMPLE_IMAGE_IDS = [
  'margherita', 'fiambre-cogumelos', 'pepperoni', 'atum', 'tropical', 'frango-bacon',
  'pao-alho', 'batatas', 'tosta', 'agua', 'refrigerante', 'mousse',
];

export const exampleImage = (id: string) => `/img/exemplos/${id}.webp`;
export const isExampleImage = (src: string) => src.startsWith('/img/exemplos/');
/** Fotografias carregadas pela pizzaria são guardadas à parte e referidas por "img:identificador". */
export const isUploadedImage = (src: string) => src.startsWith('img:');

/**
 * Imagem a mostrar num produto. Texto vazio significa que a pizzaria a removeu.
 * Enquanto a loja usar dados de exemplo, produtos sem imagem definida mostram a ilustração.
 */
export function imageFor(product: Pick<Product, 'id' | 'image'>, sampleData: boolean): string {
  if (product.image !== undefined) return product.image;
  return sampleData && EXAMPLE_IMAGE_IDS.includes(product.id) ? exampleImage(product.id) : '';
}

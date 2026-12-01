import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_IMAGE_IDS, exampleImage, imageFor } from '../../shared/images';
import { sampleData } from '../../shared/sample';

describe('imagens do menu', () => {
  it('todos os produtos de exemplo têm uma ilustração publicada', () => {
    const { products } = sampleData();
    expect(products.map((p) => p.id).sort()).toEqual([...EXAMPLE_IMAGE_IDS].sort());
    for (const product of products) {
      const file = `public${product.image}`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(80_000);
    }
  });
  it('respeita a fotografia da pizzaria e a remoção', () => {
    expect(imageFor({ id: 'atum', image: 'img:abc' }, true)).toBe('img:abc');
    expect(imageFor({ id: 'atum', image: '' }, true)).toBe('');
    expect(imageFor({ id: 'atum' }, true)).toBe(exampleImage('atum'));
    expect(imageFor({ id: 'atum' }, false)).toBe('');
    expect(imageFor({ id: 'novo' }, true)).toBe('');
  });
});

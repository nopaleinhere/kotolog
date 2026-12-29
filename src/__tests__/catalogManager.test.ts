import { describe, expect, test } from '@rstest/core';

import {
  addMediaType,
  addRefoldCategory,
  createDefaultMediaTypes,
  createDefaultRefoldCategories,
  deleteMediaType,
  deleteRefoldCategory,
  filterCatalogItems,
  moveCatalogItemDown,
  moveCatalogItemUp,
  resolveCategoryMeta,
  resolveMediaMeta,
  toggleCatalogStar,
  updateMediaType,
  updateRefoldCategory,
} from '../features/catalogs/logic/catalogManager';

describe('Catalog Manager service (KTL-026)', () => {
  test('seeds default Refold categories (with colors) and media types', () => {
    const cats = createDefaultRefoldCategories();
    const media = createDefaultMediaTypes();
    expect(cats.length).toBe(9);
    expect(cats[0].color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(cats[0].description.length).toBeGreaterThan(5);
    expect(media.length).toBe(15);
    expect(media[0].description.length).toBeGreaterThan(5);
  });

  test('supports add, update, star, move up, and filter on Refold categories', () => {
    let cats = createDefaultRefoldCategories();
    cats = addRefoldCategory(cats, {
      title: 'Pitch Accent',
      description: 'Latihan intonasi dan nada kata bahasa Jepang.',
      color: '#F472B6',
      status: 'active',
    });
    expect(cats.length).toBe(10);
    const added = cats[9];
    expect(added.title).toBe('Pitch Accent');
    expect(added.color).toBe('#F472B6');

    cats = updateRefoldCategory(cats, added.id, { status: 'maintenance' });
    expect(filterCatalogItems(cats, 'maintenance', '').map((c) => c.id)).toEqual([added.id]);

    cats = toggleCatalogStar(cats, added.id);
    expect(filterCatalogItems(cats, 'starred', '').map((c) => c.id)).toEqual([added.id]);

    cats = moveCatalogItemUp(cats, added.id);
    expect(cats[8].id).toBe(added.id);

    cats = moveCatalogItemDown(cats, added.id);
    expect(cats[9].id).toBe(added.id);

    const search = filterCatalogItems(cats, 'all', 'intonasi');
    expect(search.some((c) => c.id === added.id)).toBe(true);

    const deleted = deleteRefoldCategory(cats, added.id);
    expect(deleted.ok).toBe(true);
    expect(deleted.items.length).toBe(9);
  });

  test('blocks deleting the last active category or media type', () => {
    const oneCat = createDefaultRefoldCategories().slice(0, 1);
    const resCat = deleteRefoldCategory(oneCat, oneCat[0].id);
    expect(resCat.ok).toBe(false);
    expect(resCat.error).toContain('Minimal harus ada 1');

    const oneMedia = createDefaultMediaTypes().slice(0, 1);
    const resMedia = deleteMediaType(oneMedia, oneMedia[0].id);
    expect(resMedia.ok).toBe(false);
    expect(resMedia.error).toContain('Minimal harus ada 1');
  });

  test('supports add/update/delete on media types and resolves custom metadata', () => {
    let media = createDefaultMediaTypes();
    media = addMediaType(media, {
      title: 'Web Novel',
      description: 'Cerita bersambung online berbahasa target.',
      status: 'active',
    });
    const added = media[media.length - 1];
    media = updateMediaType(media, added.id, { title: 'Web Novel JP' });

    const resolved = resolveMediaMeta(added.id, media);
    expect(resolved.label).toBe('Web Novel JP');
    expect(resolved.description).toContain('online');

    const cats = addRefoldCategory(createDefaultRefoldCategories(), {
      title: 'Speed Reading',
      description: 'Membaca cepat untuk stamina.',
      color: '#10B981',
      status: 'active',
    });
    const customCat = cats[cats.length - 1];
    expect(resolveCategoryMeta(customCat.id, cats).color).toBe('#10B981');
    expect(resolveCategoryMeta('unknown_legacy_id', cats).label).toBe('unknown_legacy_id');

    const del = deleteMediaType(media, added.id);
    expect(del.ok).toBe(true);
  });
});

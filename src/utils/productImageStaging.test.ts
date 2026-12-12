import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendStagedProductImages,
  mergeUploadedImagesPreservingExisting,
  removeStagedProductImage,
} from './productImageStaging.ts';

test('appends multi-album selections without replacing earlier staged previews', () => {
  const batch1 = [
    { id: 'img-1', previewUrl: 'blob:1', name: 'camera-1.jpg' },
    { id: 'img-2', previewUrl: 'blob:2', name: 'camera-2.jpg' },
  ];
  const batch2 = [
    { id: 'img-3', previewUrl: 'blob:3', name: 'downloads-1.png' },
    { id: 'img-2', previewUrl: 'blob:2', name: 'duplicate-ignored.jpg' },
  ];

  const combined = appendStagedProductImages(batch1, batch2);
  assert.equal(combined.length, 3);
  assert.deepEqual(
    combined.map((i) => i.id),
    ['img-1', 'img-2', 'img-3']
  );
});

test('removes individual staged image from preview list before uploading', () => {
  const staged = [
    { id: 's-1', previewUrl: 'blob:1', name: 'a.jpg' },
    { id: 's-2', previewUrl: 'blob:2', name: 'b.jpg' },
    { id: 's-3', previewUrl: 'blob:3', name: 'c.jpg' },
  ];

  const afterRemove = removeStagedProductImage(staged, 's-2');
  assert.equal(afterRemove.length, 2);
  assert.deepEqual(
    afterRemove.map((i) => i.id),
    ['s-1', 's-3']
  );
});

test('preserves all previously saved product images when merging newly uploaded storage URLs', () => {
  const existing = [
    'https://firebasestorage.googleapis.com/v0/b/proj/o/old-1.webp',
    'https://firebasestorage.googleapis.com/v0/b/proj/o/old-2.webp',
  ];
  const newlyUploaded = [
    'https://firebasestorage.googleapis.com/v0/b/proj/o/new-3.webp',
    'https://firebasestorage.googleapis.com/v0/b/proj/o/new-4.webp',
  ];

  const merged = mergeUploadedImagesPreservingExisting(existing, newlyUploaded);
  assert.deepEqual(merged, [...existing, ...newlyUploaded]);
  assert.equal(merged[0], existing[0]);
});

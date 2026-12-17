import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOptimizedFilename,
  calculateSavings,
  calculateTargetDimensions,
  deduplicateFilenames,
  evaluateSizeTarget,
  formatBytes,
  isAnimatedGifBytes,
  validateImageFile,
} from './imageMath';

test('calculateTargetDimensions preserves aspect ratio and downscales larger images', () => {
  const hero = calculateTargetDimensions(3840, 2160, 'hero', 1000);
  assert.equal(hero.width, 1920);
  assert.equal(hero.height, 1080);
  assert.equal(hero.wasResized, true);
  assert.equal(hero.upscalePrevented, false);

  const card = calculateTargetDimensions(2400, 1600, 'card', 1000);
  assert.equal(card.width, 600);
  assert.equal(card.height, 400);
  assert.equal(card.wasResized, true);

  const custom = calculateTargetDimensions(1500, 3000, 'custom', 750);
  assert.equal(custom.width, 750);
  assert.equal(custom.height, 1500);
  assert.equal(custom.wasResized, true);
});

test('calculateTargetDimensions never upscales images smaller than preset max width', () => {
  const smallForHero = calculateTargetDimensions(800, 600, 'hero', 1000);
  assert.equal(smallForHero.width, 800);
  assert.equal(smallForHero.height, 600);
  assert.equal(smallForHero.wasResized, false);
  assert.equal(smallForHero.upscalePrevented, true);

  const exactMatch = calculateTargetDimensions(1200, 900, 'content', 1000);
  assert.equal(exactMatch.width, 1200);
  assert.equal(exactMatch.height, 900);
  assert.equal(exactMatch.wasResized, false);
  assert.equal(exactMatch.upscalePrevented, false);

  const original = calculateTargetDimensions(4000, 2000, 'original', 500);
  assert.equal(original.width, 4000);
  assert.equal(original.height, 2000);
  assert.equal(original.wasResized, false);
});

test('formatBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1 KB');
  assert.equal(formatBytes(118 * 1024), '118 KB');
  assert.equal(formatBytes(2.4 * 1024 * 1024), '2.4 MB');
});

test('calculateSavings reports accurate reduction and size increases', () => {
  const saved = calculateSavings(2_400_000, 118_000);
  assert.equal(saved.isSmaller, true);
  assert.equal(saved.label, '95% smaller');

  const larger = calculateSavings(100_000, 125_000);
  assert.equal(larger.isSmaller, false);
  assert.equal(larger.label, '+25% larger');

  const same = calculateSavings(50_000, 50_000);
  assert.equal(same.label, 'Same size');
});

test('evaluateSizeTarget uses 150 KB for content/card/original and 300 KB for hero', () => {
  const contentPass = evaluateSizeTarget(149 * 1024, 'content');
  assert.equal(contentPass.status, 'pass');
  assert.equal(contentPass.targetLabel, '150 KB');

  const contentWarn = evaluateSizeTarget(151 * 1024, 'content');
  assert.equal(contentWarn.status, 'warn');

  const heroPass = evaluateSizeTarget(280 * 1024, 'hero');
  assert.equal(heroPass.status, 'pass');
  assert.equal(heroPass.targetLabel, '300 KB');

  const heroWarn = evaluateSizeTarget(310 * 1024, 'hero');
  assert.equal(heroWarn.status, 'warn');
});

test('buildOptimizedFilename appends clean -optimized suffix and deduplicates batch names', () => {
  assert.equal(buildOptimizedFilename('hero photo.JPG', 'webp'), 'hero-photo-optimized.webp');
  assert.equal(buildOptimizedFilename('product.v2.png', 'jpeg'), 'product.v2-optimized.jpg');
  assert.equal(buildOptimizedFilename('banner-optimized.webp', 'avif'), 'banner-optimized.avif');

  const unique = deduplicateFilenames([
    'photo-optimized.webp',
    'photo-optimized.webp',
    'photo-optimized.webp',
  ]);
  assert.deepEqual(unique, [
    'photo-optimized.webp',
    'photo-optimized-2.webp',
    'photo-optimized-3.webp',
  ]);
});

test('validateImageFile accepts JPG, PNG, WebP, GIF and rejects unsupported files', () => {
  assert.equal(validateImageFile('shot.jpg', 'image/jpeg').valid, true);
  assert.equal(validateImageFile('logo.png', 'image/png').valid, true);
  assert.equal(validateImageFile('hero.webp', 'image/webp').valid, true);
  assert.equal(validateImageFile('anim.gif', 'image/gif').valid, true);
  assert.equal(validateImageFile('vector.svg', 'image/svg+xml').valid, false);
  assert.equal(validateImageFile('notes.txt', 'text/plain').valid, false);
});

test('isAnimatedGifBytes distinguishes single-frame and multi-frame GIF buffers', () => {
  // Minimal 1-frame GIF89a
  const singleFrame = new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, // GIF89a
    0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, // 1x1, no GCT
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, // Image Descriptor 1
    0x02, 0x02, 0x4c, 0x01, 0x00, // LZW min + 1 subblock + terminator
    0x3b, // Trailer
  ]);
  assert.equal(isAnimatedGifBytes(singleFrame), false);

  // Minimal 2-frame animated GIF89a
  const twoFrame = new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, // GIF89a
    0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, // 1x1, no GCT
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, // Frame 1
    0x02, 0x02, 0x4c, 0x01, 0x00,
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, // Frame 2
    0x02, 0x02, 0x4c, 0x01, 0x00,
    0x3b, // Trailer
  ]);
  assert.equal(isAnimatedGifBytes(twoFrame), true);
});

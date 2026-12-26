import type { IStyle, ITile } from '../Mist';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { inflateSync } from 'node:zlib';
import { Drawing } from '../Drawing';
import { Eraser } from '../Eraser';
import { coordinate, explored, keyAt, WORLD } from '../Fog';
import { fogAlpha, prepareTile, touchesTile } from '../Mist';

const { renderTile }: { renderTile(tile: ITile): ArrayBuffer } = createRequire(import.meta.url)('../../../../../../build/mist.node');

function render(blocks: Map<number, Uint8Array>, x: number, y: number, z: number,
  dx: number, dy: number, style: IStyle): ArrayBuffer {
  return renderTile(prepareTile(blocks, x, y, z, dx, dy, style));
}

function pixelAt(tile: ArrayBuffer, x: number, y: number) {
  let size = 0;
  let palette = new Uint8Array();
  let colors = new Uint8Array();
  const view = new DataView(tile);
  for (let offset = 8; offset < tile.byteLength;) {
    const length = view.getUint32(offset);
    const name = String.fromCharCode(...new Uint8Array(tile, offset + 4, 4));
    const bytes = new Uint8Array(tile, offset + 8, length);
    if (name === 'IHDR') size = view.getUint32(offset + 8);
    if (name === 'tRNS') palette = bytes;
    if (name === 'PLTE') colors = bytes;
    if (name === 'IDAT') {
      // Arguments are in logical map pixels regardless of the tile's pixel density.
      const px = Math.floor(x * size / 256);
      const py = Math.floor(y * size / 256);
      const index = inflateSync(bytes)[py * (size + 1) + px + 1];
      return { r: colors[index * 3], g: colors[index * 3 + 1], b: colors[index * 3 + 2], a: palette[index] };
    }
    offset += length + 12;
  }
  throw new Error('No PNG bitmap');
}

function alphaAt(tile: ArrayBuffer, x: number, y: number): number {
  return pixelAt(tile, x, y).a;
}

test('all five transparency steps lighten both blank and explored tiles without fading the gold recording highlight', () => {
  const bits = new Uint8Array(512);
  bits[0] = 0x80;
  const blocks = new Map([[keyAt(WORLD / 2, WORLD / 2), bits]]);
  for (const heavy of [false, true]) {
    const style = { white: false, heavy, width: 1 };
    let previous = 256;
    let highlight;
    for (let i = 0; i <= 4; i++) {
      const opacity = fogAlpha(heavy, i);
      const tile = prepareTile(blocks, 65536, 65536, 17, 0, 0, style, opacity);
      const image = renderTile({ ...tile, recentOrigins: tile.origins, recentPixels: tile.pixels });
      const blank = renderTile(prepareTile(new Map(), 65536, 65536, 17, 0, 0, style, opacity));
      const fog = alphaAt(image, 200, 200);
      assert.ok(fog > 0 && fog < previous);
      assert.equal(fog, alphaAt(blank, 0, 0));
      const gold = pixelAt(image, 0, 0);
      assert.ok(gold.a > 0 && gold.r > gold.g && gold.g > gold.b);
      if (highlight) assert.deepEqual(gold, highlight);
      highlight = gold;
      previous = fog;
    }
  }
});

test('snapshot additions are distinct from live gold, removals stay visible through the pattern and filters leave common cells untouched', () => {
  const key = keyAt(WORLD / 2, WORLD / 2);
  function tile(flags: number) {
    const bits = new Uint8Array(512);
    bits[0] = flags;
    return prepareTile(new Map([[key, bits]]), 65536, 65536, 17, 0, 0, { white: false, heavy: false, width: 1 });
  }
  const union = tile(0xf0);
  const plus = tile(0x40);
  const minus = tile(0x30);
  const highlight = { ...union, recentOrigins: plus.origins, recentPixels: plus.pixels };
  const history = { ...highlight, comparing: true, lostOrigins: minus.origins, lostPixels: minus.pixels };
  const image = renderTile(history);
  const gold = pixelAt(renderTile(highlight), 8, 0);
  const gained = pixelAt(image, 8, 0);
  const lost = pixelAt(image, 16, 0);
  const dash = pixelAt(image, 27, 0);
  assert.ok(gold.r > gold.g && gold.g > gold.b);
  assert.ok(gained.g > gained.r && gained.b > gained.r && gained.a > 0);
  assert.ok(lost.r > lost.g && lost.r > lost.b && lost.a > 0);
  assert.ok(dash.a > 0 && dash.a < lost.a);
  const shared = pixelAt(image, 0, 0);
  assert.ok(alphaAt(renderTile(union), 0, 0) < shared.a && shared.a < dash.a);
  assert.deepEqual(pixelAt(renderTile({ ...highlight, comparing: true }), 16, 0), shared);
  assert.deepEqual(pixelAt(renderTile({ ...union, comparing: true, lostOrigins: minus.origins, lostPixels: minus.pixels }), 8, 0), shared);
  assert.throws(() => renderTile({ ...history, lostPixels: new Uint8Array() }), /Invalid loss/);
});

test('revealed cells cross adjacent tile edges and date line without opening unrelated areas', () => {
  const bits = new Uint8Array(512);
  bits[0] = 128;
  const y = WORLD / 2;
  const blocks = new Map([[keyAt(0, y), bits]]);
  const style = { white: false, heavy: false, width: 1 };
  const east = render(blocks, 0, 8192, 14, 0, 0, style);
  const west = render(blocks, 16383, 8192, 14, 0, 0, style);
  assert.equal(alphaAt(east, 0, 0), 0);
  assert.equal(alphaAt(west, 255.99, 0), 0);
  assert.ok(alphaAt(east, 50, 50) > 0);
});

test('display width and coordinate correction change only the rendered mask', () => {
  const bits = new Uint8Array(512);
  bits[0] = 128;
  const blocks = new Map([[keyAt(WORLD / 2, WORLD / 2), bits]]);
  const before = explored(blocks);
  const narrow = render(blocks, 8192, 8192, 14, 12, 6, { white: false, heavy: false, width: 0 });
  const wide = render(blocks, 8192, 8192, 14, 12, 6, { white: false, heavy: false, width: 2 });
  assert.ok(alphaAt(narrow, 12, 6) < alphaAt(narrow, 0, 0));
  assert.ok(alphaAt(wide, 0, 0) > 0);
  assert.ok(alphaAt(narrow, 13, 6) > alphaAt(wide, 13, 6));
  assert.equal(explored(blocks), before);
});

test('an overview refresh picks up newly committed blocks and both sides of a region boundary', () => {
  const blocks = new Map<number, Uint8Array>();
  const style = { white: false, heavy: false, width: 1 };
  const before = render(blocks, 256, 256, 9, 0, 0, style);
  const bits = new Uint8Array(512);
  bits[0] = 128;
  blocks.set(keyAt(WORLD / 2, WORLD / 2), bits);
  const after = render(blocks, 256, 256, 9, 0, 0, style);
  assert.ok(alphaAt(after, 0, 0) < alphaAt(before, 0, 0));
  assert.ok(alphaAt(render(blocks, 255, 256, 9, 0, 0, style), 255.99, 0) < alphaAt(before, 0, 0));
});

test('moving a dense city tile to a worker preserves the archive and separates parallel streets', () => {
  const block = new Uint8Array(512);
  for (let i = 0; i < 64; i++) block[i * 8] = 0x82;
  const blocks = new Map([[keyAt(WORLD / 2, WORLD / 2), block]]);
  const style = { white: false, heavy: false, width: 1 };
  const tile = prepareTile(blocks, 4096, 4096, 13, 0, 0, style);
  const worker = structuredClone(tile, { transfer: [tile.pixels.buffer, tile.origins.buffer] });
  const image = renderTile(worker);
  assert.ok(alphaAt(image, 0, 8) < alphaAt(image, 1, 8));
  assert.ok(alphaAt(image, 2.5, 8) < alphaAt(image, 1, 8));
  assert.ok(explored(blocks) > 0);
});

test('a diagonal continues across adjacent blocks at street level without filling a skipped cell', () => {
  const west = new Uint8Array(512);
  const east = new Uint8Array(512);
  west[7] = 1;
  east[8] = 128;
  east[24] = 128;
  const center = WORLD / 2;
  const blocks = new Map([[keyAt(center - 1, center), west], [keyAt(center, center), east]]);
  const style = { white: false, heavy: false, width: 0 };
  const tile = render(blocks, 65536, 65536, 17, 2, 1, style);
  assert.equal(alphaAt(tile, 12, 12), 0);
  assert.ok(alphaAt(tile, 16, 24) > 0);
});

test('fog opacity is constant at every zoom, including the dense-to-detail transition', () => {
  for (const heavy of [true, false]) {
    for (const white of [true, false]) {
      const style = { white, heavy, width: 1 };
      const bits = new Uint8Array(512);
      bits[0] = 128;
      const center = WORLD / 2;
      const blocks = new Map([[keyAt(center, center), bits]]);
      const expected = alphaAt(render(new Map(), 0, 0, 3, 0, 0, style), 128, 128);
      assert.ok(expected > 0 && expected < 255);
      for (let z = 0; z <= 19; z++) {
        const index = Math.floor(2 ** (z - 1));
        const image = render(blocks, index, index, z, 0, 0, style);
        assert.equal(alphaAt(image, 200, 200), expected);
        if (z >= 14) assert.equal(alphaAt(image, 0, 0), 0);
      }
    }
  }
});

test('a new fix invalidates neighbouring tiles within the stroke radius, including across the date line', () => {
  const tile = prepareTile(new Map(), 16383, 8192, 14, -2, 3, { white: true, heavy: true, width: 2 });
  const y = WORLD / 2;
  assert.ok(touchesTile(tile, 0, y));
  assert.ok(touchesTile(tile, WORLD - 256, y - 64));
  assert.ok(!touchesTile(tile, 64, y));
  assert.ok(!touchesTile(tile, WORLD - 128, y + 256));
});

test('the native renderer rejects mismatched buffers before reading pixels', () => {
  const tile = prepareTile(new Map(), 0, 0, 12, 0, 0, { white: false, heavy: false, width: 1 });
  tile.origins = new Int32Array([0, 0]);
  assert.throws(() => renderTile(tile), /Incomplete tile/);
  tile.pixels = new Uint8Array(513).subarray(1);
  assert.throws(() => renderTile(tile), /Invalid tile buffers/);
});

test('a single erased cell stays fogged between explored neighbours even with wide strokes', () => {
  const center = WORLD / 2;
  const source = new Map([[keyAt(center, center), new Uint8Array(512).fill(255)]]);
  const edit = new Eraser(source, 1);
  edit.eraseCell({ x: center + 4, y: center + 4 });
  for (const width of [0, 1, 2]) {
    const style = { white: false, heavy: false, width };
    const tile = render(edit.blocks, 262144, 262144, 19, 0, 0, style);
    const fog = render(new Map(), 262144, 262144, 19, 0, 0, style);
    assert.equal(alphaAt(tile, 128, 128), alphaAt(fog, 128, 128));
    assert.equal(alphaAt(tile, 96, 128), 0);
    assert.equal(alphaAt(tile, 160, 128), 0);
  }
});

test('a new drawing after undo updates the overview even if the preview has the same block count', () => {
  const draft = new Drawing(new Map(), 0);
  const style = { white: false, heavy: false, width: 1 };
  const y = WORLD / 2;
  draft.vertex(coordinate(y, y));
  const before = render(draft.blocks, 257, 256, 9, 0, 0, style);
  draft.undo();
  draft.vertex(coordinate(y + 8192, y));
  const after = render(draft.blocks, 257, 256, 9, 0, 0, style);
  assert.ok(alphaAt(after, 0, 0) < alphaAt(before, 0, 0));
});

test('session tint affects only newly explored cells, leaving older streets and fog gaps intact', () => {
  const key = keyAt(WORLD / 2, WORLD / 2);
  const map = (byte: number) => {
    const block = new Uint8Array(512);
    block[0] = byte;
    return new Map([[key, block]]);
  };
  for (const white of [true, false]) {
    const style = { white, heavy: true, width: 2 };
    const input = prepareTile(map(0xd0), 65536, 65536, 17, 0, 0, style);
    const recent = prepareTile(map(0x40), 65536, 65536, 17, 0, 0, style);
    const original = renderTile(input);
    const highlighted = renderTile({ ...input, recentOrigins: recent.origins, recentPixels: recent.pixels });
    assert.equal(alphaAt(original, 8, 0), 0);
    assert.ok(alphaAt(highlighted, 8, 0) > 0 && alphaAt(highlighted, 8, 0) < alphaAt(original, 16, 0));
    for (const x of [0, 16, 24, 96]) assert.equal(alphaAt(highlighted, x, 0), alphaAt(original, x, 0));
    assert.throws(() => renderTile({ ...input, recentOrigins: recent.origins }), /highlight buffers/);
  }
});

test('a distant single-cell clearing still has a tint when every pixel is partially fogged', () => {
  const bits = new Uint8Array(512);
  bits[0] = 128;
  const blocks = new Map([[keyAt(WORLD / 2, WORLD / 2), bits]]);
  const input = prepareTile(blocks, 4096, 4096, 13, 0, 0, { white: false, heavy: false, width: 0 });
  const plain = renderTile(input);
  const highlighted = renderTile({ ...input, recentOrigins: input.origins, recentPixels: input.pixels });
  assert.ok(alphaAt(plain, 0, 0) > 0);
  assert.ok(alphaAt(highlighted, 0, 0) > alphaAt(plain, 0, 0));
  assert.equal(alphaAt(highlighted, 1, 0), alphaAt(plain, 1, 0));
});

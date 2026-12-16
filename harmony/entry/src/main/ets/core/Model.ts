import type { IFogTile } from './Archive'
import hashing from 'js-md5'
const ID_MASK = 'olhwjsktri'
const CHECK_MASK = 'eizxdwknmo'

const BLOCK_COLUMNS = 128
const BLOCK_COUNT = BLOCK_COLUMNS * BLOCK_COLUMNS
const HEADER_BYTES = BLOCK_COUNT * 2
const BITMAP_BYTES = 512
const MAP_WIDTH = 512

// FWSS stores a pyramid of progressively reduced bitmaps plus a per-tile score index.

export class TileCoordinate {
  readonly x: number
  readonly y: number
  readonly z: number

  constructor(x: number, y: number, z: number) {
    this.x = x
    this.y = y
    this.z = z
  }

  parent(): TileCoordinate {
    return new TileCoordinate(this.x >> 1, this.y >> 1, this.z - 1)
  }

  key(): string {
    return `${this.x},${this.y},${this.z}`
  }
}

export interface IModelTile {
  coordinate: TileCoordinate
  blocks: Map<number, Uint8Array>
}

// Fold each pair of adjacent pixels into one bit when building overview layers.
const FOLD = new Uint8Array(256)
const COUNT = new Uint8Array(256)
for (let value = 1; value < 256; value++) {
  FOLD[value] = (FOLD[value >> 2] << 1) | ((value & 3) ? 1 : 0)
  COUNT[value] = COUNT[value >> 1] + (value & 1)
}

function popcount(bitmap: Uint8Array): number {
  let count = 0
  for (let i = 0; i < bitmap.length; i++) count += COUNT[bitmap[i]]
  return count
}

export function tileName(id: number): string {
  return encodeModelFilename(new TileCoordinate(id % MAP_WIDTH, Math.floor(id / MAP_WIDTH), 9), '*')
}

export function tileId(name: string): number {
  const digits = name.slice(4, -2).split('').map((char) => ID_MASK.indexOf(char))
  const id = Number(digits.join(''))
  if (digits.includes(-1) || !Number.isInteger(id) || id < 0 || id >= 512 * 512 || tileName(id) !== name) {
    throw new Error('存档瓦片文件名无效')
  }
  return id
}

export function encodeVrssTile(tile: IFogTile, original?: Uint8Array): Uint8Array {
  const header = original ? new DataView(original.buffer, original.byteOffset, HEADER_BYTES) : undefined
  return encodeHeaderBlocks(tile.blocks, 515, (target, offset, bitmap, index) => {
    target.set(bitmap, offset)
    const row = header?.getUint16(index * 2, true)
    if (row && original) {
      const tail = HEADER_BYTES + (row - 1) * 515 + BITMAP_BYTES
      target.set(original.subarray(tail, tail + 3), offset + BITMAP_BYTES)
    }
  })
}

export function encodeBitmapModel(tile: IModelTile): Uint8Array {
  return encodeHeaderBlocks(tile.blocks, 515, (target, offset, bitmap) => {
    const score = popcount(bitmap) * 2 + 1
    target.set(bitmap, offset)
    target.set([0, score >> 8, score & 255], offset + 512)
  })
}

export function modelTileFromFogTile(tile: IFogTile): IModelTile {
  return {
    coordinate: new TileCoordinate(tile.x, tile.y, 9),
    blocks: tile.blocks,
  }
}

export function mergeChild(parent: IModelTile, child: IModelTile) {
  const quadrantX = child.coordinate.x & 1
  const quadrantY = child.coordinate.y & 1
  for (const [childIndex, childBitmap] of child.blocks) {
    const childBlockX = childIndex % BLOCK_COLUMNS
    const childBlockY = Math.floor(childIndex / BLOCK_COLUMNS)
    const parentBlockX = quadrantX * 64 + Math.floor(childBlockX / 2)
    const parentBlockY = quadrantY * 64 + Math.floor(childBlockY / 2)
    const parentIndex = parentBlockY * BLOCK_COLUMNS + parentBlockX
    let parentBitmap = parent.blocks.get(parentIndex)
    if (!parentBitmap) {
      parentBitmap = new Uint8Array(BITMAP_BYTES)
      parent.blocks.set(parentIndex, parentBitmap)
    }
    const localOffsetX = (childBlockX & 1) * 32
    const localOffsetY = (childBlockY & 1) * 32
    let dest = localOffsetY * 8 + (localOffsetX >> 3)
    for (let row = 0; row < 512; row += 16) {
      for (let i = 0; i < 8; i += 2) {
        const offset = row + i
        const high = childBitmap[offset] | childBitmap[offset + 8]
        const low = childBitmap[offset + 1] | childBitmap[offset + 9]
        parentBitmap[dest + (i >> 1)] = (FOLD[high] << 4) | FOLD[low]
      }
      dest += 8
    }
  }
}

export function encodeModelFilename(coordinate: TileCoordinate, type: '*' | '#' | '~'): string {
  const zoomSize = coordinate.z < 0 ? 1 : 2 ** coordinate.z
  const index = zoomSize * coordinate.y + coordinate.x
  const hashOffset = type === '#' ? 74 : 0
  const check = (index + 9 - coordinate.z + hashOffset) % 100
  const encodedIndex = String(index)
    .split('')
    .map((digit) => ID_MASK[Number(digit)])
    .join('')
  const encodedCheck = String(check)
    .padStart(2, '0')
    .split('')
    .map((digit) => CHECK_MASK[Number(digit)])
    .join('')
  return `${hashing.md5(String(index + 9 - coordinate.z + hashOffset)).slice(0, 4)}${encodedIndex}${encodedCheck}`
}

function encodeHeaderBlocks(
  blocks: Map<number, Uint8Array>,
  bytesPerBlock: number,
  write: (target: Uint8Array, offset: number, bitmap: Uint8Array, index: number) => void,
) {
  const sorted = [...blocks].sort(([a], [b]) => a - b)
  const raw = new Uint8Array(HEADER_BYTES + sorted.length * bytesPerBlock)
  const view = new DataView(raw.buffer)
  sorted.forEach(([index, bitmap], position) => {
    view.setUint16(index * 2, position + 1, true)
    write(raw, HEADER_BYTES + position * bytesPerBlock, bitmap, index)
  })
  return raw
}

export function encodeHashModel(tile: IModelTile): Uint8Array {
  return encodeHeaderBlocks(tile.blocks, 3, (target, offset, bitmap) => {
    const count = popcount(bitmap)
    target.set([35, 192 + (count >> 8), count & 255], offset)
  })
}

export function encodeLayerModel(tile: IModelTile): Uint8Array {
  return encodeHeaderBlocks(tile.blocks, BITMAP_BYTES, (target, offset, bitmap) =>
    target.set(bitmap, offset),
  )
}

export function encodeAreaMetadata(area: number): Uint8Array {
  const raw = new Uint8Array(4012)
  const view = new DataView(raw.buffer)
  let encoded = BigInt(Math.floor(area * 10_000))
  let shifts = 0
  while (encoded < 1n << 44n && shifts < 44) {
    encoded <<= 1n
    shifts++
  }
  view.setUint8(0, 2)
  view.setBigUint64(5, encoded, true)
  view.setUint16(10, view.getUint16(10, true) + 17_056 - (shifts << 4), true)
  return raw
}

export function encodePresenceMetadata(tiles: IFogTile[]): Uint8Array {
  const mask = new Uint8Array((MAP_WIDTH * MAP_WIDTH) / 8)
  for (const tile of tiles) mask[tile.id >> 3] |= 1 << (tile.x % 8)
  return mask
}

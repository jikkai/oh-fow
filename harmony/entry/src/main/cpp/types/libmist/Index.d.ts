interface IMaskTile {
  left: number;
  top: number;
  zoom: number;
  radius: number;
  white: boolean;
  heavy: boolean;
  origins: Int32Array;
  pixels: Uint8Array;
  recentOrigins: Int32Array;
  recentPixels: Uint8Array;
  comparing: boolean;
  lostOrigins: Int32Array;
  lostPixels: Uint8Array;
}

export function renderTile(tile: IMaskTile): ArrayBuffer;

interface ISnapshotChanges {
  changed: ArrayBuffer;
  missing: ArrayBuffer;
  added: number;
  removed: number;
}

export function compareTiles(local: ArrayBuffer, ids: Uint32Array, tiles: Uint8Array[]): ISnapshotChanges;

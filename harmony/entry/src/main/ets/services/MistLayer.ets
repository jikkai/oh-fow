import type { common } from '@kit.AbilityKit';
import type { ICell } from '../core/Fog';
import type { IStyle, ITile, ITileBounds } from '../core/Mist';
import type { IMistTile } from '../core/MistGrid';
import { taskpool, util } from '@kit.ArkTS';
import { map, mapCommon } from '@kit.MapKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { renderTile } from 'libmist.so';
import { origin, project } from '../core/Fog';
import { prepareTile, touchesTile } from '../core/Mist';
import { mistGrid } from '../core/MistGrid';

@Concurrent
function paintTile(tile: ITile): ArrayBuffer {
  return renderTile(tile);
}

interface ICachedTile {
  bounds: ITileBounds;
  image: string;
}

interface IMountedTile {
  overlay: map.ImageOverlay;
  tile: ICachedTile;
}

const CACHE_LIMIT = 8 * 1024 * 1024;

// TileOverlay can composite two levels while loading, applying translucent fog
// twice. Keep a disjoint grid of geographic images at a single zoom instead.
export class MistLayer {
  private context: common.UIAbilityContext;
  private controller: map.MapComponentController;
  private blocks: () => Map<number, Uint8Array>;
  private highlights: () => Map<number, Uint8Array>;
  private losses?: () => Map<number, Uint8Array> | undefined;
  private style: IStyle;
  private alpha: () => number;
  private view: IMistTile[] = [];
  private mounted = new Map<string, IMountedTile>();
  private parked = new Map<string, IMountedTile>();
  private empty = false;
  private retry = -1;
  private retryDelay = 250;
  private cached = new Map<string, ICachedTile>();
  private offsets = new Map<string, ICell>();
  private bytes = 0;
  private blank = '';
  private encoder = new util.Base64Helper();
  private revision = 0;
  private rendering = false;
  private dirty = false;
  private disposed = false;

  constructor(context: common.UIAbilityContext, controller: map.MapComponentController,
    blocks: () => Map<number, Uint8Array>, style: IStyle, alpha: () => number, highlights: () => Map<number, Uint8Array>,
    losses?: () => Map<number, Uint8Array> | undefined) {
    this.context = context;
    this.controller = controller;
    this.blocks = blocks;
    this.highlights = highlights;
    this.losses = losses;
    this.empty = !blocks().size;
    this.style = style;
    this.alpha = alpha;
  }

  move(): void {
    if (this.disposed) return;
    try {
      const region = this.controller.getProjection().getVisibleRegion();
      const camera = this.controller.getCameraPosition();
      // A rotated screen diagonal can be horizontal, vertical or reversed.
      // The geographic bounds include all four corners, even across 180°.
      const bounds = region.bounds;
      const tiles = camera.bearing ? mistGrid(
        { latitude: bounds.northeast.latitude, longitude: bounds.southwest.longitude },
        { latitude: bounds.southwest.latitude, longitude: bounds.northeast.longitude }, camera.zoom, this.view) :
        mistGrid(region.farLeft, region.nearRight, camera.zoom, this.view);
      if (!tiles.length || tiles === this.view) return;
      this.view = tiles;
      this.schedule();
    } catch { /* Projection becomes available at mapLoad. */ }
  }

  refresh(style: IStyle, keys: number[]): void {
    this.style = style;
    this.revision++;
    // An empty library skips coordinate correction. Its original bounds cannot
    // be used for selective invalidation when the first real fix arrives.
    const empty = !this.blocks().size;
    if (this.empty !== empty || !keys.length || keys.length > 128) {
      this.empty = empty;
      this.parked.forEach((entry: IMountedTile) => entry.overlay.remove());
      this.parked.clear();
      this.cached.clear();
      this.bytes = 0;
      this.blank = '';
    } else {
      const changed = keys.map(origin);
      this.cached.forEach((entry: ICachedTile, key: string) => {
        if (changed.some(p => touchesTile(entry.bounds, p.x, p.y))) this.evict(key);
      });
    }
    this.schedule();
  }

  private evict(key: string): void {
    const entry = this.cached.get(key);
    if (!entry) return;
    if (entry.image !== this.blank) this.bytes -= entry.image.length * 2;
    this.cached.delete(key);
    this.parked.get(key)?.overlay.remove();
    this.parked.delete(key);
  }

  private schedule(): void {
    if (this.disposed || !this.view.length) return;
    this.dirty = true;
    if (this.rendering) return;
    clearTimeout(this.retry);
    this.draw().catch((error: Error) => {
      if (this.disposed) return;
      hilog.warn(0, 'Fow', 'Fog layer update failed %{public}s', error.message);
      // Coordinate correction can be unavailable while Map Kit starts.
      // Retain the last valid view instead of caching uncorrected tracks.
      this.retry = setTimeout(() => this.schedule(), this.retryDelay);
      this.retryDelay = Math.min(30000, this.retryDelay * 2);
    });
  }

  private async correct(tiles: IMistTile[]): Promise<void> {
    const missing = tiles.filter(tile => tile.zoom >= 6 && !this.offsets.has(tile.key));
    if (!missing.length) return;
    const inputs = missing.map((tile: IMistTile): mapCommon.CoordinateLatLng => {
      return { location: tile.center, coordinateType: mapCommon.CoordinateType.WGS84 };
    });
    const result = await map.rectifyCoordinate(this.context, inputs);
    if (this.disposed) return;
    for (let j = 0; j < missing.length; j++) {
      const p = project(missing[j].center);
      const q = project(result[j].location);
      if (this.offsets.size >= 2048) this.offsets.delete(this.offsets.keys().next().value as string);
      this.offsets.set(missing[j].key, { x: q.x - p.x, y: q.y - p.y });
    }
  }

  private encode(image: ArrayBuffer): string {
    return 'data:image/png;base64,' + this.encoder.encodeToStringSync(new Uint8Array(image));
  }

  private async prepare(tile: IMistTile, revision: number): Promise<ICachedTile | undefined> {
    const offset = this.offsets.get(tile.key);
    const input = prepareTile(this.blocks(), tile.x, tile.y, tile.zoom, offset?.x ?? 0, offset?.y ?? 0, this.style, this.alpha());
    const bounds: ITileBounds = { left: input.left, top: input.top, span: input.span, pad: input.pad };
    let image: string;
    if (!input.origins.length) {
      if (!this.blank) this.blank = this.encode(renderTile(input));
      image = this.blank;
    } else {
      const highlights = this.highlights();
      if (highlights.size) {
        const added = prepareTile(highlights, tile.x, tile.y, tile.zoom, offset?.x ?? 0, offset?.y ?? 0, this.style);
        input.recentOrigins = added.origins;
        input.recentPixels = added.pixels;
      }
      const loss = this.losses?.();
      if (loss) {
        input.comparing = true;
        if (loss.size) {
          const removed = prepareTile(loss, tile.x, tile.y, tile.zoom, offset?.x ?? 0, offset?.y ?? 0, this.style);
          input.lostOrigins = removed.origins;
          input.lostPixels = removed.pixels;
        }
      }
      const data = await taskpool.execute(new taskpool.Task(paintTile, input)) as ArrayBuffer;
      if (revision !== this.revision) return undefined;
      image = this.encode(data);
      this.bytes += image.length * 2;
    }
    const entry: ICachedTile = { bounds, image };
    this.cached.set(tile.key, entry);
    return entry;
  }

  private async draw(): Promise<void> {
    this.rendering = true;
    try {
      while (this.dirty && !this.disposed) {
        this.dirty = false;
        const view = this.view;
        const revision = this.revision;
        const pending = view.filter(tile => !this.cached.has(tile.key));
        if (pending.length && !this.empty) await this.correct(pending);
        if (revision !== this.revision || view !== this.view) continue;
        const next = new Map<string, IMountedTile>();
        const added: map.ImageOverlay[] = [];
        let failed = false;
        await Promise.all(view.map(async (tile: IMistTile): Promise<void> => {
          try {
            let entry = this.cached.get(tile.key);
            if (entry) {
              this.cached.delete(tile.key);
              this.cached.set(tile.key, entry);
            } else entry = await this.prepare(tile, revision);
            if (!entry || revision !== this.revision) return;
            const old = this.mounted.get(tile.key) ?? this.parked.get(tile.key);
            if (old && old.tile === entry) {
              next.set(tile.key, old);
              return;
            }
            const overlay = await this.controller.addImageOverlay({
              bounds: { southwest: tile.southwest, northeast: tile.northeast },
              image: entry.image, visible: false, clickable: false, zIndex: 0
            });
            added.push(overlay);
            next.set(tile.key, { overlay, tile: entry });
          } catch (error) {
            failed = true;
            hilog.warn(0, 'Fow', 'Fog image failed %{public}s', (error as Error).message);
          }
        }));
        // A pinch can reverse or skip a level while its images are decoding.
        // A partial pan, on the other hand, still benefits from the spare ring.
        const obsolete = view !== this.view && !this.view.some(tile => next.has(tile.key));
        if (revision !== this.revision || failed || obsolete) {
          for (const overlay of added) overlay.remove();
          if (failed && revision === this.revision && !this.dirty) throw new Error('Cannot prepare map images');
          continue;
        }
        this.retryDelay = 250;
        // Swap whole grids synchronously. Keep a few offscreen textures warm
        // for immediate reverse pans, then retain only compressed images.
        this.mounted.forEach((old: IMountedTile, key: string) => {
          if (next.get(key) === old) return;
          if (this.cached.get(key) !== old.tile) old.overlay.remove();
          else {
            old.overlay.setVisible(false);
            this.parked.set(key, old);
          }
        });
        next.forEach((entry: IMountedTile, key: string) => {
          this.parked.delete(key);
          if (this.mounted.get(key) !== entry) entry.overlay.setVisible(true);
        });
        this.mounted = next;
        while (this.parked.size > 16) {
          const key = this.parked.keys().next().value as string;
          this.parked.get(key)!.overlay.remove();
          this.parked.delete(key);
        }
        while (this.cached.size > view.length && (this.bytes > CACHE_LIMIT || this.cached.size > 2048)) {
          this.evict(this.cached.keys().next().value as string);
        }
      }
    } finally {
      this.rendering = false;
    }
  }

  destroy(): void {
    this.disposed = true;
    clearTimeout(this.retry);
    this.revision++;
    this.parked.forEach((entry: IMountedTile) => entry.overlay.remove());
    this.parked.clear();
    this.mounted.forEach((entry: IMountedTile) => entry.overlay.remove());
    this.mounted.clear();
    this.cached.clear();
    this.offsets.clear();
  }
}

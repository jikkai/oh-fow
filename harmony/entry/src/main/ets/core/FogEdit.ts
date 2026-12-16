import { invalidateIndex } from './Mist';

interface IEditStep<T> {
  before: Map<number, Uint8Array>;
  after: Map<number, Uint8Array>;
  area: number;
  data: T;
}

// Steps own only the bitmaps they change. An empty bitmap means that the
// block is absent. Both undo and redo leave the database untouched.
const ABSENT = new Uint8Array(0);

export abstract class FogEdit<T> {
  readonly source: Map<number, Uint8Array>;
  readonly blocks: Map<number, Uint8Array>;
  readonly revision: number;
  protected history: IEditStep<T>[] = [];
  protected cursor = 0;
  changedKeys: number[] = [];

  constructor(source: Map<number, Uint8Array>, revision: number) {
    this.source = source;
    this.blocks = new Map(source);
    this.revision = revision;
  }

  get canUndo(): boolean { return this.cursor > 0; }
  get canRedo(): boolean { return this.cursor < this.history.length; }
  protected get area(): number { return this.cursor ? this.history[this.cursor - 1].area : 0; }

  protected append(after: Map<number, Uint8Array>, delta: number, data: T): void {
    const before = new Map<number, Uint8Array>();
    after.forEach((_bits, key) => before.set(key, this.blocks.get(key) ?? ABSENT));
    this.history.length = this.cursor;
    this.history.push({ before, after, area: this.area + delta, data });
    this.redo();
  }

  private apply(changes: Map<number, Uint8Array>): void {
    invalidateIndex(this.blocks);
    this.changedKeys = Array.from(changes.keys());
    changes.forEach((bits, key) => {
      if (bits.length) this.blocks.set(key, bits);
      else this.blocks.delete(key);
    });
  }

  undo(): void {
    if (this.canUndo) this.apply(this.history[--this.cursor].before);
  }

  redo(): void {
    if (this.canRedo) this.apply(this.history[this.cursor++].after);
  }

  changes(): Map<number, Uint8Array> {
    const changed = new Map<number, Uint8Array>();
    for (let i = 0; i < this.cursor; i++) this.history[i].after.forEach((bits, key) => changed.set(key, bits));
    return changed;
  }
}

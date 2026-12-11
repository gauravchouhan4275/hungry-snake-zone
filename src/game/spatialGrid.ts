export class SpatialGrid<T> {
  private readonly cellSize: number;
  private readonly map = new Map<number, T[]>();
  private readonly pool: T[][] = [];

  constructor(cellSize = 220) {
    this.cellSize = cellSize;
  }

  public clear(): void {
    this.map.forEach((arr) => {
      arr.length = 0;
      this.pool.push(arr);
    });
    this.map.clear();
  }

  private key(cx: number, cy: number): number {
    return (cx + 10000) * 20000 + (cy + 10000);
  }

  public insert(x: number, y: number, item: T): void {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    const k = this.key(cx, cy);
    let arr = this.map.get(k);
    if (!arr) {
      arr = this.pool.pop() ?? [];
      this.map.set(k, arr);
    }
    arr.push(item);
  }

  public query(x: number, y: number, radius: number, out: T[] = []): T[] {
    return this.queryRect(x - radius, y - radius, x + radius, y + radius, out);
  }

  public queryRect(
    minWorldX: number,
    minWorldY: number,
    maxWorldX: number,
    maxWorldY: number,
    out: T[] = []
  ): T[] {
    out.length = 0;
    const minX = Math.floor(minWorldX / this.cellSize);
    const maxX = Math.floor(maxWorldX / this.cellSize);
    const minY = Math.floor(minWorldY / this.cellSize);
    const maxY = Math.floor(maxWorldY / this.cellSize);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const arr = this.map.get(this.key(cx, cy));
        if (arr) {
          for (let i = 0; i < arr.length; i++) {
            out.push(arr[i]);
          }
        }
      }
    }
    return out;
  }
}

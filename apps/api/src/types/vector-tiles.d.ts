// What the API uses of vt-pbf, and what its tests use of the reader, which
// ship no types of their own.

declare module "vt-pbf" {
  /** A tile in geojson-vt's shape: rings of [x, y] in tile units, properties as tags. */
  export type TileFeature = {
    type: 1 | 2 | 3;
    geometry: number[][][];
    tags: Record<string, string | number | boolean>;
    id?: number;
  };
  export type TileLayer = { features: TileFeature[] };
  const vtpbf: {
    fromGeojsonVt(
      layers: Record<string, TileLayer>,
      options?: { version?: number; extent?: number },
    ): Uint8Array;
  };
  export default vtpbf;
}

declare module "pbf" {
  export default class Pbf {
    constructor(buffer?: Uint8Array);
  }
}

declare module "@mapbox/vector-tile" {
  import type Pbf from "pbf";
  export class VectorTileFeature {
    type: number;
    properties: Record<string, string | number | boolean>;
    loadGeometry(): { x: number; y: number }[][];
  }
  export class VectorTileLayer {
    length: number;
    extent: number;
    feature(i: number): VectorTileFeature;
  }
  export class VectorTile {
    constructor(pbf: Pbf);
    layers: Record<string, VectorTileLayer>;
  }
}

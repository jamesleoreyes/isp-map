import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { endianness } from "node:os";
import {
  bestDownTier,
  SNAPSHOT_RESOLUTIONS,
  SNAPSHOT_VERSION,
} from "@isp-map/core";
import type { CellShare } from "@isp-map/db";
import { getResolution, isValidCell } from "h3-js";
import { z } from "zod/mini";

const uint = z.int().check(z.minimum(0), z.maximum(0xffffffff));
const count = z.int().check(z.minimum(1), z.maximum(0xffffffff));
const metadata = z.object({
  version: z.literal(SNAPSHOT_VERSION),
  maxMix: uint,
  groups: z.array(
    z.tuple([
      count,
      z.int().check(z.minimum(0), z.maximum(2 ** 48 - 1)),
      count,
    ]),
  ),
  levels: z.array(
    z.object({
      resolution: uint,
      cells: z.array(z.tuple([z.string(), count, uint])),
    }),
  ),
});

export type Selection = {
  resolution: number;
  ids: number[];
  mask: number;
  minDown: number;
  minUp: number;
};
type Group = { profile: number; count: number };
type Provider = { offset: number; count: number; groups: Group[] };
type Level = { cells: [string, number, number][]; pairs: Uint32Array };

function readInto(fd: number, offset: number, buf: Buffer) {
  const size = buf.length;
  let done = 0;
  while (done < size) {
    const n = readSync(fd, buf, done, size - done, offset + done);
    if (!n) throw new Error("Truncated snapshot");
    done += n;
  }
  return buf;
}

function read(fd: number, offset: number, size: number) {
  return readInto(fd, offset, Buffer.allocUnsafeSlow(size));
}

function words(buf: Buffer) {
  if (endianness() === "BE") buf.swap32();
  return new Uint32Array(buf.buffer, buf.byteOffset, buf.length / 4);
}

function providersOf(groups: [number, number, number][], start: number) {
  const providers = new Map<number, Provider>();
  let offset = start;
  for (const [id, profile, count] of groups) {
    const p = providers.get(id) ?? { offset, count: 0, groups: [] };
    if (p.offset + p.count * 4 !== offset)
      throw new Error("Discontiguous provider groups");
    p.groups.push({ profile, count });
    p.count += count;
    offset += count * 4;
    providers.set(id, p);
  }
  return { providers, end: offset };
}

function validateMembers(
  fd: number,
  start: number,
  end: number,
  maxMix: number,
) {
  if (maxMix > (end - start) / 4) throw new Error("Invalid maximum mix id");
  for (let offset = start; offset < end; offset += 1024 * 1024) {
    const ids = words(read(fd, offset, Math.min(end - offset, 1024 * 1024)));
    for (const id of ids)
      if (!id || id > maxMix) throw new Error("Invalid provider mix id");
  }
}

function validateLevel(level: Level, resolution: number, maxMix: number) {
  const seen = new Set<string>();
  let offset = 0;
  for (const [h3, homes, n] of level.cells) {
    if (!isValidCell(h3) || getResolution(h3) !== resolution || seen.has(h3))
      throw new Error("Invalid snapshot cell");
    seen.add(h3);
    let total = 0;
    let previous = 0;
    for (let i = 0; i < n; i++) {
      const mix = level.pairs[offset++];
      const weight = level.pairs[offset++];
      if (mix <= previous || mix > maxMix || !weight)
        throw new Error("Invalid weighted mix");
      previous = mix;
      total += weight;
    }
    if (total > homes) throw new Error("Invalid snapshot home count");
  }
}

function openData(fd: number) {
  const size = fstatSync(fd).size;
  const length = read(fd, 0, 4).readUInt32LE();
  if (length > 8 * 1024 * 1024 || length > size - 4)
    throw new Error("Invalid snapshot header size");
  const header = metadata.parse(
    JSON.parse(read(fd, 4, length).toString("utf8")),
  );
  const start = 4 + length;
  const { providers, end } = providersOf(header.groups, start);
  if (end > size) throw new Error("Truncated provider memberships");
  validateMembers(fd, start, end, header.maxMix);
  const levels = new Map<number, Level>();
  let offset = end;
  for (const [i, { resolution, cells }] of header.levels.entries()) {
    if (resolution !== SNAPSHOT_RESOLUTIONS[i])
      throw new Error("Invalid snapshot resolution");
    const n = cells.reduce((sum, c) => sum + c[2] * 2, 0);
    if (offset + n * 4 > size) throw new Error("Truncated cell mixes");
    const level = { cells, pairs: words(read(fd, offset, n * 4)) };
    validateLevel(level, resolution, header.maxMix);
    levels.set(resolution, level);
    offset += n * 4;
  }
  if (offset !== size || levels.size !== SNAPSHOT_RESOLUTIONS.length)
    throw new Error("Invalid snapshot length");
  // The worker handles selections serially, so all of them can reuse these buffers.
  let largest = 0;
  for (const provider of providers.values())
    largest = Math.max(largest, provider.count);
  return {
    fd,
    levels,
    providers,
    tiers: new Uint8Array(header.maxMix + 1),
    members: Buffer.allocUnsafeSlow(largest * 4),
  };
}

export function openProviderData(file: string) {
  const fd = openSync(file, "r");
  try {
    return openData(fd);
  } catch (error) {
    closeSync(fd);
    throw error;
  }
}
type Data = ReturnType<typeof openProviderData>;

function markProvider(data: Data, provider: Provider, selection: Selection) {
  const { tiers, members, fd } = data;
  const ids = words(
    readInto(fd, provider.offset, members.subarray(0, provider.count * 4)),
  );
  let offset = 0;
  for (const { profile, count } of provider.groups) {
    const tier = bestDownTier(profile, selection.mask, selection.minUp);
    const end = offset + count;
    if (tier)
      for (; offset < end; offset++) {
        const id = ids[offset];
        if (tier > tiers[id]) tiers[id] = tier;
      }
    offset = end;
  }
}

/** A home belongs to one mix. Its best eligible tier across all chosen ISPs
 * determines both whether it counts once and the best speed shown in its cell. */
export function calculate(data: Data, selection: Selection): CellShare[] {
  const level = data.levels.get(selection.resolution);
  if (!level) throw new Error("Unsupported snapshot resolution");
  const tiers = data.tiers.fill(0);
  for (const id of selection.ids) {
    const provider = data.providers.get(id);
    if (provider) markProvider(data, provider, selection);
  }
  let offset = 0;
  return level.cells.map(([h3, homes, n]) => {
    let best = 0;
    let matched = 0;
    const end = offset + 2 * n;
    while (offset < end) {
      const tier = tiers[level.pairs[offset++]];
      const weight = level.pairs[offset++];
      if (tier > best) best = tier;
      if (tier >= selection.minDown) matched += weight;
    }
    return { h3, homes, best, matched };
  });
}

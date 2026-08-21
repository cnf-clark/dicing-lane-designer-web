/**
 * Export filenames. The user edits one name and each export swaps in its
 * own extension, so "dicing_lanes.gds" exports as "dicing_lanes.bmp"
 * without a second filename field to keep in step.
 */

export type ExportExtension = '.gds' | '.bmp';

const KNOWN_EXTENSIONS: ExportExtension[] = ['.gds', '.bmp'];
const FALLBACK_BASE = 'dicing_lanes';

export function withExtension(name: string, extension: ExportExtension): string {
  const trimmed = name.trim();
  const base = trimmed === '' ? FALLBACK_BASE : trimmed;
  const lower = base.toLowerCase();
  const matched = KNOWN_EXTENSIONS.find((ext) => lower.endsWith(ext));
  const stem = matched ? base.slice(0, -matched.length) : base;
  return `${stem === '' ? FALLBACK_BASE : stem}${extension}`;
}

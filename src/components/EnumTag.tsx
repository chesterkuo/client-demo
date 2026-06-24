import { ReactNode } from 'react';
import { Tag } from 'antd';

/**
 * Per-enum visual mapping. Caller resolves i18n labels (i18n is plain dict
 * here, not a runtime resolver) and passes already-translated strings.
 */
export interface EnumTagEntry {
  color: string;
  label: ReactNode;
}

export type EnumTagMap<T extends string | number> = Record<T, EnumTagEntry>;

export interface EnumTagProps<T extends string | number> {
  value: T;
  /**
   * Map from enum value → { color, label }. Caller-provided so each page
   * can use its own i18n key set without coupling EnumTag to a specific
   * namespace.
   */
  map: EnumTagMap<T>;
  /**
   * Rendered when value is missing from map. Defaults to a default-colored
   * Tag with `String(value)` text.
   */
  fallback?: ReactNode;
}

/**
 * Renders a typed Ant Design `<Tag>` for an enum value.
 *
 * Example:
 * ```tsx
 * const STATUS_MAP: EnumTagMap<number> = {
 *   0: { color: 'default', label: t.statuses.draft },
 *   1: { color: 'blue',    label: t.statuses.running },
 *   2: { color: 'green',   label: t.statuses.completed },
 *   3: { color: 'red',     label: t.statuses.failed },
 * };
 * <EnumTag value={row.status} map={STATUS_MAP} />
 * ```
 *
 * Phase 3 follow-up. Replaces ad-hoc `STATUS_COLOR` / `TASK_TYPE_COLOR`
 * constants previously inlined in research-sessions.tsx and instructor-
 * candidates.tsx (Phase 2).
 */
export function EnumTag<T extends string | number>({
  value,
  map,
  fallback,
}: EnumTagProps<T>) {
  const entry = map[value];
  if (!entry) {
    return fallback !== undefined ? <>{fallback}</> : <Tag>{String(value)}</Tag>;
  }
  return <Tag color={entry.color}>{entry.label}</Tag>;
}

export default EnumTag;

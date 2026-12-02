// Ver types/react/index.d.ts para o motivo destas declarações.
import type { JSX, ReactElement } from "./index.d.ts";

export type { JSX };
export { Fragment } from "./index.d.ts";
export function jsx(type: unknown, props: unknown, key?: unknown): ReactElement;
export function jsxs(type: unknown, props: unknown, key?: unknown): ReactElement;

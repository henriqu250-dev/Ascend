// Declarações de tipo mínimas e estritas para a parte da API do React usada pelo ASCEND.
//
// Motivo: os tipos oficiais (@types/react) não estão disponíveis neste ambiente sem rede.
// Quando houver rede: instalar @types/react e @types/react-dom, apagar a pasta `types/`
// e remover o bloco "paths" do tsconfig.json. Nenhum código do app precisa mudar.

export type Key = string | number | bigint;

export interface ReactElement<P = unknown> {
  type: unknown;
  props: P;
  key: string | null;
}

export type ReactNode =
  | ReactElement
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined
  | Iterable<ReactNode>;

export type SetStateAction<S> = S | ((previous: S) => S);
export type Dispatch<A> = (value: A) => void;

export interface RefObject<T> {
  current: T;
}
export type RefCallback<T> = (instance: T | null) => void | (() => void);
export type Ref<T> = RefObject<T | null> | RefCallback<T> | null;

export type FunctionComponent<P = {}> = (props: P) => ReactNode;
export type FC<P = {}> = FunctionComponent<P>;
export type ComponentType<P = {}> = FunctionComponent<P>;

export interface ErrorInfo {
  componentStack?: string | null;
}
export class Component<P = {}, S = {}> {
  constructor(props: P);
  readonly props: Readonly<P>;
  state: Readonly<S>;
  setState(state: Partial<S> | ((previous: Readonly<S>, props: Readonly<P>) => Partial<S> | null) | null): void;
  forceUpdate(): void;
  render(): ReactNode;
  componentDidCatch?(error: unknown, info: ErrorInfo): void;
}
export type PropsWithChildren<P = unknown> = P & { children?: ReactNode };

export interface Context<T> {
  Provider: FunctionComponent<{ value: T; children?: ReactNode }>;
}
export function createContext<T>(defaultValue: T): Context<T>;
export function useContext<T>(context: Context<T>): T;

export function useState<S>(initialState: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
export function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
export function useRef<T>(initialValue: T): RefObject<T>;
export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T;
export function useCallback<T extends (...args: never[]) => unknown>(callback: T, deps: readonly unknown[]): T;
export function useId(): string;
export function useSyncExternalStore<T>(
  subscribe: (onStoreChange: () => void) => () => void,
  getSnapshot: () => T,
  getServerSnapshot?: () => T,
): T;

export const Fragment: FunctionComponent<{ children?: ReactNode }>;
export const StrictMode: FunctionComponent<{ children?: ReactNode }>;

// ---------- Eventos ----------

export interface SyntheticEvent<T = Element, E = Event> {
  nativeEvent: E;
  currentTarget: T;
  target: EventTarget;
  type: string;
  defaultPrevented: boolean;
  preventDefault(): void;
  stopPropagation(): void;
}
export interface MouseEvent<T = Element> extends SyntheticEvent<T, globalThis.MouseEvent> {
  button: number;
  clientX: number;
  clientY: number;
}
export interface PointerEvent<T = Element> extends MouseEvent<T> {
  pointerType: string;
  pointerId: number;
}
export interface KeyboardEvent<T = Element> extends SyntheticEvent<T, globalThis.KeyboardEvent> {
  key: string;
  code: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}
export interface FocusEvent<T = Element> extends SyntheticEvent<T, globalThis.FocusEvent> {
  relatedTarget: EventTarget | null;
}
export interface ChangeEvent<T = Element> extends SyntheticEvent<T> {
  target: EventTarget & T;
}
export type FormEvent<T = Element> = SyntheticEvent<T>;
export interface AnimationEvent<T = Element> extends SyntheticEvent<T, globalThis.AnimationEvent> {
  animationName: string;
}

export type EventHandler<E> = (event: E) => void;

// ---------- Atributos ----------

export interface CSSProperties {
  [property: string]: string | number | undefined;
}

export interface DOMAttributes<T> {
  children?: ReactNode;
  onClick?: EventHandler<MouseEvent<T>>;
  onPointerDown?: EventHandler<PointerEvent<T>>;
  onPointerMove?: EventHandler<PointerEvent<T>>;
  onPointerUp?: EventHandler<PointerEvent<T>>;
  onPointerCancel?: EventHandler<PointerEvent<T>>;
  onPointerLeave?: EventHandler<PointerEvent<T>>;
  onContextMenu?: EventHandler<MouseEvent<T>>;
  onKeyDown?: EventHandler<KeyboardEvent<T>>;
  onFocus?: EventHandler<FocusEvent<T>>;
  onBlur?: EventHandler<FocusEvent<T>>;
  onChange?: EventHandler<ChangeEvent<T>>;
  onInput?: EventHandler<FormEvent<T>>;
  onSubmit?: EventHandler<FormEvent<T>>;
  onAnimationEnd?: EventHandler<AnimationEvent<T>>;
  onClose?: EventHandler<SyntheticEvent<T>>;
  onCancel?: EventHandler<SyntheticEvent<T>>;
}

export interface AriaAttributes {
  [attribute: `aria-${string}`]: string | number | boolean | undefined;
}

export interface HTMLAttributes<T> extends DOMAttributes<T>, AriaAttributes {
  className?: string;
  id?: string;
  style?: CSSProperties;
  role?: string;
  tabIndex?: number;
  title?: string;
  hidden?: boolean;
  lang?: string;
  inert?: boolean;
  [data: `data-${string}`]: string | number | boolean | undefined;
}

export interface AnchorHTMLAttributes<T> extends HTMLAttributes<T> {
  href?: string;
  target?: string;
  rel?: string;
  download?: string | boolean;
}
export interface ButtonHTMLAttributes<T> extends HTMLAttributes<T> {
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  form?: string;
  name?: string;
  value?: string;
  autoFocus?: boolean;
}
export interface InputHTMLAttributes<T> extends HTMLAttributes<T> {
  type?: string;
  value?: string | number;
  defaultValue?: string | number;
  checked?: boolean;
  defaultChecked?: boolean;
  name?: string;
  placeholder?: string;
  maxLength?: number;
  minLength?: number;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  autoComplete?: string;
  autoFocus?: boolean;
  inputMode?: "none" | "text" | "decimal" | "numeric" | "tel" | "search" | "email" | "url";
  enterKeyHint?: "enter" | "done" | "go" | "next" | "previous" | "search" | "send";
  accept?: string;
  multiple?: boolean;
  spellCheck?: boolean;
}
export interface LabelHTMLAttributes<T> extends HTMLAttributes<T> {
  htmlFor?: string;
}
export interface FormHTMLAttributes<T> extends HTMLAttributes<T> {
  noValidate?: boolean;
}
export interface FieldsetHTMLAttributes<T> extends HTMLAttributes<T> {
  disabled?: boolean;
}
export interface DialogHTMLAttributes<T> extends HTMLAttributes<T> {
  open?: boolean;
}
export interface TimeHTMLAttributes<T> extends HTMLAttributes<T> {
  dateTime?: string;
}
export interface OutputHTMLAttributes<T> extends HTMLAttributes<T> {
  htmlFor?: string;
}
export interface TableCellHTMLAttributes<T> extends HTMLAttributes<T> {
  scope?: "row" | "col" | "rowgroup" | "colgroup";
  colSpan?: number;
  rowSpan?: number;
}

export interface SVGAttributes<T> extends DOMAttributes<T>, AriaAttributes {
  [attribute: string]: unknown;
}

type WithRef<A, T> = A & { ref?: Ref<T>; key?: Key | null };
type HTMLProps<T> = WithRef<HTMLAttributes<T>, T>;
type SVGProps<T> = WithRef<SVGAttributes<T>, T>;

export namespace JSX {
  type Element = ReactElement;
  type ElementType = string | ((props: any) => ReactNode) | (new (props: any) => Component<any, any>);
  type ElementClass = Component<any, any>;
  interface ElementAttributesProperty {
    props: {};
  }
  interface ElementChildrenAttribute {
    children: {};
  }
  interface IntrinsicAttributes {
    key?: Key | null;
  }
  interface IntrinsicElements {
    a: WithRef<AnchorHTMLAttributes<HTMLAnchorElement>, HTMLAnchorElement>;
    article: HTMLProps<HTMLElement>;
    aside: HTMLProps<HTMLElement>;
    b: HTMLProps<HTMLElement>;
    br: HTMLProps<HTMLBRElement>;
    button: WithRef<ButtonHTMLAttributes<HTMLButtonElement>, HTMLButtonElement>;
    canvas: HTMLProps<HTMLCanvasElement>;
    img: HTMLProps<HTMLImageElement> & { src: string; alt: string };
    code: HTMLProps<HTMLElement>;
    details: HTMLProps<HTMLElement> & { open?: boolean };
    summary: HTMLProps<HTMLElement>;
    dd: HTMLProps<HTMLElement>;
    dialog: WithRef<DialogHTMLAttributes<HTMLDialogElement>, HTMLDialogElement>;
    div: HTMLProps<HTMLDivElement>;
    dl: HTMLProps<HTMLDListElement>;
    dt: HTMLProps<HTMLElement>;
    em: HTMLProps<HTMLElement>;
    fieldset: WithRef<FieldsetHTMLAttributes<HTMLFieldSetElement>, HTMLFieldSetElement>;
    figure: HTMLProps<HTMLElement>;
    figcaption: HTMLProps<HTMLElement>;
    footer: HTMLProps<HTMLElement>;
    form: WithRef<FormHTMLAttributes<HTMLFormElement>, HTMLFormElement>;
    h1: HTMLProps<HTMLHeadingElement>;
    h2: HTMLProps<HTMLHeadingElement>;
    h3: HTMLProps<HTMLHeadingElement>;
    h4: HTMLProps<HTMLHeadingElement>;
    header: HTMLProps<HTMLElement>;
    hr: HTMLProps<HTMLHRElement>;
    input: WithRef<InputHTMLAttributes<HTMLInputElement>, HTMLInputElement>;
    label: WithRef<LabelHTMLAttributes<HTMLLabelElement>, HTMLLabelElement>;
    legend: HTMLProps<HTMLLegendElement>;
    li: HTMLProps<HTMLLIElement>;
    main: HTMLProps<HTMLElement>;
    nav: HTMLProps<HTMLElement>;
    ol: HTMLProps<HTMLOListElement>;
    output: WithRef<OutputHTMLAttributes<HTMLOutputElement>, HTMLOutputElement>;
    p: HTMLProps<HTMLParagraphElement>;
    section: HTMLProps<HTMLElement>;
    small: HTMLProps<HTMLElement>;
    span: HTMLProps<HTMLSpanElement>;
    strong: HTMLProps<HTMLElement>;
    time: WithRef<TimeHTMLAttributes<HTMLTimeElement>, HTMLTimeElement>;
    ul: HTMLProps<HTMLUListElement>;
    table: HTMLProps<HTMLTableElement>;
    caption: HTMLProps<HTMLTableCaptionElement>;
    thead: HTMLProps<HTMLTableSectionElement>;
    tbody: HTMLProps<HTMLTableSectionElement>;
    tr: HTMLProps<HTMLTableRowElement>;
    th: WithRef<TableCellHTMLAttributes<HTMLTableCellElement>, HTMLTableCellElement>;
    td: WithRef<TableCellHTMLAttributes<HTMLTableCellElement>, HTMLTableCellElement>;

    svg: SVGProps<SVGSVGElement>;
    g: SVGProps<SVGGElement>;
    defs: SVGProps<SVGDefsElement>;
    path: SVGProps<SVGPathElement>;
    circle: SVGProps<SVGCircleElement>;
    ellipse: SVGProps<SVGEllipseElement>;
    image: SVGProps<SVGImageElement>;
    linearGradient: SVGProps<SVGLinearGradientElement>;
    radialGradient: SVGProps<SVGRadialGradientElement>;
    stop: SVGProps<SVGStopElement>;
    line: SVGProps<SVGLineElement>;
    polygon: SVGProps<SVGPolygonElement>;
    polyline: SVGProps<SVGPolylineElement>;
    rect: SVGProps<SVGRectElement>;
    text: SVGProps<SVGTextElement>;
    textPath: SVGProps<SVGTextPathElement>;
    title: SVGProps<SVGTitleElement>;
  }
}

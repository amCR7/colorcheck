export interface SnapshotRect {
  /** Posición relativa al elemento raíz capturado. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SnapshotNode {
  tag: string;
  /** Texto de los nodos de texto propios, con espacios colapsados. */
  text: string;
  attrs: Record<string, string>;
  /** Estilos computados no cromáticos (los colores se descartan). */
  style: Record<string, string>;
  rect: SnapshotRect;
  /** Contenido de ::before / ::after si existe. */
  pseudo: { before?: string; after?: string };
  children: SnapshotNode[];
}

export interface Capture {
  storyId: string;
  url: string;
  png: Uint8Array;
  width: number;
  height: number;
  snapshot: SnapshotNode;
}

export type Features = Record<string, string>;

export interface ContextSide {
  /** Color de texto computado (RGBA en [0,1]). */
  foreground: [number, number, number, number];
  /** Fondo efectivo compuesto. */
  background: [number, number, number];
  backgroundImage: boolean;
  translucent: boolean;
}

export interface ContextSnapshot {
  targetCount: number;
  contextCount: number;
  target?: ContextSide;
  context?: ContextSide;
  /** El objetivo y sus descendientes. */
  targetFeatures?: Features[];
  contextFeatures?: Features;
  /** Padre del objetivo (p. ej. un anillo de foco dibujado con :focus-within). */
  wrapperFeatures?: Features;
}

export interface StateShot {
  snapshot: ContextSnapshot;
  png: Uint8Array;
}

export interface ContextCapture {
  url: string;
  rest: StateShot;
  /** null si el estado no se pudo ejercitar. */
  hover: StateShot | null;
  focus: StateShot | null;
}

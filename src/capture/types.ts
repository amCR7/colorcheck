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

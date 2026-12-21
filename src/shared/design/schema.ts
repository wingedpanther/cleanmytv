/**
 * CleanMyTV Studio design document.
 * Coordinates use logical pixels in the document viewport.
 * This module has no renderer or framework dependencies.
 */
export const DESIGN_SCHEMA_VERSION = 1 as const;
export const DESIGN_DEFAULT_VIEWPORT = { width: 1920, height: 1080 } as const;

export type DesignNodeType = 'container' | 'text' | 'shape' | 'image' | 'icon' | 'app' | 'clock' | 'weather' | 'progress';
export type DesignStateName = 'default' | 'focused' | 'pressed' | 'disabled';
export type DesignEasing = 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'spring';

export interface DesignPoint { x: number; y: number }
export interface DesignSize { width: number; height: number }
export interface DesignTransform extends DesignPoint, DesignSize {
  rotation: number;
  opacity: number;
  zIndex: number;
}

export type DesignPaint =
  | { kind: 'solid'; color: string; opacity?: number }
  | { kind: 'linear-gradient'; angle: number; stops: Array<{ offset: number; color: string }> }
  | { kind: 'radial-gradient'; stops: Array<{ offset: number; color: string }> };

export interface DesignShadow {
  color: string; opacity: number; blur: number; spread: number; x: number; y: number;
}
export interface DesignEffects {
  cornerRadius: number;
  blur: number;
  shadow?: DesignShadow;
  border?: { color: string; width: number; opacity: number };
}
export interface DesignTypography {
  fontFamily: string;
  fontSize: number;
  fontWeight: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  color: string;
  letterSpacing: number;
  lineHeight: number;
  textAlign: 'start' | 'center' | 'end';
  maxLines?: number;
}
export interface DesignAnimationKeyframe {
  at: number;
  values: Partial<Pick<DesignTransform, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'opacity'>>;
}
export interface DesignAnimation {
  id: string;
  trigger: 'enter' | 'exit' | 'focus' | 'blur' | 'press' | 'release' | 'loop';
  durationMs: number;
  delayMs: number;
  iterations: number | 'infinite';
  easing: DesignEasing;
  keyframes: DesignAnimationKeyframe[];
}
export interface DesignNodeBase {
  id: string;
  name: string;
  type: DesignNodeType;
  visible: boolean;
  locked: boolean;
  transform: DesignTransform;
  fill?: DesignPaint;
  effects?: DesignEffects;
  animations?: DesignAnimation[];
  states?: Partial<Record<DesignStateName, { transform?: Partial<DesignTransform>; fill?: DesignPaint; effects?: DesignEffects }>>;
}
export interface DesignContainerNode extends DesignNodeBase {
  type: 'container';
  children: DesignNode[];
  clipContent: boolean;
  layout: 'free' | 'horizontal' | 'vertical';
  gap: number;
}
export interface DesignTextNode extends DesignNodeBase {
  type: 'text'; text: string; typography: DesignTypography;
}
export interface DesignShapeNode extends DesignNodeBase {
  type: 'shape'; shape: 'rectangle' | 'rounded-rectangle' | 'ellipse' | 'line';
}
export interface DesignImageNode extends DesignNodeBase {
  type: 'image'; assetId: string; contentMode: 'fit' | 'fill' | 'stretch';
}
export interface DesignIconNode extends DesignNodeBase {
  type: 'icon'; assetId: string; tint?: string;
}
export interface DesignAppNode extends DesignNodeBase {
  type: 'app'; packageName: string; showLabel: boolean; labelTypography?: DesignTypography;
}
export interface DesignClockNode extends DesignNodeBase {
  type: 'clock'; format: string; typography: DesignTypography;
}
export interface DesignWeatherNode extends DesignNodeBase {
  type: 'weather'; display: 'temperature' | 'condition' | 'full'; typography: DesignTypography;
}
export interface DesignProgressNode extends DesignNodeBase {
  type: 'progress'; value: number; trackColor: string; progressColor: string;
}
export type DesignNode =
  | DesignContainerNode | DesignTextNode | DesignShapeNode | DesignImageNode
  | DesignIconNode | DesignAppNode | DesignClockNode | DesignWeatherNode | DesignProgressNode;

export interface DesignAsset {
  id: string; kind: 'image' | 'icon' | 'font'; name: string; mimeType?: string; uri: string;
}
export interface DesignDocument {
  schemaVersion: typeof DESIGN_SCHEMA_VERSION;
  id: string;
  name: string;
  viewport: DesignSize;
  background: DesignPaint;
  nodes: DesignNode[];
  assets: DesignAsset[];
  createdAt: string;
  updatedAt: string;
}

export function createEmptyDesignDocument(name = 'Untitled design'): DesignDocument {
  const now = new Date().toISOString();
  return {
    schemaVersion: DESIGN_SCHEMA_VERSION,
    id: 'design-' + Math.random().toString(36).slice(2, 10),
    name,
    viewport: { ...DESIGN_DEFAULT_VIEWPORT },
    background: { kind: 'solid', color: '#101116' },
    nodes: [],
    assets: [],
    createdAt: now,
    updatedAt: now,
  };
}

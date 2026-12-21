import { DESIGN_SCHEMA_VERSION, type DesignDocument } from './schema';

export interface DesignValidationIssue { path: string; message: string }

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const COLOR = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
const MAX_NODES = 500;
const MAX_DEPTH = 12;
const MAX_DIMENSION = 16384;
const NODE_TYPES = new Set(['container', 'text', 'shape', 'image', 'icon', 'app', 'clock', 'weather', 'progress']);
const EASINGS = new Set(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'spring']);
const TRIGGERS = new Set(['enter', 'exit', 'focus', 'blur', 'press', 'release', 'loop']);

type RecordValue = Record<string, unknown>;
const isRecord = (value: unknown): value is RecordValue =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function issue(issues: DesignValidationIssue[], path: string, message: string): void {
  issues.push({ path, message });
}
function checkId(value: unknown, path: string, issues: DesignValidationIssue[], seen?: Set<string>): void {
  if (typeof value !== 'string' || !ID.test(value)) {
    issue(issues, path, 'Invalid id');
    return;
  }
  if (seen?.has(value)) issue(issues, path, 'Duplicate id');
  seen?.add(value);
}
function checkColor(value: unknown, path: string, issues: DesignValidationIssue[]): void {
  if (typeof value !== 'string' || !COLOR.test(value)) issue(issues, path, 'Expected #RRGGBB or #RRGGBBAA color');
}
function checkRange(value: unknown, min: number, max: number, path: string, issues: DesignValidationIssue[]): void {
  if (!finite(value) || value < min || value > max) issue(issues, path, `Expected a number from ${min} to ${max}`);
}
function checkPaint(value: unknown, path: string, issues: DesignValidationIssue[]): void {
  if (!isRecord(value)) { issue(issues, path, 'Expected a paint object'); return; }
  if (value.kind === 'solid') {
    checkColor(value.color, path + '.color', issues);
    if (value.opacity !== undefined) checkRange(value.opacity, 0, 1, path + '.opacity', issues);
    return;
  }
  if (value.kind !== 'linear-gradient' && value.kind !== 'radial-gradient') {
    issue(issues, path + '.kind', 'Unsupported paint kind');
    return;
  }
  if (value.kind === 'linear-gradient') {
    if (!finite(value.angle)) issue(issues, path + '.angle', 'Expected a finite angle');
  }
  if (!Array.isArray(value.stops) || value.stops.length < 2 || value.stops.length > 32) {
    issue(issues, path + '.stops', 'A gradient needs between 2 and 32 color stops');
    return;
  }
  value.stops.forEach((stop, index) => {
    const stopPath = path + '.stops[' + index + ']';
    if (!isRecord(stop)) { issue(issues, stopPath, 'Expected a gradient stop'); return; }
    checkRange(stop.offset, 0, 1, stopPath + '.offset', issues);
    checkColor(stop.color, stopPath + '.color', issues);
  });
}
function checkTypography(value: unknown, path: string, issues: DesignValidationIssue[]): void {
  if (!isRecord(value)) { issue(issues, path, 'Expected typography settings'); return; }
  if (typeof value.fontFamily !== 'string' || !value.fontFamily.trim()) issue(issues, path + '.fontFamily', 'Font family cannot be empty');
  checkRange(value.fontSize, 1, 2048, path + '.fontSize', issues);
  if (!finite(value.fontWeight) || ![100,200,300,400,500,600,700,800,900].includes(value.fontWeight)) {
    issue(issues, path + '.fontWeight', 'Unsupported font weight');
  }
  checkColor(value.color, path + '.color', issues);
  if (value.letterSpacing !== undefined && !finite(value.letterSpacing)) issue(issues, path + '.letterSpacing', 'Expected a finite letter spacing');
  if (value.lineHeight !== undefined) checkRange(value.lineHeight, 0.1, 10, path + '.lineHeight', issues);
  if (value.textAlign !== undefined && !['start', 'center', 'end'].includes(String(value.textAlign))) issue(issues, path + '.textAlign', 'Unsupported text alignment');
  if (value.maxLines !== undefined && (!Number.isInteger(value.maxLines) || Number(value.maxLines) < 1 || Number(value.maxLines) > 100)) {
    issue(issues, path + '.maxLines', 'maxLines must be an integer from 1 to 100');
  }
}
function checkEffects(value: unknown, path: string, issues: DesignValidationIssue[]): void {
  if (!isRecord(value)) { issue(issues, path, 'Expected effects object'); return; }
  if (value.cornerRadius !== undefined) checkRange(value.cornerRadius, 0, MAX_DIMENSION, path + '.cornerRadius', issues);
  if (value.blur !== undefined) checkRange(value.blur, 0, 256, path + '.blur', issues);
  if (value.border !== undefined) {
    if (!isRecord(value.border)) issue(issues, path + '.border', 'Expected border settings');
    else {
      checkColor(value.border.color, path + '.border.color', issues);
      checkRange(value.border.width, 0, 128, path + '.border.width', issues);
      checkRange(value.border.opacity, 0, 1, path + '.border.opacity', issues);
    }
  }
  if (value.shadow !== undefined) {
    if (!isRecord(value.shadow)) issue(issues, path + '.shadow', 'Expected shadow settings');
    else {
      checkColor(value.shadow.color, path + '.shadow.color', issues);
      checkRange(value.shadow.opacity, 0, 1, path + '.shadow.opacity', issues);
      for (const key of ['blur', 'spread'] as const) checkRange(value.shadow[key], 0, 512, path + '.shadow.' + key, issues);
      for (const key of ['x', 'y'] as const) if (!finite(value.shadow[key])) issue(issues, path + '.shadow.' + key, 'Expected a finite offset');
    }
  }
}
function checkTransform(value: unknown, path: string, issues: DesignValidationIssue[]): void {
  if (!isRecord(value)) { issue(issues, path, 'Expected transform object'); return; }
  for (const key of ['x', 'y', 'rotation', 'zIndex'] as const) {
    if (!finite(value[key])) issue(issues, path + '.' + key, 'Expected a finite number');
  }
  for (const key of ['width', 'height'] as const) checkRange(value[key], 0, MAX_DIMENSION, path + '.' + key, issues);
  checkRange(value.opacity, 0, 1, path + '.opacity', issues);
}
function checkAnimations(value: unknown, path: string, issues: DesignValidationIssue[]): void {
  if (value === undefined) return;
  if (!Array.isArray(value)) { issue(issues, path, 'Expected an animation list'); return; }
  value.forEach((animation, index) => {
    const p = path + '[' + index + ']';
    if (!isRecord(animation)) { issue(issues, p, 'Expected animation object'); return; }
    if (typeof animation.id !== 'string' || !ID.test(animation.id)) issue(issues, p + '.id', 'Invalid animation id');
    if (!TRIGGERS.has(String(animation.trigger))) issue(issues, p + '.trigger', 'Unsupported animation trigger');
    checkRange(animation.durationMs, 0, 600000, p + '.durationMs', issues);
    checkRange(animation.delayMs, 0, 600000, p + '.delayMs', issues);
    if (!(animation.iterations === 'infinite' || (Number.isInteger(animation.iterations) && Number(animation.iterations) >= 1))) {
      issue(issues, p + '.iterations', 'Iterations must be a positive integer or infinite');
    }
    if (!EASINGS.has(String(animation.easing))) issue(issues, p + '.easing', 'Unsupported easing');
    if (!Array.isArray(animation.keyframes) || animation.keyframes.length < 1 || animation.keyframes.length > 100) {
      issue(issues, p + '.keyframes', 'An animation needs between 1 and 100 keyframes');
    } else animation.keyframes.forEach((frame, frameIndex) => {
      const fp = p + '.keyframes[' + frameIndex + ']';
      if (!isRecord(frame)) { issue(issues, fp, 'Expected keyframe object'); return; }
      checkRange(frame.at, 0, 1, fp + '.at', issues);
      if (!isRecord(frame.values)) { issue(issues, fp + '.values', 'Expected keyframe values'); return; }
      for (const [key, val] of Object.entries(frame.values)) {
        if (!['x', 'y', 'width', 'height', 'rotation', 'opacity'].includes(key) || !finite(val)) {
          issue(issues, fp + '.values.' + key, 'Unsupported or non-finite keyframe value');
        }
        if ((key === 'width' || key === 'height') && finite(val) && (val < 0 || val > MAX_DIMENSION)) {
          issue(issues, fp + '.values.' + key, 'Dimension is outside supported bounds');
        }
        if (key === 'opacity' && finite(val) && (val < 0 || val > 1)) issue(issues, fp + '.values.opacity', 'Opacity must be between 0 and 1');
      }
    });
  });
}
function checkNode(
  value: unknown, path: string, depth: number, seen: Set<string>,
  count: { value: number }, issues: DesignValidationIssue[],
): void {
  count.value += 1;
  if (count.value > MAX_NODES) { issue(issues, path, 'Document exceeds ' + MAX_NODES + ' nodes'); return; }
  if (depth > MAX_DEPTH) { issue(issues, path, 'Node nesting exceeds ' + MAX_DEPTH + ' levels'); return; }
  if (!isRecord(value)) { issue(issues, path, 'Expected node object'); return; }
  checkId(value.id, path + '.id', issues, seen);
  if (typeof value.name !== 'string' || !value.name.trim()) issue(issues, path + '.name', 'Name cannot be empty');
  if (typeof value.type !== 'string' || !NODE_TYPES.has(value.type)) issue(issues, path + '.type', 'Unsupported node type');
  if (typeof value.visible !== 'boolean') issue(issues, path + '.visible', 'Expected a boolean');
  if (typeof value.locked !== 'boolean') issue(issues, path + '.locked', 'Expected a boolean');
  checkTransform(value.transform, path + '.transform', issues);
  if (value.fill !== undefined) checkPaint(value.fill, path + '.fill', issues);
  if (value.effects !== undefined) checkEffects(value.effects, path + '.effects', issues);
  checkAnimations(value.animations, path + '.animations', issues);

  if (value.states !== undefined) {
    if (!isRecord(value.states)) issue(issues, path + '.states', 'Expected interaction states');
    else for (const [state, config] of Object.entries(value.states)) {
      const p = path + '.states.' + state;
      if (!['default', 'focused', 'pressed', 'disabled'].includes(state)) issue(issues, p, 'Unsupported interaction state');
      if (!isRecord(config)) { issue(issues, p, 'Expected state settings'); continue; }
      if (config.transform !== undefined) checkTransform({ ...(isRecord(value.transform) ? value.transform : {}), ...(isRecord(config.transform) ? config.transform : {}) }, p + '.transform', issues);
      if (config.fill !== undefined) checkPaint(config.fill, p + '.fill', issues);
      if (config.effects !== undefined) checkEffects(config.effects, p + '.effects', issues);
    }
  }

  switch (value.type) {
    case 'container':
      if (!Array.isArray(value.children)) issue(issues, path + '.children', 'Expected child nodes');
      else value.children.forEach((child, index) => checkNode(child, path + '.children[' + index + ']', depth + 1, seen, count, issues));
      if (typeof value.clipContent !== 'boolean') issue(issues, path + '.clipContent', 'Expected a boolean');
      if (!['free', 'horizontal', 'vertical'].includes(String(value.layout))) issue(issues, path + '.layout', 'Unsupported container layout');
      if (!finite(value.gap) || value.gap < 0) issue(issues, path + '.gap', 'Gap must be a non-negative number');
      break;
    case 'text': case 'clock': case 'weather':
      if (value.type === 'text' && typeof value.text !== 'string') issue(issues, path + '.text', 'Expected text content');
      checkTypography(value.typography, path + '.typography', issues);
      break;
    case 'shape':
      if (!['rectangle', 'rounded-rectangle', 'ellipse', 'line'].includes(String(value.shape))) issue(issues, path + '.shape', 'Unsupported shape');
      break;
    case 'image': case 'icon':
      if (typeof value.assetId !== 'string' || !value.assetId.trim()) issue(issues, path + '.assetId', 'An asset id is required');
      if (value.type === 'image' && !['fit', 'fill', 'stretch'].includes(String(value.contentMode))) issue(issues, path + '.contentMode', 'Unsupported image content mode');
      break;
    case 'app':
      if (typeof value.packageName !== 'string' || !value.packageName.trim()) issue(issues, path + '.packageName', 'Package name cannot be empty');
      if (typeof value.showLabel !== 'boolean') issue(issues, path + '.showLabel', 'Expected a boolean');
      if (value.labelTypography !== undefined) checkTypography(value.labelTypography, path + '.labelTypography', issues);
      break;
    case 'progress':
      checkRange(value.value, 0, 1, path + '.value', issues);
      checkColor(value.trackColor, path + '.trackColor', issues);
      checkColor(value.progressColor, path + '.progressColor', issues);
      break;
  }
}
export function validateDesignDocument(input: unknown): DesignValidationIssue[] {
  const issues: DesignValidationIssue[] = [];
  if (!isRecord(input)) return [{ path: '$', message: 'Expected a design document object' }];
  if (input.schemaVersion !== DESIGN_SCHEMA_VERSION) issue(issues, '$.schemaVersion', 'Unsupported schema version: ' + String(input.schemaVersion));
  checkId(input.id, '$.id', issues);
  if (typeof input.name !== 'string' || !input.name.trim()) issue(issues, '$.name', 'Document name cannot be empty');
  if (!isRecord(input.viewport)) issue(issues, '$.viewport', 'Expected viewport dimensions');
  else {
    checkRange(input.viewport.width, 1, MAX_DIMENSION, '$.viewport.width', issues);
    checkRange(input.viewport.height, 1, MAX_DIMENSION, '$.viewport.height', issues);
  }
  checkPaint(input.background, '$.background', issues);
  if (!Array.isArray(input.nodes)) issue(issues, '$.nodes', 'Expected an array of nodes');
  else {
    const seen = new Set<string>();
    const count = { value: 0 };
    input.nodes.forEach((node, index) => checkNode(node, '$.nodes[' + index + ']', 0, seen, count, issues));
  }
  if (!Array.isArray(input.assets)) issue(issues, '$.assets', 'Expected an array of assets');
  else {
    const assetIds = new Set<string>();
    input.assets.forEach((asset, index) => {
      const p = '$.assets[' + index + ']';
      if (!isRecord(asset)) { issue(issues, p, 'Expected asset object'); return; }
      checkId(asset.id, p + '.id', issues, assetIds);
      if (!['image', 'icon', 'font'].includes(String(asset.kind))) issue(issues, p + '.kind', 'Unsupported asset kind');
      if (typeof asset.name !== 'string' || !asset.name.trim()) issue(issues, p + '.name', 'Asset name cannot be empty');
      if (typeof asset.uri !== 'string' || !asset.uri.trim()) issue(issues, p + '.uri', 'Asset URI cannot be empty');
      if (asset.mimeType !== undefined && typeof asset.mimeType !== 'string') issue(issues, p + '.mimeType', 'Expected a MIME type string');
    });
    const referenced = new Set<string>();
    const collect = (nodes: unknown[]) => nodes.forEach(node => {
      if (!isRecord(node)) return;
      if (typeof node.assetId === 'string') referenced.add(node.assetId);
      if (Array.isArray(node.children)) collect(node.children);
    });
    if (Array.isArray(input.nodes)) collect(input.nodes);
    referenced.forEach(id => { if (!assetIds.has(id)) issue(issues, '$.assets', 'Missing asset referenced by node: ' + id); });
  }
  if (typeof input.createdAt !== 'string' || !input.createdAt.trim()) issue(issues, '$.createdAt', 'Expected creation timestamp');
  if (typeof input.updatedAt !== 'string' || !input.updatedAt.trim()) issue(issues, '$.updatedAt', 'Expected update timestamp');
  return issues;
}
export function assertValidDesignDocument(input: unknown): asserts input is DesignDocument {
  const issues = validateDesignDocument(input);
  if (issues.length) throw new Error('Invalid CleanMyTV design document: ' +
    issues.map(item => item.path + ': ' + item.message).join('; '));
}

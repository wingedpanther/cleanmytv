import { DESIGN_SCHEMA_VERSION, type DesignDocument, type DesignNode } from './schema';

export interface DesignValidationIssue { path: string; message: string }

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const COLOR = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
const MAX_NODES = 500;
const MAX_DEPTH = 12;
const MAX_DIMENSION = 16384;

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function checkColor(value: unknown, path: string, issues: DesignValidationIssue[]): void {
  if (typeof value !== 'string' || !COLOR.test(value)) {
    issues.push({ path, message: 'Expected #RRGGBB or #RRGGBBAA color' });
  }
}
function checkNode(
  node: DesignNode,
  path: string,
  depth: number,
  seen: Set<string>,
  count: { value: number },
  issues: DesignValidationIssue[],
): void {
  count.value += 1;
  if (count.value > MAX_NODES) {
    issues.push({ path, message: 'Document exceeds ' + MAX_NODES + ' nodes' });
    return;
  }
  if (depth > MAX_DEPTH) {
    issues.push({ path, message: 'Node nesting exceeds ' + MAX_DEPTH + ' levels' });
    return;
  }
  if (!ID.test(node.id)) issues.push({ path: path + '.id', message: 'Invalid node id' });
  if (seen.has(node.id)) issues.push({ path: path + '.id', message: 'Duplicate node id' });
  seen.add(node.id);
  if (!node.name.trim()) issues.push({ path: path + '.name', message: 'Name cannot be empty' });

  const t = node.transform;
  for (const key of ['x', 'y', 'width', 'height', 'rotation', 'opacity', 'zIndex'] as const) {
    if (!finite(t[key])) issues.push({ path: path + '.transform.' + key, message: 'Expected a finite number' });
  }
  if (t.width < 0 || t.width > MAX_DIMENSION) issues.push({ path: path + '.transform.width', message: 'Width is outside supported bounds' });
  if (t.height < 0 || t.height > MAX_DIMENSION) issues.push({ path: path + '.transform.height', message: 'Height is outside supported bounds' });
  if (t.opacity < 0 || t.opacity > 1) issues.push({ path: path + '.transform.opacity', message: 'Opacity must be between 0 and 1' });

  if (node.fill?.kind === 'solid') checkColor(node.fill.color, path + '.fill.color', issues);
  if (node.type === 'text' && !node.typography.fontFamily.trim()) {
    issues.push({ path: path + '.typography.fontFamily', message: 'Font family cannot be empty' });
  }
  if (node.type === 'container') {
    node.children.forEach((child, index) =>
      checkNode(child, path + '.children[' + index + ']', depth + 1, seen, count, issues),
    );
  }
}
export function validateDesignDocument(input: unknown): DesignValidationIssue[] {
  const issues: DesignValidationIssue[] = [];
  if (!input || typeof input !== 'object') {
    return [{ path: '$', message: 'Expected a design document object' }];
  }
  const doc = input as Partial<DesignDocument>;
  if (doc.schemaVersion !== DESIGN_SCHEMA_VERSION) {
    issues.push({ path: '$.schemaVersion', message: 'Unsupported schema version: ' + String(doc.schemaVersion) });
  }
  if (typeof doc.id !== 'string' || !ID.test(doc.id)) issues.push({ path: '$.id', message: 'Invalid document id' });
  if (typeof doc.name !== 'string' || !doc.name.trim()) issues.push({ path: '$.name', message: 'Document name cannot be empty' });
  if (!doc.viewport || !finite(doc.viewport.width) || !finite(doc.viewport.height) ||
      doc.viewport.width <= 0 || doc.viewport.height <= 0 ||
      doc.viewport.width > MAX_DIMENSION || doc.viewport.height > MAX_DIMENSION) {
    issues.push({ path: '$.viewport', message: 'Viewport dimensions are invalid' });
  }
  if (!Array.isArray(doc.nodes)) issues.push({ path: '$.nodes', message: 'Expected an array of nodes' });
  if (!Array.isArray(doc.assets)) issues.push({ path: '$.assets', message: 'Expected an array of assets' });
  if (Array.isArray(doc.nodes)) {
    const seen = new Set<string>();
    const count = { value: 0 };
    doc.nodes.forEach((node, index) =>
      checkNode(node, '$.nodes[' + index + ']', 0, seen, count, issues),
    );
  }
  return issues;
}
export function assertValidDesignDocument(input: unknown): asserts input is DesignDocument {
  const issues = validateDesignDocument(input);
  if (issues.length) {
    throw new Error('Invalid CleanMyTV design document: ' +
      issues.map(issue => issue.path + ': ' + issue.message).join('; '));
  }
}

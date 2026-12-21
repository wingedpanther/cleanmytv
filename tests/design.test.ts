import { describe, expect, it } from 'vitest';
import { createEmptyDesignDocument, type DesignDocument, type DesignTextNode } from '../src/shared/design/schema';
import { validateDesignDocument } from '../src/shared/design/validate';

function sample(): DesignDocument {
  const document = createEmptyDesignDocument('Test TV');
  const clock: DesignTextNode = {
    id: 'clock-main',
    name: 'Main clock',
    type: 'text',
    visible: true,
    locked: false,
    transform: { x: 80, y: 60, width: 420, height: 100, rotation: 0, opacity: 1, zIndex: 1 },
    text: '21:45',
    typography: {
      fontFamily: 'default',
      fontSize: 72,
      fontWeight: 700,
      color: '#FFFFFF',
      letterSpacing: 0,
      lineHeight: 1,
      textAlign: 'start',
    },
  };
  document.nodes.push(clock);
  return document;
}

describe('CleanMyTV Studio design schema', () => {
  it('creates a valid empty 1080p design document', () => {
    const document = createEmptyDesignDocument();
    expect(document.viewport).toEqual({ width: 1920, height: 1080 });
    expect(validateDesignDocument(document)).toEqual([]);
  });

  it('accepts a text node with logical-pixel geometry', () => {
    expect(validateDesignDocument(sample())).toEqual([]);
  });

  it('rejects duplicate IDs across the document tree', () => {
    const document = sample();
    const duplicate = { ...document.nodes[0], name: 'Duplicate' };
    document.nodes.push(duplicate);
    expect(validateDesignDocument(document).some(issue => issue.message === 'Duplicate id')).toBe(true);
  });

  it('rejects an unsupported schema version', () => {
    const document = { ...sample(), schemaVersion: 99 };
    expect(validateDesignDocument(document).some(issue => issue.path === '$.schemaVersion')).toBe(true);
  });

  it('rejects malformed runtime input without throwing', () => {
    expect(validateDesignDocument({ schemaVersion: 1, nodes: [null] }).length).toBeGreaterThan(0);
    expect(validateDesignDocument({ schemaVersion: 1, nodes: [{ id: 'x', transform: null }] }).length).toBeGreaterThan(0);
  });

  it('validates gradient stops and referenced assets', () => {
    const document = sample();
    document.background = { kind: 'linear-gradient', angle: 90, stops: [{ offset: 0, color: '#000000' }] };
    const image = {
      id: 'wallpaper', name: 'Wallpaper', type: 'image' as const, visible: true, locked: false,
      transform: { x: 0, y: 0, width: 100, height: 100, rotation: 0, opacity: 1, zIndex: 2 },
      assetId: 'missing-asset', contentMode: 'fill' as const,
    };
    document.nodes.push(image);
    const issues = validateDesignDocument(document);
    expect(issues.some(issue => issue.path === '$.background.stops')).toBe(true);
    expect(issues.some(issue => issue.message.includes('Missing asset'))).toBe(true);
  });

  it('validates nested node trees and their shared IDs', () => {
    const document = sample();
    const frame = {
      id: 'frame', name: 'Frame', type: 'container' as const, visible: true, locked: false,
      transform: { x: 0, y: 0, width: 500, height: 300, rotation: 0, opacity: 1, zIndex: 0 },
      children: [{ ...document.nodes[0], id: 'clock-main' }],
      clipContent: false, layout: 'free' as const, gap: 0,
    };
    document.nodes.push(frame);
    expect(validateDesignDocument(document).some(issue => issue.message === 'Duplicate id')).toBe(true);
  });

  it('rejects invalid opacity and malformed solid colors', () => {
    const document = sample();
    document.nodes[0].transform.opacity = 1.5;
    document.nodes[0].fill = { kind: 'solid', color: 'not-a-color' };
    const issues = validateDesignDocument(document);
    expect(issues.some(issue => issue.path.endsWith('.opacity'))).toBe(true);
    expect(issues.some(issue => issue.path.endsWith('.fill.color'))).toBe(true);
  });
});

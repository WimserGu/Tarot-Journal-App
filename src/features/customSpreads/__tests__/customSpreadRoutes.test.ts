import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../../../..');
const management = readFileSync(resolve(root, 'app/draw/custom/index.tsx'), 'utf8');
const drawRoute = readFileSync(resolve(root, 'app/draw/custom/[spreadId]/draw.tsx'), 'utf8');
const drawScreen = readFileSync(resolve(root, 'app/draw/index.tsx'), 'utf8');
const readingRoute = readFileSync(resolve(root, 'app/readings/new.tsx'), 'utf8');
const tableEditor = readFileSync(
  resolve(root, 'src/features/customSpreads/components/CustomSpreadTableEditor.tsx'),
  'utf8',
);
const spreadCard = readFileSync(
  resolve(root, 'src/features/customSpreads/components/CustomSpreadCard.tsx'),
  'utf8',
);

describe('custom spread routes', () => {
  it('exposes management, edit, delete, limit, and draw actions', () => {
    expect(management).toContain("t('draw.customList.create')");
    expect(management).toContain("t('draw.customList.limitReached')");
    expect(management).toContain('customSpreadRepository.delete');
    expect(management).toContain("pathname: '/draw/custom/[spreadId]/draw'");
  });

  it('reuses the existing DrawScreen instead of creating a second draw engine', () => {
    expect(drawRoute).toContain("import { DrawScreen } from '../../index'");
    expect(drawRoute).toContain('initialMode="custom"');
    expect(drawScreen).toContain('customSpreadSnapshot(customSpread)');
    expect(drawScreen).toContain('createHiddenDeck(availableCards)');
    expect(drawScreen).toContain('customSpreadInitialPlacement(');
  });

  it('passes the source id and immutable snapshot into Reading creation', () => {
    expect(readingRoute).toContain('custom_spread_id: drawSession.configuration.customSpreadId');
    expect(readingRoute).toContain(
      'custom_spread_snapshot: drawSession.configuration.customSpreadSnapshot',
    );
  });

  it('keeps placement dragging stable without rendering alignment crosshairs', () => {
    expect(tableEditor).toContain('onDragEnd={(placement) =>');
    expect(tableEditor).toContain('onInteractionActiveChange?.(true)');
    expect(tableEditor).toContain('onInteractionActiveChange?.(false)');
    expect(tableEditor).not.toContain('onDragMove=');
    expect(tableEditor).not.toContain('horizontalGuide');
    expect(tableEditor).not.toContain('verticalGuide');
  });

  it('uses compact tappable cards with swipe-only edit and delete actions', () => {
    expect(spreadCard).toContain('PanResponder.create');
    expect(spreadCard).toContain('if (Date.now() < suppressPressUntil.current) return;');
    expect(spreadCard).toContain('onDraw();');
    expect(spreadCard).toContain('CustomSpreadThumbnail compact height={82}');
    expect(spreadCard).toContain('(expanded || swiping) && !closingSwipe ?');
    expect(spreadCard).toContain('onSwipeActiveChange?.(true)');
    expect(spreadCard).toContain('setSwiping(false);');
    expect(spreadCard).not.toContain('MoonButton');
    expect(management).toContain('scrollEnabled={!cardSwipeActive}');
    expect(management).toContain('directionalLockEnabled');
    expect(management).toContain("t('draw.customList.subtitle')");
    expect(management).toContain("setFeedback(t('draw.customList.deleted'))");
    expect(management).toContain('setTimeout(() => setFeedback(null), 2200)');
  });
});

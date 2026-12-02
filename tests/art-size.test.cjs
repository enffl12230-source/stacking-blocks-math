const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../dist/art.js'), 'utf8');

function workshop() {
  const eventTarget = {addEventListener() {}};
  const history = [];
  const context = vm.createContext({
    document: {querySelector: () => eventTarget}, window: eventTarget,
    artSize: 0.75, ownsTool: () => true, saveUndo: () => history.push(1), tell() {}
  });
  const model = vm.runInContext(source +
    '\n;({artBlocks, resizeArt, artViewBox, blockPosition, blockSize, faceNeighbors, dropLocation, withoutMovingBlock})', context);
  return {...model, history};
}

test('choosing a smaller size edits one block without zooming, adding a block or repeating undo', () => {
  const art = workshop();
  const first = {id: 1, col: 0, row: 0, level: 0, color: 'wood'};
  const next = {id: 2, col: 1, row: 0, level: 0, color: 'green'};
  art.artBlocks.push(first, next);
  const originalView = art.artViewBox();

  art.resizeArt(first);
  art.resizeArt(first);
  art.resizeArt(null);

  assert.equal(art.artBlocks.length, 2);
  assert.equal(art.blockSize(first), 0.75);
  assert.equal(art.blockSize(next), 1);
  assert.equal(next.color, 'green');
  assert.equal(art.artViewBox(), originalView);
  assert.equal(art.history.length, 1);
  assert.ok(art.faceNeighbors(first, next));
});

test('a regular block fits on a small support beside a taller neighbor', () => {
  const art = workshop();
  const base = {id: 1, col: 0, row: 0, level: 0};
  art.artBlocks.push(base, {id: 2, col: 1, row: 0, level: 0});
  art.resizeArt(base);
  const above = art.dropLocation(null, art.artBlocks, base, 'top');
  assert.ok(above);
  assert.equal(above.level, 1);
  assert.ok(art.faceNeighbors(base, above));
  assert.equal(art.blockPosition(above)[1] - 0.5, 0.75);
});

test('removing one support keeps a wide block resting on its other support', () => {
  const art = workshop();
  const left = {id: 1, col: 0, row: 0, level: 0, scale: 0.75, position: [0, 0.375, 0]};
  const right = {...left, id: 2, col: 1, position: [0.75, 0.375, 0]};
  const wide = {id: 3, col: 0, row: 0, level: 1, scale: 1.3, position: [0, 1.4, 0]};
  art.artBlocks.push(left, right, wide);
  const remaining = art.withoutMovingBlock(left);
  assert.equal(remaining.length, 2);
  assert.ok(art.faceNeighbors(remaining[0], remaining[1]));
  assert.equal(art.blockPosition(remaining[1])[1], 1.4);
});

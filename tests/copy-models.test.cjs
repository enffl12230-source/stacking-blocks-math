const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = readFileSync(path.join(__dirname, '../dist/challenges.js'), 'utf8');
function openGame(localStorage) {
  const context = vm.createContext({
    localStorage, state:{copy:{}}, boardCameras:{copy:{}}, cameraPresets:{home:{}},
    emptyBoard: () => Array.from({length:16}, () => [])
  });
  vm.runInContext(source, context);
  return () => JSON.parse(vm.runInContext(
    'newCopySet(); JSON.stringify(models.map(m => ({...m, key:challengeKey(m.answer)})))', context
  ));
}

test('each round draws four buildable models and deals all 16 before repeating', () => {
  const data = new Map();
  const storage = {getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,v)};
  const previous = [], seen = new Set();
  for (let round = 0; round < 12; round++) {
    if (round % 4 === 0) seen.clear();
    const models = openGame(storage)();
    assert.equal(models.length, 4);
    let lastCount = 0;
    for (const [i, {answer, key}] of models.entries()) {
      assert.notEqual(key, previous[i]);
      previous[i] = key;
      assert.ok(!seen.has(key));
      seen.add(key);
      assert.equal(new Set(answer.map(([cell]) => cell)).size, answer.length);
      assert.ok(answer.every(([cell,h]) => Number.isInteger(cell) && cell >= 0 && cell < 16 &&
        Number.isInteger(h) && h >= 1 && h <= 3));
      const count = answer.reduce((sum, [,h]) => sum+h, 0);
      assert.ok(count >= lastCount && count <= 7);
      lastCount = count;
    }
  }
  assert.equal(seen.size, 16);
  // Legacy earns use these exact layout keys, independent of model name or stage.
  for (const old of ['9-2.13-1','8-1.9-2.10-3','4-2.8-2.9-1.10-1','5-1.8-1.9-3.10-1.13-1']) {
    assert.ok(seen.has(old));
  }
});

test('another round still deals different shapes when browser storage is unavailable', () => {
  const draw = openGame({getItem(){throw Error();}, setItem(){throw Error();}});
  const first = draw(), second = draw();
  assert.ok(second.every((model,i) => model.key !== first[i].key));
});

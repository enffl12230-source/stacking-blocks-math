const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dist = path.join(__dirname, '../dist');
const rabbit = fs.readFileSync(path.join(dist, 'rabbit.js'), 'utf8');
const challenges = fs.readFileSync(path.join(dist, 'challenges.js'), 'utf8');

function readClue(text, start) {
  const cells = new Map();
  for (const line of text.split('\n')) {
    if (line === '깃발 칸에 나무 한 개를 놓아요.') cells.set(start, 1);
    else if (line === '깃발 칸에 나무 두 개를 쌓아요.') cells.set(start, 2);
    else if (line === '그 위에 한 개 더 쌓아요.') cells.set(start, cells.get(start) + 1);
    else {
      const direction = line.match(/^깃발 바로 (왼쪽|오른쪽|앞|뒤) 칸에 한 개를 놓아요\.$/);
      assert.ok(direction, line);
      const [dx, dy] = {왼쪽:[-1, 0], 오른쪽:[1, 0], 앞:[0, 1], 뒤:[0, -1]}[direction[1]];
      const col = start % 4 + dx, row = Math.floor(start / 4) + dy;
      assert.ok(col >= 0 && col < 4 && row >= 0 && row < 4);
      cells.set(row * 4 + col, 1);
    }
  }
  return [...cells];
}

test('five island clues build exactly the graded shape and deal fresh boards across visits', () => {
  const key = 'block-festival-recent-islands';
  const storage = new Map([[key, JSON.stringify([['old-board', '0-1'], [], [], [], ['obsolete']])]]);
  const localStorage = {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)};
  const layouts = Array.from({length:5}, () => new Set());
  let previous = ['0-1'];
  for (let visit = 0; visit < 80; visit++) {
    const context = {size:4, localStorage, document:{querySelector: () => ({addEventListener() {}})}};
    const set = vm.runInNewContext(rabbit + '\n' + challenges + '\nnewQuestSet(); JSON.stringify(questions)', context);
    const questions = JSON.parse(set);
    assert.equal(questions.length, 5);
    for (const [level, question] of questions.entries()) {
      const {answer, text, start, key: layout} = question;
      assert.deepEqual(readClue(text, start), answer);
      assert.equal(answer.reduce((total, [,h]) => total + h, 0), [1,2,2,3,4][level]);
      assert.equal(answer.length, [1,1,2,2,3][level]);
      assert.ok(answer.every(([,h]) => h === 1 || h === 2));
      assert.notEqual(layout, previous[level]);
      layouts[level].add(layout);
    }
    previous = questions.map(q => q.key);
  }
  assert.deepEqual(layouts.map(group => group.size), [16,16,12,24,36]);
});

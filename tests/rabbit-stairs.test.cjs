const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../dist/rabbit.js'), 'utf8');
const moves = {왼쪽:[-1,0], 오른쪽:[1,0], 앞:[0,1], 뒤:[0,-1]};

test('each rabbit clue can be solved from its starter using one or two more blocks', () => {
  const storage = new Map();
  let previous = [];
  for (let visit = 0; visit < 24; visit++) {
    const practice = {};
    const context = vm.createContext({
      size:4, state:{practice}, practiceDelivered:false,
      emptyBoard:() => Array.from({length:16}, () => []),
      localStorage:{getItem:k => storage.get(k), setItem:(k,v) => storage.set(k,v)},
      document:{querySelector:() => ({addEventListener() {}})}
    });
    const run = code => vm.runInContext(code, context);
    run(source + '\nnewRabbitSet()');
    const paths = JSON.parse(run('JSON.stringify(rabbitSet)'));
    for (const [round, route] of paths.entries()) {
      assert.notDeepEqual(route, previous[round]);
      run('rabbitRound='+round+'; startRabbitRound()');
      const stacks = practice.stacks, start = route[0], clue = run('rabbitClue()');
      assert.equal(stacks.flat().length, 1);
      assert.equal(stacks[start].length, 1);
      assert.ok(run('rabbitHint()'));
      if (round === 0) {
        assert.match(clue, /나무 위에 한 개 더/);
        stacks[start].push('wood');
      } else {
        const word = clue.match(/바로 (왼쪽|오른쪽|앞|뒤) 칸에 한 개/)[1];
        const [dx,dy] = moves[word];
        const col = start % 4 + dx, row = Math.floor(start / 4) + dy;
        assert.ok(col >= 0 && col < 4 && row >= 0 && row < 4);
        const next = row * 4 + col;
        assert.equal(route[1], next);
        stacks[next].push('wood');
        if (round === 1) assert.equal(dy, 0);
        if (round === 2) {
          assert.equal(clue.split('\n')[1], '방금 놓은 나무 위에 한 개 더 쌓아 줘.');
          assert.match(run('rabbitHint()'), /자리는 맞았어/);
          stacks[next].push('wood');
        }
      }
      assert.equal(stacks.flat().length, round === 2 ? 3 : 2);
      assert.equal(run('rabbitHint()'), '');
      stacks.find(tower => !tower.length).push('wood');
      assert.match(run('rabbitHint()'), /다른 칸/);
    }
    previous = paths;
  }
});

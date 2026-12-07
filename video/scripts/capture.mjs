// Export the game's own vector drawings and pixel art at deterministic lesson states.
import {mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {ensureBrowser} from '@remotion/renderer';
import QRCode from 'qrcode';

const output = new URL('../public/', import.meta.url);
await mkdir(output, {recursive: true});
const browserInfo = await ensureBrowser({});
const browser = await chromium.launch({executablePath: browserInfo.path, headless: true});
try {
  const page = await browser.newPage({viewport: {width: 1100, height: 800}, reducedMotion: 'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const app = new URL('../../dist/index.html', import.meta.url).href;
  await page.goto(app);
  await page.waitForFunction(() => document.querySelector('#concept-picture polygon'));
  const art = {};
  const go = async name => {
    await page.evaluate(name => {location.hash = name;}, name);
    await page.waitForFunction(name => active === name, name);
  };
  async function drawing(selector) {
    return page.locator(selector).evaluate(el => {
      const copy = el.cloneNode(true);
      for (const node of copy.querySelectorAll('*')) {
        for (const attr of [...node.attributes]) {
          if (/^(data-|aria-|tabindex|role|class|pointer-events)/.test(attr.name)) node.removeAttribute(attr.name);
          if (['points','d','transform','x','y'].includes(attr.name)) {
            node.setAttribute(attr.name, attr.value.replace(/-?\d*\.\d{3,}/g, n => String(Number(Number(n).toFixed(2)))));
          }
        }
      }
      return copy.innerHTML;
    });
  }
  await page.locator('[data-topic="layers"]').click();
  art.layers = [await drawing('#concept-picture')];
  await page.locator('[data-example="add"]').click();
  art.layers.push(await drawing('#concept-picture'));

  await go('practice');
  await page.evaluate(() => {
    rabbitSet = [[5], [9,10], [9,10]];
    rabbitRound = 2;
    startRabbitRound();
    updateBoard();
  });
  art.steps = [await drawing('#board')];
  for (const index of [10, 10]) {
    await page.evaluate(i => changeStack(i), index);
    art.steps.push(await drawing('#board'));
  }
  await page.locator('#mission-action').click();
  art.steps.push(await drawing('#board'));
  await page.locator('[data-hop="오른쪽"]').click();
  art.steps.push(await drawing('#board'));
  await go('quiz');
  await page.locator('#quest-start').click();
  await page.evaluate(() => {drawQuestMap();});
  for (const name of ['map','rabbit','chest']) {
    const data = await page.locator('#quest-'+name).evaluate(canvas => canvas.toDataURL('image/png').split(',')[1]);
    await writeFile(new URL('quest-'+name+'.png',output), Buffer.from(data,'base64'));
  }
  await go('copy');
  await page.evaluate(() => {
    models[0] = [...modelPools[2].values()].find(model => model.name === '세 칸 계단');
    resetCopyBoard();
    updateBoard();
  });
  art.example = await drawing('#model-board');
  art.copy = [await drawing('#board')];
  for (const i of [8,9,10,9,10,10]) {
    await page.evaluate(i => changeStack(i),i);
    art.copy.push(await drawing('#board'));
  }
  // Both boards in the app use this same camera. Capture only one copy per angle.
  art.turn = [];
  for (let i=0; i<=32; i++) {
    await page.evaluate(i => {
      const t = (1-Math.cos(Math.PI*i/32))/2;
      camera.yaw = Math.PI/4 - t*1.85;
      camera.pitch = Math.PI/6 + Math.sin(t*Math.PI)*.17;
      drawBlockBoard();
    },i);
    art.turn.push(await drawing('#model-board'));
  }
  await go('art');
  await page.evaluate(() => {
    setArtSpinning(true);
    camera.yaw = .34;
    camera.pitch = .22;
  });
  const robot = [
    [-1,0,'blue'],[1,0,'blue'], [-1,1,'wood'],[1,1,'wood'],
    [-1,2,'yellow'],[0,2,'yellow'],[1,2,'yellow'],[-2,2,'green'],[2,2,'green'],
    [-1,3,'wood'],[0,3,'red'],[1,3,'wood'], [0,4,'blue'],
  ];
  art.robot = [];
  for (const [count,color,scene,bubble] of [
    [4,false,'plain',''], [9,false,'plain',''], [13,false,'plain',''],
    [13,true,'plain',''], [13,true,'forest',''], [13,true,'forest','안녕, 친구야!'],
  ]) {
    await page.evaluate(({blocks,color,scene,bubble}) => {
      artBlocks.splice(0, artBlocks.length, ...blocks.map(([col,level,paint],i) => ({
        id:i+1,col,level,row:0,color:color?paint:'wood'
      })));
      Object.assign(artStyle,{background:scene,bubble,bubbleX:318,bubbleY:26});
      updateBoard();
    }, {blocks:robot.slice(0,count),color,scene,bubble});
    art.robot.push(await drawing('#board'));
  }
  if (errors.length) throw Error(errors.join('\n'));
  await mkdir(new URL('../src/',import.meta.url),{recursive:true});
  await writeFile(new URL('../src/drawings.json',import.meta.url),JSON.stringify(art));
  await QRCode.toFile(fileURLToPath(new URL('playground-qr.png',output)),
    'https://stacking-blocks-math-class.russetgazelle.chatgpt.site/',
    {width:430,margin:4,errorCorrectionLevel:'M',color:{dark:'#193b36',light:'#ffffff'}});
} finally {
  await browser.close();
}

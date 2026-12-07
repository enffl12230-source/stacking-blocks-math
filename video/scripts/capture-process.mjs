// Revisit two stored Git revisions in a private browser context, leaving the working tree intact.
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ensureBrowser} from '@remotion/renderer';
import {chromium} from 'playwright-core';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=join(root,'video','public','process');
mkdirSync(output,{recursive:true});
function revision(rev){
  const dir=join(root,'video','.cache','process-history',rev);
  const names=execFileSync('git',['ls-tree','-r','--name-only',rev,'dist'],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/);
  for(const name of names){
    const target=join(dir,name);
    mkdirSync(dirname(target),{recursive:true});
    writeFileSync(target,execFileSync('git',['show',rev+':'+name],{cwd:root}));
  }
  return join(dir,'dist','index.html');
}
const oldCount=revision('d614aca'), oldRabbit=revision('f68a39c');
const browser=await chromium.launch({executablePath:(await ensureBrowser()).path,headless:true});
try{
  const page=await browser.newPage({viewport:{width:1060,height:800},deviceScaleFactor:1.5,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const original=join(root,'dist','original.html'), current=join(root,'dist','index.html');
  async function open(file,hash=''){
    await page.goto(pathToFileURL(file).href+(hash?'#'+hash:''));
    await page.evaluate(()=>document.fonts.ready);
  }
  const shot=async(selector,name)=>page.locator(selector).first().screenshot({path:join(output,name+'.png'),animations:'disabled'});
  const click=async selector=>page.locator(selector).first().click();
  await open(original);
  for(const i of [9,10,10])await page.locator('[data-grid="build"] button').nth(i).click();
  await shot('#scene-build','original-blocks');
  await shot('[data-grid="build"]','original-grid');
  await click('[data-view="art"]');
  await page.locator('[data-grid="art"] button').nth(9).click();
  await page.locator('[data-grid="art"] button').nth(10).click();
  await shot('#scene-art','original-art');
  await shot('[data-grid="art"]','original-art-grid');
  for(const [index,file] of [oldCount,current].entries()){
    await open(file,'concepts');
    await click('[data-topic="layers"]');
    await click('[data-example="add"]');
    await shot('#concept-picture',index?'count-current':'count-old');
    if(!index){await shot('#concept-reading','count-given');continue;}
    await shot('#layer-quiz','count-empty');
    await page.locator('#layer-answer').fill('3');
    await click('#layer-quiz button');
    if(!/맞아요/.test(await page.locator('#layer-response').innerText()))throw Error('Counting answer did not pass');
    await shot('#layer-quiz','count-checked');
  }
  await open(oldRabbit,'practice');
  await page.evaluate(()=>{rabbitSet=[[9],[9,10],[9,10,6]];rabbitRound=0;resetRabbitAnswer();updateBoard();});
  await shot('#board','rabbit-old');
  await open(current,'practice');
  await page.evaluate(()=>{rabbitSet=[[9],[9,10],[9,10]];rabbitRound=1;startRabbitRound();updateBoard();});
  await shot('#board','rabbit-start');
  await page.locator('#board [data-cell="10"][tabindex="0"]').press('Enter');
  await click('#mission-action');
  if(!(await page.locator('#rabbit-feedback').innerText()).includes('맞았어'))throw Error('Rabbit placement did not pass');
  await shot('#board','rabbit-checked');
  await open(current,'copy');
  await page.evaluate(()=>{for(const i of [9,10,10])changeStack(i);});
  const board=page.locator('#board');
  await board.scrollIntoViewIfNeeded();
  await shot('.board-stage','orbit-home');
  const box=await board.boundingBox();
  const x=box.x+box.width*.55,y=box.y+box.height*.51;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+box.width*.19,y+box.height*.045,{steps:12});
  await page.mouse.up();
  if(await page.locator('#camera-name').innerText()!=='자유 회전')throw Error('Drag did not rotate board');
  await shot('.board-stage','orbit-turn');
  await click('[data-camera="right"]');
  await shot('.board-stage','orbit-side');
  await open(current,'art');
  await board.scrollIntoViewIfNeeded();
  async function svgClick(selector,fx,fy){
    const point=await page.locator(selector).first().evaluate((el,[x,y])=>{
      const box=el.getBBox();
      const at=new DOMPoint(box.x+x*box.width,box.y+y*box.height).matrixTransform(el.getScreenCTM());
      return [at.x,at.y];
    },[fx,fy]);
    await page.mouse.click(...point);
  }
  const firstPoint=await board.evaluate(el=>{const at=new DOMPoint(280,210).matrixTransform(el.getScreenCTM());return [at.x,at.y]});
  await page.mouse.click(...firstPoint);
  await shot('#board','art-one');
  await svgClick('#board [data-art-face="right"]',.5,.5);
  const positions=await page.evaluate(()=>artBlocks.map(b=>[b.col,b.row,b.level]));
  if(positions.length!==2||positions[0][2]!==positions[1][2])throw Error('Side tap did not place a neighbor');
  await shot('#board','art-side');
  await svgClick('#board [data-art-face="top"]',.5,.5);
  if(!await page.evaluate(()=>artBlocks.length===3&&artBlocks.some(b=>b.level===1)))throw Error('Top tap did not stack a block');
  await shot('#board','art-top');
  if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}

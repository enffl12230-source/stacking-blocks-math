'use strict';

const levelNames=['깃발에 한 개','위에 한 개 더','옆에 나란히','앞과 뒤','깃발 둘레에 쌓기'];
let questions=[], usedQuestHint=false;
const drawHistory=new Map();

function challengeKey(answer){
  return [...answer].sort((a,b)=>a[0]-b[0]).map(([cell,h])=>cell+'-'+h).join('.');
}
function pick(items){return items[Math.floor(Math.random()*items.length)];}
function drawFreshLayouts(pools,storageKey){
  let recentBoards=drawHistory.get(storageKey) ?? [];
  try {
    const stored=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(stored))recentBoards=stored;
  } catch { /* Use this visit's history. */ }
  const selected=pools.map((pool,i)=>{
    const saved=Array.isArray(recentBoards[i]) ? recentBoards[i] : [];
    const history=[...new Set(saved.filter(key=>pool.has(key)))];
    let fresh=[...pool.keys()].filter(key=>!history.includes(key));
    if(!fresh.length){
      const last=history.at(-1);
      history.length=0;
      fresh=[...pool.keys()].filter(key=>key!==last);
    }
    const key=pick(fresh);
    recentBoards[i]=[...history,key];
    return pool.get(key);
  });
  drawHistory.set(storageKey,recentBoards);
  try {localStorage.setItem(storageKey,JSON.stringify(recentBoards));} catch {}
  return selected;
}
function newQuestSet(){
  const pools=levelNames.map(()=>new Map());
  const one='깃발 칸에 나무 한 개를 놓아요.', two='깃발 칸에 나무 두 개를 쌓아요.';
  function add(level,answer,steps){
    const key=challengeKey(answer);
    // A pair of equal blocks can use either end as its flag, with the same reward key.
    if(!pools[level].has(key))pools[level].set(key,[]);
    pools[level].get(key).push({key,answer,start:answer[0][0],text:steps.join('\n')});
  }
  for(let start=0;start<size*size;start++){
    const col=start%size,row=Math.floor(start/size);
    add(0,[[start,1]],[one]);
    add(1,[[start,2]],[one,'그 위에 한 개 더 쌓아요.']);
    const sides=[],ends=[];
    for(const [dx,dy,word] of rabbitMoves){
      if(col+dx<0 || col+dx>=size || row+dy<0 || row+dy>=size)continue;
      const cell=start+dx+dy*size;
      const step='깃발 바로 '+word+' 칸에 한 개를 놓아요.';
      if(dx){
        sides.push({cell,step});
        add(2,[[start,1],[cell,1]],[one,step]);
      }else{
        ends.push({cell,step});
        add(3,[[start,2],[cell,1]],[two,step]);
      }
    }
    for(const side of sides)for(const end of ends){
      add(4,[[start,2],[side.cell,1],[end.cell,1]],[two,side.step,end.step]);
    }
  }
  questions=drawFreshLayouts(pools,'block-festival-recent-islands').map(pick);
}
function resetQuestBoard(){
  Object.assign(state.quiz,{stacks:emptyBoard(),history:[],mode:'add',message:''});
  Object.assign(boardCameras.quiz,cameraPresets.home,{preset:'home'});
}
function resetQuest(started){
  newQuestSet();
  questStarted=started;questionIndex=0;solved=false;chestOpened=false;
  usedQuestHint=false;questHintCell=null;lastMapState='';
  resetQuestBoard();
}

const modelPools=[
  [
    {name:'작은 의자',answer:[[9,2],[13,1]]},
    {name:'나란한 두 칸',answer:[[9,1],[10,1]]},
    {name:'두 층 탑',answer:[[6,2]]},
    {name:'꺾인 길',answer:[[5,1],[9,1],[10,1]]}
  ],
  [
    {name:'쌍둥이 탑',answer:[[9,2],[10,2]]},
    {name:'네모 마당',answer:[[5,1],[6,1],[9,1],[10,1]]},
    {name:'작은 기차',answer:[[8,2],[9,1],[10,1]]},
    {name:'두 기둥 사이',answer:[[8,2],[9,1],[10,2]]}
  ],
  [
    {name:'세 칸 계단',answer:[[8,1],[9,2],[10,3]]},
    {name:'모퉁이 소파',answer:[[4,2],[8,2],[9,1],[10,1]]},
    {name:'십자 길',answer:[[5,1],[8,1],[9,1],[10,1],[13,1]]},
    {name:'넓은 계단',answer:[[5,2],[6,2],[9,1],[10,1]]}
  ],
  [
    {name:'가운데 망루',answer:[[5,1],[8,1],[9,3],[10,1],[13,1]]},
    {name:'작은 울타리',answer:[[4,2],[6,2],[8,1],[9,1],[10,1]]},
    {name:'지그재그 계단',answer:[[4,1],[5,1],[9,2],[10,3]]},
    {name:'작은 집',answer:[[5,2],[6,1],[9,3],[10,1]]}
  ]
].map(group=>new Map(group.map(model=>[challengeKey(model.answer),model])));
let models=[],modelIndex=0,modelMatched=false;
function resetCopyBoard(){
  Object.assign(state.copy,{stacks:emptyBoard(),history:[],mode:'add',message:''});
  modelMatched=false;
  Object.assign(boardCameras.copy,cameraPresets.home,{preset:'home'});
}
function newCopySet(){
  models=drawFreshLayouts(modelPools,'block-festival-recent-copy');
  modelIndex=0;
  resetCopyBoard();
}
function copyModel(){
  const stacks=emptyBoard();
  for(const [cell,h] of models[modelIndex].answer)stacks[cell]=Array(h).fill('wood');
  return stacks;
}
function renderCopy(title,body,action){
  const model=models[modelIndex];
  title.textContent=(modelIndex+1)+' / '+models.length+' · '+model.name;
  body.textContent=modelMatched?'두 모양이 꼭 같아요!': '예시와 같은 칸에, 같은 높이로 쌓아 보세요. 어느 판이든 끌면 함께 돌아가요.';
  action.hidden=false;
  action.textContent=modelMatched?(modelIndex===models.length-1?'새 문제로 다시 놀기':'다음 모양'):'두 모양 비교하기';
  document.querySelector('#model-board').setAttribute('aria-label',model.name+'. '+model.answer.map(([i,h])=>positionName(i)+' '+h+'층').join(', '));
}
function handleCopy(){
  if(modelMatched){
    if(modelIndex===models.length-1)newCopySet();
    else {modelIndex++;resetCopyBoard();}
    tell('새 예시의 바닥부터 살펴봐요.');updateBoard();return;
  }
  const target=copyModel(),built=state.copy.stacks;
  modelMatched=built.every((tower,i)=>tower.length===target[i].length);
  if(modelMatched){
    const earned=claimPuzzleCredit('copy/'+challengeKey(models[modelIndex].answer));
    tell(earned ? '맞았어요! 별빛 크레딧 1개를 받았어요.' : '맞았어요! 이 모양의 크레딧은 이미 받았어요.');
    updateBoard();
    if(modelIndex===models.length-1)showReward('copy');
  } else {
    const misplaced=built.some((tower,i)=>Boolean(tower.length)!==Boolean(target[i].length));
    const feedback=misplaced?'두 판을 위에서 보고, 나무가 놓인 칸을 비교해 봐요.':'놓인 자리는 같아요! 각 탑이 몇 층인지 다시 세어 봐요.';
    document.querySelector('#mission-text').textContent=feedback;tell(feedback);
  }
}

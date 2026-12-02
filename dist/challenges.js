'use strict';

const levelNames=['첫 자리 찾기','이웃한 두 탑','나란한 세 탑','꺾이는 길','가운데 탑과 네 이웃'];
let questions=[], usedQuestHint=false;
let recentBoards=[];

function challengeKey(answer){
  return [...answer].sort((a,b)=>a[0]-b[0]).map(([cell,h])=>cell+'-'+h).join('.');
}
function newQuestSet(){
  const pools=levelNames.map(()=>new Map());
  const hints=['‘내 앞’을 찾고, 어느 줄인지 먼저 살펴봐요.','첫 탑에서 손가락을 한 칸 움직여 봐요.',
    '첫 탑부터 세 탑을 차례로 짚어 봐요.','꺾이는 곳에서 다음 방향을 다시 읽어 봐요.',
    '가운데 탑을 먼저 짓고, 그 탑에서 네 이웃을 하나씩 찾아봐요.'];
  function add(level,cells,heights,text){
    const answer=cells.map((cell,i)=>[cell,heights[i]]), key=challengeKey(answer);
    pools[level].set(key,{key,answer,text,hint:hints[level]});
  }
  function step(cell,dx,dy){
    if(cell<0)return -1;
    const col=cell%size+dx,row=Math.floor(cell/size)+dy;
    return col>=0 && col<size && row>=0 && row<size ? row*size+col : -1;
  }
  for(let a=0;a<size*size;a++){
    const start=positionName(a)+'에 ';
    add(0,[a],[1],start+'나무 한 개를 놓아요.');
    for(const [dx,dy,word] of rabbitMoves){
      const b=step(a,dx,dy);
      if(b<0)continue;
      const dir=hopPhrase(word);
      add(1,[a,b],[1,2],start+'한 개를 놓아요. 그 자리에서 '+dir+' 한 칸 가서 두 층을 쌓아요.');
      const c=step(b,dx,dy);
      if(c>=0){
        for(const heights of [[1,2,3],[3,2,1],[2,1,2]]){
          add(2,[a,b,c],heights,start+'첫 탑을 만들어요. '+dir+' 한 칸씩 옮겨 가며 세 탑을 만들어요. 처음부터 '+heights.join('층, ')+'층이에요.');
        }
      }
      for(const sign of [-1,1]){
        const tx=dy*sign,ty=dx*sign,corner=step(b,tx,ty),end=step(corner,tx,ty);
        if(end<0)continue;
        const turn=hopPhrase(hopWord(b,corner));
        for(const h of [1,2]){
          add(3,[a,b,corner,end],[h,h+1,h,2],start+h+'층을 쌓아요. '+dir+' 한 칸 가서 한 층 더 높게 쌓아요. 거기서 '+turn+' 한 칸 가서 첫 탑과 같은 높이로 쌓아요. 같은 쪽으로 한 칸 더 가서 두 층을 쌓아요.');
        }
      }
    }
    const neighbors=rabbitMoves.map(([dx,dy])=>step(a,dx,dy));
    if(neighbors.includes(-1))continue;
    for(let high=0;high<4;high++){
      for(let low=0;low<4;low++){
        if(low===high)continue;
        const heights=neighbors.map((_,i)=>i===high?3:i===low?1:2);
        add(4,[a,...neighbors],[2,...heights],start+'가운데 탑을 두 층으로 쌓아요. 그 탑의 '+rabbitMoves[high][2]+'에는 한 층 더 높게, '+rabbitMoves[low][2]+'에는 한 층 더 낮게 쌓아요. 남은 두 이웃 칸에는 가운데 탑과 같은 높이로 쌓아요.');
      }
    }
  }
  const storageKey='block-festival-recent-islands';
  try {
    const stored=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(stored))recentBoards=stored;
  } catch { /* Use this visit's history. */ }
  questions=pools.map((pool,i)=>{
    const history=Array.isArray(recentBoards[i])?recentBoards[i]:[];
    const recent=history.length>=pool.size ? [] : history;
    const excluded=recent.length ? recent : history.slice(-1);
    const fresh=[...pool.values()].filter(problem=>!excluded.includes(problem.key));
    const chosen=fresh[Math.floor(Math.random()*fresh.length)];
    recentBoards[i]=[...recent,chosen.key];
    return chosen;
  });
  try {localStorage.setItem(storageKey,JSON.stringify(recentBoards));} catch {}
}
function resetQuest(started){
  newQuestSet();
  questStarted=started;questionIndex=0;solved=false;chestOpened=false;
  usedQuestHint=false;questHintCell=null;lastMapState='';
  Object.assign(state.quiz,{stacks:emptyBoard(),history:[],mode:'add',message:''});
  Object.assign(boardCameras.quiz,cameraPresets.home,{preset:'home'});
}

const models=[
  {name:'작은 의자',answer:[[9,2],[13,1]]},
  {name:'세 칸 계단',answer:[[8,1],[9,2],[10,3]]},
  {name:'모퉁이 소파',answer:[[4,2],[8,2],[9,1],[10,1]]},
  {name:'가운데 망루',answer:[[5,1],[8,1],[9,3],[10,1],[13,1]]}
];
let modelIndex=0,modelMatched=false;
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
  action.textContent=modelMatched?(modelIndex===models.length-1?'처음부터 다시 만들기':'다음 모양'):'두 모양 비교하기';
  document.querySelector('#model-board').setAttribute('aria-label',model.name+'. '+model.answer.map(([i,h])=>positionName(i)+' '+h+'층').join(', '));
}
function handleCopy(){
  if(modelMatched){
    modelIndex=(modelIndex+1)%models.length;
    Object.assign(state.copy,{stacks:emptyBoard(),history:[],mode:'add',message:''});
    modelMatched=false;
    Object.assign(camera,cameraPresets.home,{preset:'home'});
    tell('새 예시의 바닥부터 살펴봐요.');updateBoard();return;
  }
  const target=copyModel(),built=state.copy.stacks;
  modelMatched=built.every((tower,i)=>tower.length===target[i].length);
  if(modelMatched){
    tell('맞았어요! 쌓은 자리와 층수가 모두 같아요.');
    updateBoard();
    if(modelIndex===models.length-1)showReward('copy');
  } else {
    const misplaced=built.some((tower,i)=>Boolean(tower.length)!==Boolean(target[i].length));
    const feedback=misplaced?'두 판을 위에서 보고, 나무가 놓인 칸을 비교해 봐요.':'놓인 자리는 같아요! 각 탑이 몇 층인지 다시 세어 봐요.';
    document.querySelector('#mission-text').textContent=feedback;tell(feedback);
  }
}

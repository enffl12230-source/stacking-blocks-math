'use strict';
// Grid addresses describe the layers. World coordinates keep faces together when blocks have different sizes.
const artWidth = 35, artDepth = 17.5, artHeight = 39;
const artBoard = document.querySelector('#board');
const artBlocks = [];
let nextArtId = 1;
let drag = null;
let keyboardPoint = { x: 280, y: 210 };

function localPoint(event,surface=artBoard) {
  const matrix = surface?.getScreenCTM();
  if (!matrix) return null;
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}
function withinBoard(p) {
  const box=artBoard.viewBox.baseVal;
  return p && p.x>=box.x && p.x<=box.x+box.width && p.y>=box.y && p.y<=box.y+box.height;
}
function blockSize(block) { return block.scale ?? 1; }
function blockPosition(block) { return block.position ?? [block.col,(block.level ?? 0)+.5,block.row]; }
function artCenter(block) {
  const [x,y,z]=blockPosition(block);
  return {x:280+(x-z)*artWidth, y:210+(x+z)*artDepth-(y-.5)*artHeight};
}
function separation(a,b) {
  const first=blockPosition(a), second=blockPosition(b), reach=(blockSize(a)+blockSize(b))/2;
  return first.map((v,i)=>Math.abs(v-second[i])-reach);
}
function faceNeighbors(a,b) {
  const gaps=separation(a,b);
  return gaps.every(gap=>gap<.00001) && gaps.filter(gap=>gap>-.00001).length===1;
}
function fitsArt(cell,pieces) {
  return !pieces.some(b=>(sameColumn(b,cell) && b.level===cell.level) || separation(b,cell).every(gap=>gap<-.00001));
}
function attachedCell(hit,dc,dr,scale) {
  const [x,y,z]=blockPosition(hit), other=blockSize(hit), reach=(other+scale)/2;
  const top=dc===0 && dr===0;
  return {col:hit.col+dc,row:hit.row+dr,level:hit.level+Number(top),scale,snapped:true,
    position:[x+dc*reach,y+(top ? reach : (scale-other)/2),z+dr*reach]};
}
const artFloor=[];
for (let diagonal=Math.ceil((artWidth-280)/artWidth); diagonal<=(560-artWidth-280)/artWidth;diagonal++) {
  for (let depth=Math.ceil((39-210)/artDepth);depth<=(341-210)/artDepth;depth++) {
    if ((depth+diagonal)%2===0) artFloor.push({col:(depth+diagonal)/2,row:(depth-diagonal)/2});
  }
}
function sameColumn(a,b) { return a.col===b.col && a.row===b.row; }
// Slide across the chosen face when a larger block would clip a neighboring tower.
function fitAttachment(hit,dc,dr,scale,pieces) {
  const cell=attachedCell(hit,dc,dr,scale);
  if(pieces.some(b=>sameColumn(b,cell) && b.level===cell.level))return null;
  if(fitsArt(cell,pieces))return cell;
  const normal=dc ? 0 : dr ? 2 : 1, tangents=[0,1,2].filter(i=>i!==normal);
  const origin=cell.position, anchor=blockPosition(hit), margin=Math.max(scale,blockSize(hit))/2;
  const choices=tangents.map(axis=>{
    const values=new Set([origin[axis]]);
    for(const b of pieces){
      const reach=(blockSize(b)+scale)/2, p=blockPosition(b);
      if(Math.abs(p[normal]-origin[normal])>=reach-.00001)continue;
      for(const edge of [p[axis]-reach,p[axis]+reach]){
        if(Math.abs(edge-anchor[axis])<=margin+.00001)values.add(edge);
      }
    }
    return [...values];
  });
  let best=null, distance=Infinity;
  for(const first of choices[0])for(const second of choices[1]){
    const position=[...origin];position[tangents[0]]=first;position[tangents[1]]=second;
    const score=Math.hypot(first-origin[tangents[0]],second-origin[tangents[1]]);
    if(score>=distance || position[1]<scale/2-.00001)continue;
    const candidate={...cell,position};
    if(fitsArt(candidate,pieces)){distance=score;best=candidate;}
  }
  return best;
}
function artDepthOrder(a,b) {
  const [ax,ay,az]=blockPosition(a), [bx,by,bz]=blockPosition(b);
  return (ax+az-bx-bz) + (ay-by)*(2*artDepth/artHeight);
}
function artBlockAt(p,pieces=artBlocks) {
  return [...pieces].sort(artDepthOrder).reverse().find(piece=>{
    const center=artCenter(piece), scale=blockSize(piece), across=Math.abs(p.x-center.x)/(artWidth*scale);
    return across<=1 && Math.abs(p.y-center.y)<=(artHeight/2+artDepth*(1-across))*scale;
  });
}
function withoutMovingBlock(piece) {
  if (!piece) return artBlocks;
  const column=new Set(artBlocks.filter(b=>sameColumn(b,piece)).map(b=>b.level));
  let gap=piece.level+1;
  while(column.has(gap))gap++;
  const above=b=>sameColumn(b,piece) && b.level>piece.level && b.level<gap;
  const remaining=artBlocks.filter(b=>b.id!==piece.id), fixed=remaining.filter(b=>!above(b));
  let fall=blockSize(piece);
  for(const b of remaining.filter(above)){
    const [x,y,z]=blockPosition(b), bottom=y-blockSize(b)/2;
    fall=Math.min(fall,bottom);
    for(const support of fixed){
      const [sx,sy,sz]=blockPosition(support), top=sy+blockSize(support)/2;
      const reach=(blockSize(b)+blockSize(support))/2;
      if(top<=bottom+.00001 && Math.abs(x-sx)<reach-.00001 && Math.abs(z-sz)<reach-.00001){
        fall=Math.min(fall,Math.max(0,bottom-top));
      }
    }
  }
  return remaining.map(b=>{
    if(!above(b))return b;
    const [x,y,z]=blockPosition(b);
    return {...b,level:b.level-1,position:[x,y-fall,z]};
  });
}
function artFaceAt(p,block) {
  const center=artCenter(block), dx=p.x-center.x;
  const scale=blockSize(block);
  const frontTop=center.y-artHeight*scale/2+artDepth*(scale-Math.abs(dx)/artWidth);
  return p.y<=frontTop ? 'top' : dx<0 ? 'left' : 'right';
}
function dropLocation(p,pieces=artBlocks,tapped=null,face=null,scale=1) {
  const hit=tapped || artBlockAt(p,pieces);
  if (hit) {
    const side=face || artFaceAt(p,hit);
    return fitAttachment(hit,Number(side==='right'),Number(side==='left'),scale,pieces);
  }
  const columns=new Map(), floor=new Map(), key=(c,r)=>c+','+r;
  for (const b of pieces) {
    const k=key(b.col,b.row);
    if(!columns.has(k) || columns.get(k).level<b.level)columns.set(k,b);
    if(b.level===0)floor.set(k,b);
  }
  const candidates=artFloor.map(({col,row})=>{
    let cell;
    const tower=columns.get(key(col,row));
    if(tower)cell=attachedCell(tower,0,0,scale);
    else {
      for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const neighbor=floor.get(key(col-dc,row-dr));
        if(neighbor){cell=attachedCell(neighbor,dc,dr,scale);break;}
      }
      cell??={col,row,level:0,scale,position:[col,scale/2,row],snapped:false};
    }
    const center=artCenter(cell);
    return {cell,score:Math.hypot(p.x-center.x,p.y-center.y)+(cell.snapped ? 0 : 13)};
  });
  candidates.sort((a,b)=>a.score-b.score);
  return candidates.find(({cell})=>fitsArt(cell,pieces))?.cell ?? null;
}
function artViewBox() {
  let left=0,right=560,top=0,bottom=380;
  for(const b of artBlocks){
    const p=artCenter(b), k=blockSize(b);
    const halfWidth=artWidth*k+6, halfHeight=(artHeight/2+artDepth)*k+8;
    left=Math.min(left,p.x-halfWidth);right=Math.max(right,p.x+halfWidth);
    top=Math.min(top,p.y-halfHeight);bottom=Math.max(bottom,p.y+halfHeight);
  }
  const ratio=560/380, width=Math.max(right-left,(bottom-top)*ratio), height=width/ratio;
  return [(left+right-width)/2,(top+bottom-height)/2,width,height].join(' ');
}
function drawArt(ghost = null) {
  artBoard.setAttribute('viewBox',artViewBox());
  const moving=drag?.picked && drag.moved && ghost;
  const pieces=moving ? withoutMovingBlock(drag.piece) : [...artBlocks];
  if (ghost) pieces.push({...ghost, ghost:true, color:drag ? drag.color : 'wood'});
  pieces.sort(artDepthOrder);
  const fragment = document.createDocumentFragment();
  for (const piece of pieces) {
    const b={...piece,...artCenter(piece)};
    const k=blockSize(b);
    const block = cube(b.x,b.y,b.color,artWidth*k,artDepth*k,artHeight*k);
    if (b.ghost) {
      block.setAttribute('opacity','.58');
      block.setAttribute('pointer-events','none');
      if (b.snapped) block.append(svgNode('polyline', {
        points:[[b.x-10,b.y-21],[b.x-3,b.y-15],[b.x+10,b.y-27]],
        stroke:'#243b51','stroke-width':3,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'
      }));
    } else {
      block.dataset.artId = b.id;
      block.setAttribute('aria-label',(k<1?'작은 ':k>1?'큰 ':'')+paints[b.color].name+' 쌓기나무 '+(b.level+1)+'층');
    }
    fragment.append(block);
  }
  if (ghost) {
    const center=artCenter(ghost);
    const label=boardLabel(center.x,center.y+7,(ghost.level+1)+'층');
    label.setAttribute('class','art-level-label');
    fragment.append(label);
  }
  artBoard.replaceChildren(fragment);
  decorateArtBoard(artBoard);
}
function cancelDrag() {
  cancelBubbleDrag();
  if (!drag) return;
  clearTimeout(drag.holdTimer);
  const {capture, pointer} = drag;
  drag = null;
  if (capture.hasPointerCapture(pointer)) capture.releasePointerCapture(pointer);
  if (active === 'art' && !artSpinning) drawArt();
}
function beginDrag(event, sourceColor) {
  if (active !== 'art' || artSpinning || !event.isPrimary || event.button !== 0) return;
  cancelDrag();
  event.preventDefault();
  const p = localPoint(event);
  if (!p) return;
  const piece = sourceColor ? null : artBlocks.find(b => b.id === Number(event.target.closest('[data-art-id]')?.dataset.artId));
  const capture = sourceColor ? event.currentTarget : artBoard;
  const center=piece ? artCenter(piece) : p;
  drag = {pointer:event.pointerId, capture, piece, face:piece ? event.target.closest('[data-art-face]')?.dataset.artFace : null, color:sourceColor || piece?.color || 'wood',
    source:!!sourceColor, picked:false, moved:false, startX:event.clientX, startY:event.clientY,
    offsetX:center.x-p.x, offsetY:center.y-p.y};
  if (piece && state.art.mode==='add') {
    const press=drag;
    drag.holdTimer=setTimeout(()=>{
      if (drag!==press || drag.moved) return;
      drag.picked=true;
      artBoard.querySelector('[data-art-id="'+piece.id+'"]').classList.add('picked-block');
      tell((piece.level+1)+'층 블록을 잡았어요. 놓을 자리로 끌어 보세요.');
    },400);
  }
  capture.setPointerCapture(event.pointerId);
}
function intendedPoint(p) {
  return {x:p.x+drag.offsetX,y:p.y+drag.offsetY};
}
function moveDrag(event) {
  if (!drag || event.pointerId !== drag.pointer) return;
  if (event.pointerType==='mouse' && event.buttons===0) { cancelDrag();return; }
  const p = localPoint(event);
  if (!p || (!drag.moved && Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<6)) return;
  drag.moved=true;
  clearTimeout(drag.holdTimer);
  if(state.art.mode!=='add')return;
  if (drag.piece && event.pointerType==='mouse') drag.picked=true;
  if (!drag.source && !drag.picked) return;
  const remaining=withoutMovingBlock(drag.piece);
  drawArt(withinBoard(p) ? dropLocation(intendedPoint(p),remaining,null,null,drag.piece ? blockSize(drag.piece) : 1) : null);
}
function placeArt(p,color,moving=null,tapped=null,face=null) {
  const pieces=withoutMovingBlock(moving);
  const target=dropLocation(p,pieces,tapped,face,moving ? blockSize(moving) : 1);
  if(!target){tell('여기는 나무를 놓을 자리가 부족해요. 다른 면이나 빈 곳을 눌러요.');return;}
  if (moving && sameColumn(moving,target) && moving.level===target.level) return;
  saveUndo();
  const piece={id:moving ? moving.id : nextArtId++,color,
    col:target.col,row:target.row,level:target.level,scale:target.scale,position:target.position};
  if (moving) artBlocks.splice(0,artBlocks.length,...pieces);
  artBlocks.push(piece);
  tell((piece.level+1)+'층에 '+paints[color].name+' 블록을 '+(moving ? '옮겼어요.' : '놓았어요.'));
}
function removeArt(piece){
  if(!piece){tell('빼고 싶은 나무를 눌러요.');return;}
  saveUndo();
  const remaining=withoutMovingBlock(piece);
  artBlocks.splice(0,artBlocks.length,...remaining);
  tell('나무 한 개를 뺐어요.');
}
function paintArt(piece){
  if(!ownsTool('paint'))return;
  if(!piece){tell('색을 바꿀 나무를 톡 눌러요.');return;}
  if(piece.color===paintColor){tell('이미 '+paints[paintColor].name+'이에요.');return;}
  saveUndo();
  piece.color=paintColor;
  tell('나무 한 개를 '+paints[paintColor].name+'으로 칠했어요.');
}
function resizeArt(piece) {
  if(!ownsTool('size'))return;
  if(!piece){tell('크기를 바꿀 나무 한 개를 톡 눌러요.');return;}
  const delta=artSize-blockSize(piece);
  if(!delta){tell('이미 고른 크기예요. 다른 나무도 눌러 보세요.');return;}
  saveUndo();
  const center=blockPosition(piece);
  const connected=new Set([piece]);
  for(const b of connected){
    for(const candidate of artBlocks){
      if(!connected.has(candidate) && faceNeighbors(b,candidate))connected.add(candidate);
    }
  }
  // Keep the base on its support and carry touching neighbors along with the moving faces.
  const positions=artBlocks.map(b=>{
    const p=[...blockPosition(b)];
    if(b===piece)p[1]+=delta/2;
    else if(connected.has(b)){
      const reach=(blockSize(b)+blockSize(piece))/2;
      for(const axis of [0,2]){
        const offset=p[axis]-center[axis];
        if(Math.abs(offset)>=reach-.00001)p[axis]+=Math.sign(offset)*delta/2;
      }
      if(p[1]-center[1]>=reach-.00001)p[1]+=delta;
    }
    return p;
  });
  // If growing reaches another part of the sculpture, preserve a separating face
  // for every pair. Order on each axis is taken from the original arrangement.
  const sizes=artBlocks.map(b=>b===piece ? artSize : blockSize(b));
  const limits=artBlocks.map(()=>[[],[],[]]);
  for(let i=0;i<artBlocks.length;i++)for(let j=0;j<i;j++){
    const a=artBlocks[i], b=artBlocks[j], gaps=separation(a,b);
    const axis=gaps.indexOf(Math.max(...gaps));
    const [lo,hi]=blockPosition(a)[axis]<blockPosition(b)[axis] ? [i,j] : [j,i];
    limits[hi][axis].push(lo);
  }
  for(const axis of [0,1,2]){
    const order=artBlocks.map((_,i)=>i).sort((i,j)=>blockPosition(artBlocks[i])[axis]-blockPosition(artBlocks[j])[axis]);
    for(const hi of order)for(const lo of limits[hi][axis]){
      positions[hi][axis]=Math.max(positions[hi][axis],positions[lo][axis]+(sizes[hi]+sizes[lo])/2);
    }
  }
  artBlocks.forEach((b,i)=>{b.position=positions[i];});
  piece.scale=artSize;
  tell('누른 나무 한 개의 크기를 바꿨어요.');
}
function finishDrag(event) {
  if (!drag || event.pointerId !== drag.pointer) return;
  const p=localPoint(event);
  if (withinBoard(p)) {
    if(state.art.mode==='size'){
      if(!drag.moved)resizeArt(drag.piece);
    } else if(state.art.mode==='paint'){
      if(!drag.moved)paintArt(drag.piece);
    } else if(state.art.mode==='remove'){
      if(!drag.moved)removeArt(drag.piece);
    } else if (drag.picked) {
      const movedAway=Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>=6;
      if (movedAway) placeArt(intendedPoint(p),drag.color,drag.piece);
    } else if (drag.source || !drag.moved) {
      placeArt(p,'wood',null,drag.piece,drag.face);
    }
  }
  cancelDrag();
  updateBoard();
}
artBoard.addEventListener('pointerdown', event => beginDrag(event,null));
window.addEventListener('pointermove',moveDrag);
window.addEventListener('pointerup',finishDrag);
window.addEventListener('pointercancel',event => { if (drag?.pointer === event.pointerId) cancelDrag(); });
artBoard.addEventListener('contextmenu',event=>{if (active==='art' && (!artSpinning || bubbleDrag)) event.preventDefault();});
window.addEventListener('blur',cancelDrag);
artBoard.addEventListener('keydown', event => {
  if (active !== 'art' || artSpinning || drag) return;
  const movements = { ArrowUp:[0,-20], ArrowDown:[0,20], ArrowLeft:[-20,0], ArrowRight:[20,0] };
  if (movements[event.key]) {
    event.preventDefault();
    const [dx,dy] = movements[event.key];
    const box=artBoard.viewBox.baseVal;
    keyboardPoint = {x:Math.max(box.x+artWidth,Math.min(box.x+box.width-artWidth,keyboardPoint.x+dx)),
      y:Math.max(box.y+32,Math.min(box.y+box.height-32,keyboardPoint.y+dy))};
    if(state.art.mode!=='add'){
      drawArt();const hit=artBlockAt(keyboardPoint);
      if(hit)artBoard.querySelector('[data-art-id="'+hit.id+'"]').classList.add('picked-block');
    } else drawArt(dropLocation(keyboardPoint));
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if(state.art.mode==='size')resizeArt(artBlockAt(keyboardPoint));
    else if(state.art.mode==='paint')paintArt(artBlockAt(keyboardPoint));
    else if(state.art.mode==='remove')removeArt(artBlockAt(keyboardPoint));
    else placeArt(keyboardPoint,'wood');
    updateBoard();
  }
});

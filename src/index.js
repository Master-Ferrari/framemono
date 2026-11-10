import { hasPtMonoGlyph } from './font-coverage.js';

import { Grid, glyphs, widthOf, textWidth, fitText, wrapText } from './grid.js';
export { Grid, textWidth, fitText, wrapText };
export function buttonText(text, held = false, bracket = false) {
  text=String(text);
  const enclosed=text.startsWith('[')&&text.endsWith(']')||text.startsWith('(')&&text.endsWith(')');
  const label=enclosed?text.slice(1,-1):text;
  return enclosed||bracket?'('+label+')':text;
}
const defaults = { background:'#0c0c0d', foreground:'#c1c1c3', line:'#29292c', positive:'#8cad8f', negative:'#c68e94' };
const css = `
@font-face{font-family:"PT Mono";src:url("${new URL('./fonts/PTMono-Regular.ttf',import.meta.url).href}") format("truetype");font-style:normal;font-weight:400;font-display:swap}
.fm{position:relative;isolation:isolate;flex:none;color-scheme:dark}
.fm canvas{position:absolute;inset:0;pointer-events:none}
.fm-layer{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.fm-select{position:absolute;inset:0;z-index:3;margin:0;padding:0;border:0;font:inherit;line-height:inherit;white-space:pre;overflow:hidden;color:transparent;user-select:text;cursor:default;font-variant-ligatures:none}
.fm-fallback{display:inline-block;text-align:left;letter-spacing:0;vertical-align:top;overflow:visible}
.fm-fallback>span{display:inline-block;position:relative;left:50%;transform:translateX(-50%);letter-spacing:0}
.fm-select::selection{background:#526c5980;color:transparent}
.fm-node:focus{z-index:4}
input.fm-node:focus{pointer-events:auto}
.fm-menu{pointer-events:none}
.fm-node{position:absolute;box-sizing:border-box;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:transparent;font:inherit;line-height:inherit;white-space:pre;overflow:hidden;text-decoration:none;outline:0;opacity:0}
button.fm-node,a.fm-node{cursor:pointer;text-align:left}
button.fm-node:disabled{cursor:default}
input.fm-node{width:auto;min-width:0;appearance:none}
input.fm-node:focus{opacity:1;color:var(--fm-ink);background:var(--fm-bg);caret-color:var(--fm-ink)}
.fm-node::selection{background:#3e4b40;color:var(--fm-ink)}
.fm-menu{position:absolute;background:var(--fm-bg);border:0;z-index:2}
.fm-menu button{display:block;width:100%;border:0;background:none;color:var(--fm-ink);text-align:left;padding:0 1ch;font:inherit;line-height:inherit;cursor:pointer}
.fm-menu button:hover,.fm-menu button:focus{color:var(--fm-pos);outline:0;background:#202023}
.fm-node:disabled + *{pointer-events:none}
`;
/** Fixed-cell canvas surface; all coordinates and widths are integer cells. */
export class FrameMono {
  constructor({ columns=76, rows=34, cellWidth=8, cellHeight=16, fontSize=13,
    fontFamily='"PT Mono", monospace', palette={}, label='text interface' } = {}) {
    this.grid = new Grid(columns, rows);
    for (const value of [cellWidth,cellHeight,fontSize]) if (!Number.isFinite(value) || value <= 0) throw new RangeError('invalid font metrics');
    Object.assign(this,{columns,rows,cellWidth,cellHeight,fontSize,fontFamily});
    this.palette={...defaults,...palette}; this.items=[]; this.nodes=new Map(); this.focused=null; this.hovered=null; this.scale=1; this.disposed=false;
    this.element=document.createElement('div'); this.element.className='fm'; this.element.setAttribute('role','group'); this.element.setAttribute('aria-label',label);
    this.element.style.font=`${fontSize}px/${cellHeight}px ${fontFamily}`;
    for (const [k,v] of Object.entries({ink:this.palette.foreground,bg:this.palette.background,line:this.palette.line,pos:this.palette.positive})) this.element.style.setProperty('--fm-'+k,v);
    this.element.style.background=this.palette.background;
    this.canvas=document.createElement('canvas'); this.canvas.setAttribute('aria-hidden','true');
    this.layer=document.createElement('div'); this.layer.className='fm-layer';
    const style=document.createElement('style'); style.textContent=css;
    this.selection=document.createElement('pre');this.selection.className='fm-select';this.selection.setAttribute('aria-hidden','true');
    this.selectionText=document.createTextNode('');this.selection.append(this.selectionText);
    this.element.append(style,this.canvas,this.layer,this.selection); this.context=this.canvas.getContext('2d');
    const cellAt=e=>{const r=this.element.getBoundingClientRect();return {x:Math.floor((e.clientX-r.left)/this.scale/this.cellWidth),y:Math.floor((e.clientY-r.top)/this.scale/this.cellHeight)};};
    this.pressed=null;
    this.selection.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      const {x,y}=cellAt(e),hit=this.hitAt(x,y);
      if(hit&&hit.type!=='input'){this.pressed=hit.menuIndex!==undefined?{menuIndex:hit.menuIndex}:{id:hit.id};this.paint();}
    });
    this.releaseHold=()=>{if(this.pressed){this.pressed=null;this.paint();}};
    window.addEventListener('pointerup',this.releaseHold);
    window.addEventListener('pointercancel',this.releaseHold);
    window.addEventListener('blur',this.releaseHold);
    this.releaseKey=e=>{if(e.key===' '||e.key==='Enter')this.releaseHold();};
    window.addEventListener('keyup',this.releaseKey);
    this.selection.addEventListener('pointermove',e=>{
      const {x,y}=cellAt(e);const hit=this.hitAt(x,y);this.selection.style.cursor=hit?(hit.type==='input'?'text':'pointer'):'default';
      this.hovered=hit?.id??null;this.menuHover=hit?.menuIndex??null;this.paint();
    });
    this.selection.addEventListener('pointerleave',()=>{this.hovered=null;this.menuHover=null;this.paint();});
    this.selection.addEventListener('click',e=>{
      if(!window.getSelection()?.isCollapsed)return;
      const {x,y}=cellAt(e),hit=this.hitAt(x,y);if(!hit)return;
      if(hit.menuIndex!==undefined){this.menu?.children[hit.menuIndex]?.click();return;}
      const el=this.nodes.get(hit.id)?.el;if(!el||el.disabled)return;el.focus();if(el.tagName!=='INPUT')el.click();
    });
    if(!this.context) throw new Error('Canvas 2D is unavailable');
    this.resize();
    this.onWindowResize=()=>this.resize(); window.addEventListener('resize',this.onWindowResize);
    this.onOutside=e=>{ if(this.menu && !this.element.contains(e.target)) this.closeMenu(); };
    document.addEventListener('pointerdown',this.onOutside);
    this.onKey=e=>{if(e.key==='Escape' && this.menu){e.preventDefault();this.closeMenu(true);}};
    this.element.addEventListener('keydown',this.onKey);
    this.fontReady=Promise.resolve().then(()=>document.fonts?.load(`${this.fontSize}px "PT Mono"`)).then(()=>{if(!this.disposed)this.paint();});
  }
  displayText(item){
    const held=!item.disabled&&(this.pressed?.id===item.id||item.type==='menu'&&this.menuId===item.id);
    if(held&&item.heldText!==undefined)return item.heldText;
    if(item.type==='menu'){
      const label=buttonText(item.text??'',false,true).slice(1,-1);
      return item.id===this.menuId?'╭ '+label+'  ':' ('+label+') ';
    }
    return buttonText(item.text??'',held);
  }
  actionOffset(item){return item.type==='menu'&&item.id!==this.menuId?1:0;}
  actionWidth(item){
    const text=fitText(this.displayText(item),item.width??Math.max(1,textWidth(this.displayText(item))),item.ellipsis??true);
    return textWidth(text.trimEnd());
  }
  hitAt(x,y){
    if(this.menuInfo){
      const m=this.menuInfo;
      if(x>=m.x&&x<m.x+m.width&&y>=m.y&&y<m.y+Math.min(m.visibleRows,m.options.length)){
        const index=y-m.y+(m.offset??0),option=m.options[index];
        const width=textWidth(fitText(buttonText(option.text,false,true),m.width-2).trimEnd());
        return !option.disabled&&x>=m.x+2&&x<m.x+2+width?{menuIndex:index}:null;
      }
    }
    return [...this.items].reverse().find(i=>['button','link','menu','input'].includes(i.type)&&!i.disabled&&x>=i.x+this.actionOffset(i)&&x<i.x+(i.type==='input'?i.width:this.actionWidth(i))&&y>=i.y&&y<i.y+(i.height??1));
  }
  syncSelection(){
    const text=this.grid.cells.map(row=>row.map(c=>c?.continuation?'':c?.glyph??' ').join('')).join('\n');
    if(this.selectionText.data===text)return;
    const selection=window.getSelection();
    const inside=selection&&this.selection.contains(selection.anchorNode)&&this.selection.contains(selection.focusNode);
    const offset=(node,n)=>{const range=document.createRange();range.selectNodeContents(this.selection);range.setEnd(node,n);return range.toString().length;};
    const anchor=inside?offset(selection.anchorNode,selection.anchorOffset):0;
    const focus=inside?offset(selection.focusNode,selection.focusOffset):0;
    this.selectionText.data=text;
    const fragment=document.createDocumentFragment();let pending='',special=false;
    const flush=()=>{if(pending){fragment.append(document.createTextNode(pending));pending='';}};
    this.grid.cells.forEach((row,y)=>{
      for(const cell of row){
        if(cell?.continuation)continue;
        const glyph=cell?.glyph??' ';
        if(cell&&!hasPtMonoGlyph(glyph)){
          special=true;flush();
          const box=document.createElement('span');box.className='fm-fallback';
          box.style.width=(cell.width*this.cellWidth)+'px';
          const ink=document.createElement('span');ink.textContent=glyph;box.append(ink);fragment.append(box);
        }else pending+=glyph;
      }
      if(y<this.rows-1)pending+='\n';
    });flush();
    this.selection.replaceChildren(special?fragment:this.selectionText);
    if(inside){
      const locate=offset=>{const walker=document.createTreeWalker(this.selection,NodeFilter.SHOW_TEXT);let node,last;while(node=walker.nextNode()){last=node;if(offset<=node.length)return [node,offset];offset-=node.length;}return [last,last?.length??0];};
      const [a,ao]=locate(Math.min(anchor,text.length)),[f,fo]=locate(Math.min(focus,text.length));
      if(a&&f)selection.setBaseAndExtent(a,ao,f,fo);
    }
  }
  getElement(){return this.element;}
  mount(parent){parent.append(this.element);return this;}
  resize(){
    const w=this.columns*this.cellWidth,h=this.rows*this.cellHeight,dpr=window.devicePixelRatio||1;
    this.element.style.width=w+'px';this.element.style.height=h+'px';
    this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);
    this.canvas.style.width=w+'px';this.canvas.style.height=h+'px';this.dpr=dpr;this.paint();
  }
  /** Explicit scaling; keeps the grid unchanged. Host should reserve scaled dimensions. */
  setScale(scale){if(!Number.isFinite(scale)||scale<=0)throw new RangeError('invalid scale');this.scale=scale;this.element.style.transformOrigin='top left';this.element.style.transform=`scale(${scale})`;return this;}
  /** Reconcile by stable IDs so polling never destroys a focused input. */
  render(items){
    if(this.disposed)throw new Error('surface is disposed');
    const ids=new Set();
    for(const item of items){
      if(!item.id || ids.has(item.id))throw new Error('every item needs a unique id');
      ids.add(item.id);
      if(![item.x,item.y].every(Number.isInteger))throw new TypeError('coordinates must be integers');
      if(item.width!==undefined && (!Number.isInteger(item.width)||item.width<1))throw new RangeError('invalid item width');
    }
    this.items=items.map(item=>({...item}));
    if(this.menu){
      const current=this.items.find(i=>i.id===this.menuId);
      const signature=options=>JSON.stringify((options??[]).map(o=>[o.text,!!o.disabled]));
      if(!current||current.disabled||current.type!=='menu'||signature(current.options)!==signature(this.menuInfo.options))this.closeMenu();
    }
    for(const [id,entry] of this.nodes)if(!ids.has(id)){entry.el.remove();this.nodes.delete(id);}
    for(const item of this.items)this.reconcile(item);
    this.paint();return this;
  }
  reconcile(item){
    const tag={button:'button',menu:'button',input:'input',link:'a',image:'img'}[item.type]||'span';
    let entry=this.nodes.get(item.id);
    if(entry && entry.el.tagName.toLowerCase()!==tag){entry.el.remove();this.nodes.delete(item.id);entry=null;}
    if(!entry){
      const el=document.createElement(tag);el.className='fm-node';el.dataset.fmId=item.id;
      entry={el,item};this.nodes.set(item.id,entry);this.layer.append(el);
      el.addEventListener('focus',()=>{this.focused=item.id;this.paint();});
      el.addEventListener('blur',()=>{if(this.focused===item.id)this.focused=null;this.paint();});
      el.addEventListener('pointerenter',()=>{this.hovered=item.id;this.paint();});
      el.addEventListener('pointerleave',()=>{if(this.hovered===item.id)this.hovered=null;this.paint();});
      el.addEventListener('click',e=>{
        const current=entry.item;if(current.disabled)return;
        if(current.type==='menu'){this.menuId===current.id?this.closeMenu():this.openMenu(current,el);return;}
        current.onActivate?.(e);
      });
      el.addEventListener('input',()=>{entry.item.value=el.value;entry.item.onInput?.(el.value);this.paint();});
      el.addEventListener('keydown',e=>{
        if(!entry.item.disabled&&['button','link','menu'].includes(entry.item.type)&&['Enter',' '].includes(e.key)){this.pressed={id:item.id};this.paint();}
        if(e.key==='Enter'&&entry.item.type==='input'){e.preventDefault();entry.item.onSubmit?.(el.value);}
        if(e.key==='ArrowDown'&&entry.item.type==='menu'){e.preventDefault();this.openMenu(entry.item,el);}});
    }
    entry.item=item;const el=entry.el;
    const width=['button','link','menu'].includes(item.type)?this.actionWidth(item):item.width??Math.max(1,textWidth(item.text??'')),height=item.height??1;
    Object.assign(el.style,{left:(item.x+this.actionOffset(item))*this.cellWidth+'px',top:item.y*this.cellHeight+'px',width:(width-this.actionOffset(item))*this.cellWidth+'px',height:height*this.cellHeight+'px'});
    // DOM order is scene order, hence predictable Tab / screen-reader traversal.
    const index=this.items.indexOf(item),next=this.layer.children[index];
    if(next!==el)this.layer.insertBefore(el,next??null);
    el.setAttribute('aria-label',item.label??item.text??item.id);
    if(item.type==='line')el.setAttribute('aria-hidden','true');else el.removeAttribute('aria-hidden');
    el.inert=item.x+width<=0||item.y+height<=0||item.x>=this.columns||item.y>=this.rows;
    if(tag==='input'){
      el.type=item.inputType??'text'; el.autocomplete=item.autocomplete??'off';
      if(document.activeElement!==el)el.value=item.value??'';
      el.maxLength=item.maxLength??256;el.disabled=!!item.disabled;
      if(item.inputMode)el.inputMode=item.inputMode;
    }else if(tag==='img'){
      el.src=item.src;el.alt=item.label??'';el.style.opacity='1';el.style.objectFit='contain';el.style.imageRendering='pixelated';
    }else{
      el.textContent=item.text??'';
      if(tag==='button'){el.type='button';el.disabled=!!item.disabled;}
      if(tag==='a'){el.href=item.href;el.rel='noopener';}
      if(item.type==='menu'){el.setAttribute('aria-haspopup','menu');el.setAttribute('aria-expanded',String(this.menuId===item.id));}
    }
  }
  openMenu(item,trigger){
    this.closeMenu();this.menuId=item.id;this.menuTrigger=trigger;
    const menu=document.createElement('div');menu.className='fm-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label',item.label??item.text);
    const options=item.options??[];
    const x=item.x,y=item.y+1;
    const width=Math.max(2,Math.min(this.columns-x,Math.max(2,...options.map(o=>textWidth(buttonText(o.text,false,true))+2))));
    const visibleRows=Math.max(0,this.rows-y);
    Object.assign(menu.style,{left:x*this.cellWidth+'px',top:y*this.cellHeight+'px',width:width*this.cellWidth+'px',maxHeight:(this.rows-y)*this.cellHeight+'px',overflowY:'auto'});
    options.forEach((option,index)=>{const b=document.createElement('button');b.type='button';b.textContent=option.text;b.setAttribute('role','menuitem');b.disabled=!!option.disabled;
      b.addEventListener('keydown',e=>{if(!b.disabled&&['Enter',' '].includes(e.key)){this.pressed={menuIndex:index};this.paint();}});
      b.addEventListener('focus',()=>{if(this.menuInfo){this.menuInfo.offset=Math.max(0,Math.min(index,this.menuInfo.offset??0));if(index>=this.menuInfo.offset+visibleRows)this.menuInfo.offset=index-visibleRows+1;this.paint();}});
      b.onclick=()=>{const current=this.nodes.get(item.id)?.item.options?.[index];this.closeMenu(true);if(current&&!current.disabled)current.onActivate?.();};menu.append(b);});
    menu.addEventListener('keydown',e=>{
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();
      const buttons=[...menu.querySelectorAll('button:not(:disabled)')];if(!buttons.length)return;
      const i=buttons.indexOf(document.activeElement);
      const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;buttons[next].focus();
    });
    this.element.append(menu);this.menu=menu;this.menuInfo={x,y,width,options,visibleRows,offset:0};menu.style.background='transparent';menu.style.border='0';for(const b of menu.children){b.style.opacity='0';b.addEventListener('focus',()=>this.paint());b.addEventListener('pointerenter',()=>{this.menuHover=[...menu.children].indexOf(b);this.paint();});b.addEventListener('pointerleave',()=>{this.menuHover=null;this.paint();});}this.paint();trigger.setAttribute('aria-expanded','true');menu.querySelector('button:not(:disabled)')?.focus();
  }
  closeMenu(restoreFocus=false){
    this.menu?.remove();this.menuTrigger?.setAttribute('aria-expanded','false');
    if(restoreFocus)this.menuTrigger?.focus();
    this.menu=null;this.menuId=null;this.menuTrigger=null;this.menuInfo=null;this.menuHover=null;this.pressed=null;this.paint();
  }
  emboldenButton(x,y,text){
    for(let column=x;column<x+textWidth(text);column++){
      const cell=this.grid.cells[y]?.[column];
      if(cell&&!cell.continuation)cell.embolden=true;
    }
  }
  focus(id){this.nodes.get(id)?.el.focus();}
  paint(){
    if(!this.context || this.disposed)return;
    const c=this.context,{cellWidth:cw,cellHeight:ch,palette:p}=this;
    c.setTransform(this.dpr??1,0,0,this.dpr??1,0,0);
    c.fillStyle=p.background;c.fillRect(0,0,this.columns*cw,this.rows*ch);
    c.font=`${this.fontSize}px ${this.fontFamily}`;this.selection.style.letterSpacing=(cw-c.measureText(' ').width)+'px';c.textBaseline='middle';this.grid.clear();
    for(const item of this.items){
      const width=item.width??Math.max(1,textWidth(['button','link','menu'].includes(item.type)?this.displayText(item):item.text??''));
      const active=item.id===this.hovered||item.type==='menu'&&item.id===this.menuId;
      const color=item.disabled?p.foreground:active&&['button','link','menu','input'].includes(item.type)?(item.intent==='danger'?p.negative:p.positive):item.color??p.foreground;
      if(item.type==='line'){this.grid.write(item.x,item.y,'─'.repeat(Math.min(width,this.columns)),{color:p.line});continue;}
      if(item.type==='image')continue;
      if(item.type==='input'&&document.activeElement===this.nodes.get(item.id)?.el)continue;
      const value=item.type==='input'?(this.nodes.get(item.id)?.el.value||item.placeholder||''):item.text??'';
      const held=!item.disabled&&(this.pressed?.id===item.id||item.type==='menu'&&this.menuId===item.id);
      const text=item.inputType==='password'?'•'.repeat(glyphs(value).length):['button','link','menu'].includes(item.type)?this.displayText(item):value;
      const lines=item.wrap?wrapText(text,width).slice(0,item.height??1):[fitText(text,width,item.ellipsis??true)];
      lines.forEach((line,i)=>{
        this.grid.write(item.x,item.y+i,line,{color,alpha:item.disabled ? 0.4 : 1});
        if(held&&['button','menu','link'].includes(item.type))this.emboldenButton(item.x,item.y+i,line);
        if(item.type==='menu'&&item.id===this.menuId&&i===0){
          const corner=this.grid.cells[item.y]?.[item.x];
          if(corner){corner.color=p.foreground;corner.embolden=false;}
        }
      });
      if(item.type==='input'){c.fillStyle=p.line;c.fillRect(item.x*cw,(item.y+1)*ch-1,width*cw,1);}
    }
    if(this.menuInfo){
      const {x,y,width,options,visibleRows,offset=0}=this.menuInfo;
      options.slice(offset,offset+visibleRows).forEach((option,row)=>{
        const i=row+offset,active=this.menuHover===i;
        const held=!option.disabled&&this.pressed?.menuIndex===i;
        const color=option.disabled?p.foreground:active?(option.intent==='danger'?p.negative:p.positive):p.foreground;
        this.grid.write(x,y+row,' '.repeat(width),{color:p.foreground});
        this.grid.write(x,y+row,i===options.length-1?'╰ ':'├ ',{color:p.foreground});
        const label=fitText(buttonText(option.text,held,true),width-2);
        this.grid.write(x+2,y+row,label,{color,alpha:option.disabled?0.4:1});
        if(held)this.emboldenButton(x+2,y+row,label);
      });
    }
    for(let y=0;y<this.rows;y++)for(let x=0;x<this.columns;x++){
      const cell=this.grid.cells[y][x];if(!cell||cell.continuation)continue;
      c.save();c.fillStyle=cell.color??p.foreground;c.globalAlpha=cell.alpha??1;
      if(!hasPtMonoGlyph(cell.glyph)){
        c.textAlign='center';c.fillText(cell.glyph,(x+cell.width/2)*cw,(y+.5)*ch);
        if(cell.embolden){c.strokeStyle=cell.color??p.foreground;c.lineWidth=0.6;c.lineJoin='round';c.strokeText(cell.glyph,(x+cell.width/2)*cw,(y+.5)*ch);}
      }else{
        c.beginPath();c.rect(x*cw,y*ch,cell.width*cw,ch);c.clip();
        c.fillText(cell.glyph,x*cw,(y+.5)*ch,cell.width*cw);
        if(cell.embolden){
          c.strokeStyle=cell.color??p.foreground;c.lineWidth=0.6;c.lineJoin='round';
          c.strokeText(cell.glyph,x*cw,(y+.5)*ch,cell.width*cw);
        }
      }
      c.restore();
    }
    this.syncSelection();
  }
  /** Draw the current text layer into a parent canvas. DOM controls remain on element. */
  drawTo(context,x=0,y=0,width=this.columns*this.cellWidth,height=this.rows*this.cellHeight){context.drawImage(this.canvas,x,y,width,height);}
  snapshot(){return this.grid.toString();}
  dispose(){this.closeMenu();window.removeEventListener('pointerup',this.releaseHold);window.removeEventListener('pointercancel',this.releaseHold);window.removeEventListener('blur',this.releaseHold);window.removeEventListener('keyup',this.releaseKey);window.removeEventListener('resize',this.onWindowResize);document.removeEventListener('pointerdown',this.onOutside);this.element.removeEventListener('keydown',this.onKey);this.element.remove();this.nodes.clear();this.disposed=true;}
}


import { FrameMono, textWidth, buttonText } from '../src/index.js';
const host=document.querySelector('#surface');
let screen='home', previous='home', name='', status='', notice='', cols=90, rows=30, grid=false, selected=null, copied=null;
let keys=Array.from({length:20},(_,i)=>({id:'demo-key-'+(i+1),name:i===0?'компик':'тестовый ключ '+String(i+1).padStart(2,'0')}));
let machines=[{name:'minebot',ram:'2,1/3,0',disk:'8,8/57,1',on:true},{name:'svetik',ram:'0,9/2,0',disk:'2,7/37,7',on:true},{name:'cirocular',ram:'1,0/4,0',disk:'31,8/79,7',on:true}];
let frame;
const text=(id,x,y,value,width)=>({id,type:'text',x,y,text:value,width});
const action=(id,x,y,value,onActivate,intent='positive')=>({id,type:'button',x,y,text:value,onActivate,intent});
const go=next=>{previous=screen;screen=next;notice='';frame.closeMenus();draw();frame.scrollTo('body',0);};
const input=(id,x,y,width,value,onInput,onSubmit,extra={})=>({id,type:'input',x,y,width,value,onInput,onSubmit,...extra});
function create(){
  frame?.dispose();frame=new FrameMono({columns:cols,rows,cellWidth:8,cellHeight:16,fontSize:13,label:'демо портала доступа'}).mount(host);
  document.querySelector('#size').textContent=cols+' × '+rows;draw();
}
function draw(){
  const right=cols-3;
  const list=[
    text('identity',3,1,'owner@example.com'),
    action('admin',right-21,1,'[управление]',()=>go('mfa')),
    action('logout',right-7,1,'[выйти]',()=>go('logout'),'danger'),
    {id:'head-rule',type:'line',x:0,y:3,width:cols},
    {id:'foot-rule',type:'line',x:0,y:rows-3,width:cols},
    text('domain',3,rows-1,'ssh.example.com'),
    text('metrics',right-39,rows-1,'цп 3% · озу 12,1/15,9 · гпу 0,0/2,0',39)
  ];
  if(screen!=='home')list.push(action('back',3,5,'[← назад]',()=>go('home')));
  if(notice)list.push(text('notice',3,rows-5,notice,cols-6));
  if(screen==='home'){
    list.push(text('keys-title',3,7,'ключи доступа'));
    keys.forEach((key,i)=>{
      const y=9+i*2;
      list.push(text('mark-'+key.id,3,y,'●'),text('name-'+key.id,8,y,key.name,right-28));
      list.push({id:'ssh-'+key.id,type:'menu',x:right-19,y,text:copied===key.id?'[copied]':'[SSH]',width:12,
        label:'SSH для '+key.name,options:machines.map(vm=>({text:vm.name,onActivate:async()=>{
          try{await navigator.clipboard.writeText('ssh '+vm.name);copied=key.id;draw();setTimeout(()=>{copied=null;draw();},1000);}
          catch{notice='буфер обмена недоступен';draw();}
        }}))});
      list.push(action('remove-'+key.id,right-3,y,'[X]',()=>{selected=key;go('revoke');},'danger'));
    });
    const addY=9+keys.length*2;
    list.push(text('add-dot',3,addY,'●'),action('add',8,addY,'[добавить ключ]',()=>{name='';go('name');frame.focus('name-input');}));
    const vmY=addY+3;list.push(text('vm-title',3,vmY,'виртуалки'));
    machines.forEach((vm,i)=>{
      const y=vmY+2+i*2;
      list.push(text('vm-dot-'+vm.name,3,y,'●'),text('vm-name-'+vm.name,8,y,vm.name,14),
        text('vm-stats-'+vm.name,25,y,vm.pending??(vm.on?'озу '+vm.ram+' · пзу '+vm.disk:'выключен'),right-38),
        action('vm-power-'+vm.name,right-11,y,vm.on?'[выключить]':'[запустить]',()=>{
          if(vm.pending)return;vm.pending=vm.on?'выключается…':'запускается…';draw();
          setTimeout(()=>{vm.on=!vm.on;delete vm.pending;draw();},700);
        },vm.on?'danger':'positive'));
    });
  }else if(screen==='name'){
    list.push(text('name-title',3,7,'имя ключа'));
    const submit=()=>{if(!name.trim()){notice='введи имя ключа';draw();return;}selected={id:'k'+Date.now(),name:name.trim()};status='ожидаем установку…';go('install');};
    list.push(input('name-input',3,9,40,name,v=>{name=v;},submit,{label:'имя ключа',maxLength:60}),action('name-submit',3,11,'[подтвердить]',submit));
  }else if(screen==='install'){
    list.push(text('install-name',3,7,selected.name),action('download',3,9,'[скачать архив]',()=>{notice='демо: архив не создаётся';draw();}),
      text('instruction',3,11,'запусти install.bat'),text('install-status',3,13,status));
    if(status==='установка подтверждена.')list.push(action('next',3,15,'[далее →]',()=>{keys.push(selected);go('done');}));
    else list.push(action('simulate',3,15,'[имитировать ответ установщика]',()=>{
      status='ответ получен. применяем доступ…';draw();
      setTimeout(()=>{status='установка подтверждена.';draw();},800);
    }));
  }else if(screen==='done'){
    list.push(text('done',3,7,'ключ «'+selected.name+'» подключен',cols-6),{id:'flame',type:'image',x:3,y:9,width:5,height:3,src:'/demo/flame.gif',label:''});
  }else if(screen==='revoke'){
    list.push(text('revoke-title',3,7,'отозвать ключ «'+selected.name+'»?',cols-6),action('revoke',3,9,'[отозвать]',()=>{keys=keys.filter(k=>k!==selected);go('home');},'danger'));
  }else if(screen==='mfa'){
    const submit=()=>{if(!/^\d{6}$/.test(name)){notice='введи шесть цифр';draw();return;}go('admin');};
    list.push(text('mfa-label',3,7,'код из аутентификатора'),
      input('mfa-input',3,9,40,'',v=>{name=v;},submit,{label:'код из аутентификатора',inputMode:'numeric',maxLength:6,autocomplete:'one-time-code'}),
      action('mfa-submit',3,11,'[подтвердить]',submit));
  }else if(screen==='admin'){
    list.push(text('admin-title',3,7,'управление'),text('admin-demo',3,9,'демо: реальные права доступа не изменяются',cols-6));
  }else{
    list.push(text('logout-label',3,7,'сеанс завершён'),action('login',3,9,'[войти]',()=>go('home')));
  }
    if(screen==='install'&&status!=='ожидаем установку…'){
    for(let i=list.length-1;i>=0;i--)if(['download','instruction','simulate'].includes(list[i].id))list.splice(i,1);
    const message=list.find(i=>i.id==='install-status');if(message)message.y=9;
    const next=list.find(i=>i.id==='next');if(next)next.y=11;
  }
  const fixed=new Set(['identity','admin','logout','head-rule','foot-rule','domain','metrics']);
  frame.render([...list.filter(i=>fixed.has(i.id)),{id:'body',type:'scroll',x:0,y:4,width:cols,height:rows-7,label:'содержимое страницы',items:list.filter(i=>!fixed.has(i.id)).map(i=>({...i,y:i.y-4}))}]);
  document.querySelector('#grid')?.remove();
  if(grid){const el=document.createElement('div');el.id='grid';frame.element.append(el);}
}
document.querySelector('#toggleGrid').onclick=()=>{grid=!grid;draw();};
document.querySelector('#toggleSettings').onclick=()=>{document.querySelector('#settings').hidden=!document.querySelector('#settings').hidden;};
document.querySelector('#settings').onsubmit=e=>{
  e.preventDefault();cols=Number(document.querySelector('#cols').value);rows=Number(document.querySelector('#rows').value);create();
};
create();
window.demo={get frame(){return frame;},go,draw};


// Demo-only controls outside the surface follow the same hold notation.
const heldControls=new Map();
for(const button of document.querySelectorAll('aside button,#settings button')){
 button.textContent=buttonText(button.textContent);
 const hold=()=>{if(!heldControls.has(button)){heldControls.set(button,button.textContent);button.style.webkitTextStroke='0.6px currentColor';const text=buttonText(button.textContent);
 if(text.startsWith('(')&&text.endsWith(')')){
  const left=document.createElement('span'),right=document.createElement('span');
  left.textContent='(';right.textContent=')';
  left.style.webkitTextStroke=right.style.webkitTextStroke='0.6px currentColor';
  button.replaceChildren(left,document.createTextNode(text.slice(1,-1)),right);
 }else button.textContent=text;}};
 button.addEventListener('pointerdown',e=>{if(e.button===0)hold();});
 button.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))hold();});
}
const releaseControls=()=>{for(const [button,label] of heldControls){button.textContent=label;button.style.webkitTextStroke='';}heldControls.clear();};
for(const type of ['pointerup','pointercancel','keyup','blur'])window.addEventListener(type,releaseControls);

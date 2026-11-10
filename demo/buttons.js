import {FrameMono,textWidth} from '../src/index.js';
import {hasPtMonoGlyph} from '../src/font-coverage.js';
const variants=[
 ['обычные','[',']'],['полноширинные','［','］'],['чёрные','【','】'],
 ['полые','〖','〗'],['угловатые','〔','〕'],['двойные','⟦','⟧'],
 ['угловые','「','」'],['двойные угловые','『','』'],['верхние','⌈','⌉'],['нижние','⌊','⌋'],['чёрные → полые','〖','〗','【SSH】'],
 ["круглые","(",")"],
 ["фигурные","{","}"],
 ["острые","<",">"],
 ["ёлочки","«","»"],
 ["одинарные ёлочки","‹","›"],
 ["математические","⟨","⟩"],
 ["двойные мат.","⟪","⟫"],
 ["азиатские углы","〈","〉"],
 ["двойные азиатские","《","》"],
 ["полукруглые","❨","❩"],
 ["толстые круглые","❪","❫"],
 ["тонкие углы","❬","❭"],
 ["толстые углы","❮","❯"],
 ["двойные толстые","❰","❱"],
 ["декор. квадратные","❲","❳"],
 ["декор. фигурные","❴","❵"],
 ["двойные круглые","⦅","⦆"],
 ["двойные фигурные","⦃","⦄"],
 ["вогнутые","⦗","⦘"],
 ["полуквадратные","⦋","⦌"],
 ["верхние углы","┌","┐"],
 ["нижние углы","└","┘"],
 ["круглые углы","╭","╮"],
 ["нижние круглые","╰","╯"],
 ["двойные углы","╔","╗"],
 ["двойные нижние","╚","╝"],
 ["ветки внутрь","├","┤"],
 ["двойные ветки","╠","╣"],
 ["толстые ветки","┣","┫"],
 ["вертикальные","│","│"],
 ["двойные стойки","║","║"],
 ["стрелки внутрь","→","←"],
 ["стрелки наружу","←","→"],
 ["треугольники","▸","◂"],
 ["полые треуг.","▹","◃"],
 ["ромбы","◆","◆"],
 ["полые ромбы","◇","◇"],
 ["квадраты","■","■"],
 ["полые квадраты","□","□"],
 ["точки","●","●"]
];
const frame=new FrameMono({columns:100,rows:38,label:'сравнение скобок кнопок'}).mount(document.querySelector('#field'));
let page=0;const perPage=10,pages=Math.ceil(variants.length/perPage);
let grid=false,status='удерживай кнопку в третьем столбце';
const t=(id,x,y,text,width)=>({id,type:'text',x,y,text,width});
function draw(){
 const scene=[
 t('title',2,1,'варианты кнопок / PT Mono · '+variants.length),
 {id:'back',type:'link',x:78,y:1,text:'[← к порталу]',href:'/'},
 {id:'grid',type:'button',x:2,y:3,text:grid?'[сетка: вкл]':'[сетка: выкл]',onActivate:()=>{grid=!grid;draw();}},
 {id:'prev-page',type:'button',x:35,y:3,text:'[←]',disabled:page===0,onActivate:()=>{page--;draw();}},
 t('page',42,3,(page+1)+' / '+pages),
 {id:'next-page',type:'button',x:51,y:3,text:'[→]',disabled:page===pages-1,onActivate:()=>{page++;draw();}},
 {id:'choose-page',type:'menu',x:61,y:3,text:'[страницы]',options:Array.from({length:pages},(_,i)=>({text:(i+1)+' · '+(i*perPage+1)+'–'+Math.min((i+1)*perPage,variants.length),onActivate:()=>{page=i;draw();}}))},
 t('hint',2,5,'в покое [SSH] → при удержании выбранные скобки'),
 t('head-name',2,7,'вариант'),t('head-view',23,7,'образец'),t('head-hold',41,7,'нажми и держи'),
 t('head-width',62,7,'символов'),t('head-font',73,7,'глифы в PT Mono'),
 {id:'rule',type:'line',x:2,y:8,width:94}
 ];
 variants.slice(page*perPage,(page+1)*perPage).forEach(([name,left,right,rest='[SSH]'],row)=>{
  const i=page*perPage+row;
  const y=10+row*2,held=left+'SSH'+right;
  scene.push(t('name-'+i,2,y,name),{...t('sample-'+i,23,y,rest==='[SSH]'?held:rest+' → '+held)},
   {id:'test-'+i,type:'button',x:41,y,width:15,text:rest,heldText:held,label:'проверить '+name,
    onActivate:()=>{status='выбран образец: '+held;draw();}},
   t('width-'+i,62,y,String([...held].length)),
   t('font-'+i,73,y,hasPtMonoGlyph(left)&&hasPtMonoGlyph(right)?'есть':'подстановка'));
 });
 scene.push(t('status',2,32,status,94),t('note',2,34,'«подстановка»: скобок нет в PT Mono, их рисует запасной шрифт.'),
 t('note2',2,36,'каждая скобка — отдельная клетка с центровкой, без сжатия.'));
 frame.render(scene);frame.element.querySelector('.grid')?.remove();
 if(grid){const el=document.createElement('div');el.className='grid';frame.element.append(el);}
}
draw();

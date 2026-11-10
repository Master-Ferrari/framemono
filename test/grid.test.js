import test from 'node:test';
import assert from 'node:assert/strict';
import { Grid, textWidth, fitText, wrapText } from '../src/grid.js';
test('Cyrillic and combining marks occupy stable cells',()=>{
  assert.equal(textWidth('озу 2,4/3,0'),11);
  assert.equal(textWidth('e\u0301'),1);
  assert.equal(textWidth('界'),2);
  assert.equal(textWidth('👩‍💻'),2);
});
test('writes clip without wrapping into unrelated rows',()=>{
  const grid=new Grid(4,2);grid.write(-2,0,'abcdef');grid.write(3,1,'xyz');
  assert.equal(grid.toString(),'cdef\n   x');
});
test('wide glyph is erased atomically when either cell is overwritten',()=>{
  const grid=new Grid(4,1);grid.write(0,0,'界a');grid.write(1,0,'b');
  assert.equal(grid.toString(),' ba');
  grid.clear().write(0,0,'界a').write(0,0,'b');assert.equal(grid.toString(),'b a');
});
test('wide glyph never leaves half a glyph at the edge',()=>{
  assert.equal(new Grid(3,1).write(2,0,'界').toString(),'');
  assert.equal(fitText('a界b',3),'a界');
  assert.equal(fitText('a界b',3,true),'a…');
});
test('wrapping counts display cells and preserves explicit blank lines',()=>{
  assert.deepEqual(wrapText('абвг\n\n界z',2),['аб','вг','','界','z']);
});
test('invalid dimensions and coordinates fail early',()=>{
  assert.throws(()=>new Grid(0,2),RangeError);
  assert.throws(()=>new Grid(2,2).write(.5,0,'x'),TypeError);
  assert.throws(()=>wrapText('x',0),RangeError);
});

test('all UI bracket variants keep SSH in the same five cells',()=>{
 for(const [left,right] of ['[]','［］','【】','〖〗','〔〕','⟦⟧','「」','『』','⌈⌉','⌊⌋']){
  const grid=new Grid(5,1).write(0,0,left+'SSH'+right);
  assert.equal(textWidth(left+'SSH'+right),5);
  assert.equal(grid.cells[0][1].glyph,'S');
  assert.equal(grid.toString(),left+'SSH'+right);
 }
});

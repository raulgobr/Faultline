// Letters and figures on the ground and on the lit signs of the airport, as strokes in
// a unit cell: x0 y0 x1 y1, y up. Five strokes each, so that the shader finds a letter
// by its place in `order`: the figures first.
const letters={
  0:[[0,0,0,1],[1,0,1,1],[0,0,1,0],[0,1,1,1]],1:[[.5,0,.5,1],[.18,.82,.5,1]],
  2:[[0,1,1,1],[1,1,1,.56],[1,.56,0,.44],[0,.44,0,0],[0,0,1,0]],3:[[0,1,1,1],[1,1,1,0],[0,0,1,0],[.2,.52,1,.52]],
  4:[[0,1,0,.38],[0,.38,1,.38],[.76,1,.76,0]],5:[[0,1,1,1],[0,1,0,.55],[0,.55,1,.55],[1,.55,1,0],[0,0,1,0]],
  6:[[0,0,0,1],[0,1,1,1],[0,.55,1,.55],[1,.55,1,0],[0,0,1,0]],7:[[0,1,1,1],[1,1,.36,0]],
  8:[[0,0,0,1],[1,0,1,1],[0,0,1,0],[0,1,1,1],[0,.52,1,.52]],9:[[1,0,1,1],[0,1,1,1],[0,1,0,.46],[0,.46,1,.46],[0,0,1,0]],
  A:[[0,0,0,.8],[1,0,1,.8],[0,.8,.5,1],[.5,1,1,.8],[0,.42,1,.42]],B:[[0,0,0,1],[0,1,.86,1],[0,.52,1,.52],[0,0,.86,0],[1,.08,1,.92]],
  T:[[.5,0,.5,1],[0,1,1,1]],R:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[0,.5,1,.5],[.42,.5,1,0]],
  F:[[0,0,0,1],[0,1,1,1],[0,.54,.8,.54]],L:[[0,0,0,1],[0,0,1,0]],'-':[[.1,.5,.9,.5]],C:[[0,0,0,1],[0,1,1,1],[0,0,1,0]],
  N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]],P:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[0,.5,1,.5]],H:[[0,0,0,1],[1,0,1,1],[0,.5,1,.5]],
  '<':[[0,.5,1,.5],[0,.5,.45,.95],[0,.5,.45,.05]],'>':[[0,.5,1,.5],[1,.5,.55,.95],[1,.5,.55,.05]]
}
const order='0123456789ABTRFL-CNPH<>',STROKES=5,BLANK=31
const all=[...order].flatMap(c=>Array.from({length:STROKES},(_,i)=>letters[c][i]??letters[c][0]))
export const glyph=c=>order.indexOf(c)
// A lit panel of a sign carries its words in its colour: the kind of sign in four bits,
// then up to four letters of five bits. fieldSign() in airfield-ground.js reads them.
export const FIELD_SIGN=900,SIGN={RUNWAY:0,PLACE:1,WAY:2,METRES:3}
export const signCode=(kind,text)=>[0,1,2,3].reduce((n,i)=>n*32+(text[i]&&text[i]!==' '?glyph(text[i]):BLANK),kind)
export const lettersGLSL=`
const int FIELD_GLYPHS=${order.length};
const vec4 FIELD_STROKE[${all.length}]=vec4[${all.length}](${all.map(s=>`vec4(${s.map(v=>v.toFixed(2)).join()})`).join()});
// Distance to the strokes of one letter in a box of these metres.
float fieldLetter(vec2 p,int which,vec2 box){
  float sd=1e3;
  for(int i=0;i<${STROKES};i++){
    vec4 s=FIELD_STROKE[which*${STROKES}+i]*box.xyxy;
    sd=min(sd,strokeAt(p,s.xy,s.zw));
  }
  return sd;
}
`

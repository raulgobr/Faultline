// Reads index.html into a small model of a page, so that the real HUD code runs
// against the real markup in Node. It knows what src/ uses: classes, attributes,
// styles, text, innerHTML and simple selectors. It draws nothing. Every element
// counts how often something about it really changed.
import {readFileSync} from 'node:fs'

const VOID=new Set(['meta','link','input','br','img'])
const camel=name=>name.replace(/-(\w)/g,(_,c)=>c.toUpperCase())
const dashed=name=>name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())

class Node{
  constructor(tag,attributes={}){
    this.tagName=tag.toUpperCase()
    this.attributes=new Map(Object.entries(attributes))
    this.content=[] // text and elements in their order
    this.parentNode=null
    this.changes=0
    this.listeners={}
    this.style=styleOf(this)
    this.dataset=new Proxy({},{
      get:(_,key)=>this.attributes.get('data-'+dashed(String(key))),
      set:(_,key,value)=>{this.setAttribute('data-'+dashed(key),value);return true}
    })
    this.classList={
      contains:name=>this.className.split(' ').includes(name),
      toggle:(name,on=!this.classList.contains(name))=>{
        const rest=this.className.split(' ').filter(n=>n&&n!==name)
        this.className=(on?[...rest,name]:rest).join(' ')
        return on
      },
      add:name=>this.classList.toggle(name,true),
      remove:name=>this.classList.toggle(name,false)
    }
  }
  getAttribute(name){return this.attributes.get(name)??null}
  setAttribute(name,value){
    if(this.attributes.get(name)===String(value))return
    this.attributes.set(name,String(value))
    this.changes++
  }
  removeAttribute(name){if(this.attributes.delete(name))this.changes++}
  get id(){return this.getAttribute('id')??''}
  get className(){return this.getAttribute('class')??''}
  set className(value){if(value!==this.className)this.setAttribute('class',value)}
  get hidden(){return this.attributes.has('hidden')}
  set hidden(on){on?this.setAttribute('hidden',''):this.removeAttribute('hidden')}
  get children(){return this.content.filter(n=>n instanceof Node)}
  get firstElementChild(){return this.children[0]??null}
  get lastElementChild(){return this.children.at(-1)??null}
  get textContent(){return this.content.map(n=>typeof n==='string'?n:n.textContent).join('')}
  set textContent(value){this.fill([String(value)])}
  get innerHTML(){return this.html??''}
  set innerHTML(html){this.html=html;this.fill(parse(html).content)}
  fill(content){
    this.content=content
    for(const n of content)if(n instanceof Node)n.parentNode=this
    this.changes++
  }
  append(...nodes){this.fill([...this.content,...nodes])}
  replaceChildren(...nodes){this.fill(nodes)}
  get options(){return this.querySelectorAll('option')}
  querySelectorAll(selector){return this.children.flatMap(n=>[...(matches(n,selector)?[n]:[]),...n.querySelectorAll(selector)])}
  querySelector(selector){return this.querySelectorAll(selector)[0]??null}
  closest(selector){return matches(this,selector)?this:this.parentNode?.closest?.(selector)??null}
  // What somebody would see: nothing inside a hidden element.
  get shown(){return !this.hidden&&(this.parentNode?.shown??true)}
  // Changes to this element and everything in it.
  get total(){return this.changes+this.children.reduce((sum,n)=>sum+n.total,0)}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)}
  send(type,data={}){for(const fn of this.listeners[type]??[])fn({target:this,preventDefault(){},...data})}
  click(){this.onclick?.({target:this,button:0});this.send('click')}
  getContext(){return this.context??=canvasOf(this)}
  getBoundingClientRect(){return {left:0,top:0,right:0,bottom:0,width:0,height:0}}
  focus(){if(globalThis.document)globalThis.document.activeElement=this}
  blur(){if(globalThis.document?.activeElement===this)globalThis.document.activeElement=null}
  showModal(){this.open=true}
  close(){this.open=false}
}
function styleOf(node){
  const values={setProperty(key,value){if(values[key]!==value){values[key]=value;node.changes++}}}
  return new Proxy(values,{set(_,key,value){values.setProperty(key,value);return true}})
}
// Drawing does nothing, text is six pixels wide a letter. What was written stays.
function canvasOf(canvas){
  const own={canvas,texts:[],createRadialGradient:()=>({addColorStop(){}}),measureText:text=>({width:text.length*6}),
    fillText(text,x,y){this.texts.push({text,x,y})}}
  return new Proxy(own,{get:(o,key)=>o[key]??(()=>{})})
}
function matches(node,selector){
  return selector.split(',').some(one=>{
    const [,tag,rest]=one.trim().match(/^([\w-]*)(.*)$/)
    if(tag&&node.tagName!==tag.toUpperCase())return false
    return [...rest.matchAll(/:not\((.+?)\)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:="?([^"\]]*)"?)?\]|:(\w+)/g)].every(
      ([,not,name,id,attribute,value])=>not?!matches(node,not):name?node.classList.contains(name):id?node.id===id:
        attribute?node.attributes.has(attribute)&&(value===undefined||node.getAttribute(attribute)===value):true)
  })
}
const entities={amp:'&',lt:'<',gt:'>',quot:'"',nbsp:' '}
const plain=text=>text.replace(/&(\w+);/g,(all,name)=>entities[name]??all)
export function parse(html){
  const root=new Node('root'),open=[root]
  for(const [,comment,closing,tag,attributes,self,text] of
    html.matchAll(/<!--([^]*?)-->|<(\/?)([a-zA-Z][\w-]*)((?:[^>"]|"[^"]*")*?)(\/?)>|([^<]+)/g)){
    const parent=open.at(-1)
    if(text!==undefined)parent.content.push(plain(text))
    else if(closing)while(open.length>1&&open.pop().tagName!==tag.toUpperCase());
    else if(tag&&comment===undefined){
      const node=new Node(tag,Object.fromEntries([...attributes.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)]
        .map(([,name,value=''])=>[name,plain(value)])))
      node.parentNode=parent
      parent.content.push(node)
      if(!self&&!VOID.has(tag))open.push(node)
    }
  }
  return root
}

// Puts the page in place of a browser until the test ends. `coarse` is a
// touch screen.
export function openPage(t,{coarse=false,width=1879,height=922}={}){
  const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8').replace(/^\s*<!doctype[^>]*>/i,'')
  const page=parse(html),byId=new Map(),stored=new Map()
  for(const node of page.querySelectorAll('[id]'))byId.set(node.id,node)
  page.body=page.querySelector('body')
  page.documentElement=page.querySelector('html')
  // Controls inside a dialog are created each time it opens.
  page.getElementById=id=>byId.get(id)??page.querySelector('#'+id)
  page.createElement=tag=>new Node(tag)
  const listener={addEventListener(){},removeEventListener(){}}
  const matchMedia=query=>({matches:/coarse/.test(query)?coarse:false,...listener})
  // The physics library takes the clock from the window as soon as there is one.
  const globals={document:page,window:{...listener,matchMedia,performance},matchMedia,innerWidth:width,innerHeight:height,
    HTMLButtonElement:class{static [Symbol.hasInstance](node){return node?.tagName==='BUTTON'}},
    localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)}}
  for(const [key,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
    t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key]})
  }
  return page
}

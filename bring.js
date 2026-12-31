// 前のアドレス（toukanno.github.io/maze-runner/）で遊んだ記録を、このアドレスの記録に合わせる。
// 保存はアドレスごとに分かれるので、前のアドレスのページを開き、postMessage で受け取る。
// 渡す側: toukanno/toukanno.github.io の fox-maze-move.html（対象のキーを変えたら両方を直す）
'use strict'
;(root=>{
const FROM='https://toukanno.github.io', PAGE=FROM+'/fox-maze-move.html'
const whole=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
const numbered=(prefix,count)=>new RegExp('^'+prefix+'-('+Array.from({length:count},(_,i)=>i+1).join('|')+')$')
// 大きいほうがよい記録（宝石、ハート、星）
const HIGH=[[numbered('mr-score',12),0],[numbered('mr-medal',3),1],[numbered('snow-rank',9),1],[numbered('mirror-rank',12),1],[numbered('rail-stars',12),1]]
// 小さいほうがよい記録（手数）
const LOW=[numbered('snow-best',9),numbered('rail-best',12)]
const ROUTE=numbered('mirror-best',12)
// タイムと、その走り（残像）
const TIME=/^(?:mr2-\d{1,5}|mr-dragon-[1-3])-\d{1,10}$/
const isRoute=v=>Array.isArray(v)&&v.length>0&&v.length<=5000&&v.every(i=>whole(i,0,3))
const isRun=v=>Array.isArray(v)&&v.length<=50000&&v.every(s=>Array.isArray(s)&&s.length===2&&whole(s[0],0,1e9)&&whole(s[1],0,9999))
const isTime=v=>typeof v==='number'&&v>0&&v<1e9

function parse(text){try{return typeof text==='string'?JSON.parse(text):undefined}catch{return undefined}}

/**
 * 前の記録 old のうち、今の記録より良いものだけを [キー, 文字列] で返す。
 * 形の合わないものと知らないキーは捨てる。old と get の先は書き換えない。
 */
function better(old,get){
 const out=[],now=k=>parse(get(k)??undefined)
 const put=(k,v)=>out.push([k,JSON.stringify(v)])
 let fresh=true
 for(let i=1;i<=12;i++)if((now('mr-score-'+i)??-1)>=0)fresh=false
 for(const k of Object.keys(old)){
 const v=parse(old[k]),mine=now(k)
 const high=HIGH.find(([key])=>key.test(k))
 if(high){if(whole(v,high[1],3)&&!(mine>=v))put(k,v)}
 else if(LOW.some(key=>key.test(k))){if(whole(v,1,99999)&&!(mine>0&&mine<=v))put(k,v)}
 else if(ROUTE.test(k)){if(isRoute(v)&&!(Array.isArray(mine)&&mine.length&&mine.length<=v.length))put(k,v)}
 else if(TIME.test(k)){
 if(!isTime(v)||mine>0&&mine<=v)continue
 put(k,v)
 // 走りはタイムと組なので、タイムを入れ替えたときだけ一緒に替える
 const run=parse(old[k+'-race'])
 if(isRun(run))put(k+'-race',run)
 }
 else if(k==='mr-stage'){if(fresh&&whole(v,1,12))put(k,v)}
 else if(k==='mr-coat'){if(mine===undefined&&whole(v,0,11)){put(k,v);put('mr-silver',v===3)}}
 else if(k==='mr-silver'){if(v===true&&!('mr-coat' in old)&&mine===undefined&&now('mr-coat')===undefined)put(k,v)}
 else if(k==='mr-ghost'||k==='mr-muted'){if(mine===undefined&&typeof v==='boolean')put(k,v)}
 }
 return out
}

/** 全部書けたときだけ残す。途中で書けなくなったら、書いた分を元に戻す。 */
function write(changes,store){
 const before=changes.map(([k])=>[k,store.getItem(k)])
 try{for(const [k,v] of changes)store.setItem(k,v)}
 catch(error){
 for(const [k,v] of before)try{v===null?store.removeItem(k):store.setItem(k,v)}catch{}
 throw error}
}

const cleared=get=>{
 let n=0
 for(const [prefix,count,min] of [['mr-score-',12,0],['mr-medal-',3,1],['snow-rank-',9,1],['mirror-rank-',12,1],['rail-stars-',12,1]])
 for(let i=1;i<=count;i++)if((parse(get(prefix+i)??undefined)??-1)>=min)n++
 return n
}

/** 前のアドレスのページを開いて受け取る。ボタンを押した処理の中から呼ぶ（でないと新しいタブが止められる）。 */
function bring(){
 return new Promise((done,fail)=>{
 const tab=window.open(PAGE,'_blank')
 if(!tab)return fail(new Error('新しいタブを開けませんでした。ポップアップを許可して、もう一度押してください。'))
 const end=(settle,value)=>{clearTimeout(limit);clearInterval(watch);removeEventListener('message',receive);settle(value)}
 const missed=()=>end(fail,new Error('記録を受け取れませんでした。もう一度押してください。'))
 const limit=setTimeout(missed,60000)
 let closed=0
 const watch=setInterval(()=>{if(tab.closed&&++closed>2)missed()},500)
 function receive(event){
 if(event.origin!==FROM||event.source!==tab)return
 const data=event.data
 if(data?.app!=='fox-maze'||data.version!==1||!data.records||typeof data.records!=='object')return
 try{
 const found=Object.keys(data.records).length,get=k=>localStorage.getItem(k)
 const changes=better(data.records,get)
 write(changes,localStorage)
 try{localStorage.setItem('mr-moved','true')}catch{}
 end(done,{found,changed:changes.length,cleared:cleared(get)})
 }catch{end(fail,new Error('このブラウザに保存できませんでした。空き容量や保存の設定を確かめてください。'))}
 }
 addEventListener('message',receive)
 })
}
const message=r=>!r.found?'前のアドレスには、このブラウザで遊んだ記録がありませんでした。':r.changed?'前の記録を引き継ぎました。今のクリアは '+r.cleared+' / 48 面です。':'新しく加わる記録はありませんでした。今の記録はそのままです。'

root.bringRecords={bring,message,better,write,cleared}
})(globalThis)

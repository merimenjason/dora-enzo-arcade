// Tile numbers are column × 10 + row. Every crossing ends at the bus stop.
export const stages=[
 {name:'School run',route:[2,12,13,23,24,34,44,54,55],paws:[[22,31],[23,41],[23,34],[44,11],[34,54],[55,32],[54,12],[55,22]]},
 {name:'Playground bend',route:[3,13,12,22,32,33,43,44,54,55],paws:[[22,41],[12,32],[33,14],[32,43],[33,44],[44,12],[54,33],[54,31],[55,14]]},
 {name:'The long way home',route:[4,14,13,23,22,32,42,43,53,54,55],paws:[[13,41],[22,51],[23,32],[32,42],[32,43],[53,13],[53,54],[54,42],[55,13],[55,24]]}
];

export const col = (n:number) => Math.floor(n/10)
export const row = (n:number) => n%10
export const valid = (n:number) => Number.isInteger(n) && n>=0 && n<=55 && row(n)<6
export const dist = (a:number,b:number) => (col(a)-col(b))**2+(row(a)-row(b))**2
export const center = (n:number) => [820+col(n)*81-row(n)*66,410+col(n)*19+row(n)*38]
export const savedCount = (stage:number,t:number) => Math.min(3,Math.max(0,4+t-stages[stage].route.length))

export function forecast(stage:number,t:number,n:number){
 const {route,paws}=stages[stage]
 const pos=route.indexOf(n)
 return paws.reduce((sum,pair,i)=>sum+Number(i>=t&&pos>i&&pos<=i+3&&pair.includes(n)),0)
}

// An unplaced laser leaves the original predictions intact. A box is a free action.
export function resolveTurn(stage:number,t:number,tool:number,choice:number|null,cover:number|null){
 const {route,paws:schedule}=stages[stage]
 const paws=schedule[t]?.slice()??[]
 if(choice!==null && paws.length){
  if(tool===0)paws[dist(paws[0],choice)<=dist(paws[1],choice)?0:1]=choice
  if(tool===1)paws.fill(choice)
 }
 const hits=route.slice(t+1,t+4).filter(n=>paws.includes(n)&&n!==cover)
 return {paws,cover,hits}
}

export function readStage(value:string|null){
 const n=Number(value)
 return Number.isInteger(n)&&n>=0&&n<stages.length?n:0
}

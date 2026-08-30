import type { ScoreReport } from "@poi/shared";
export interface EvidenceEvent {type:string;payload:unknown;createdAt:Date;}
const clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n*10)/10));
export function deterministicReport(events:EvidenceEvent[],previousOverall:number|null):ScoreReport{
  const byType=new Map<string,number>();for(const event of events)byType.set(event.type,(byType.get(event.type)??0)+1);
  const chats=events.filter(e=>e.type==="CHAT");const code=events.filter(e=>e.type==="CODE_UPDATE");const board=events.filter(e=>e.type==="WHITEBOARD");const notes=events.filter(e=>e.type==="NOTES_UPDATE");const reactions=events.filter(e=>e.type==="REACTION");
  const text=chats.map(e=>JSON.stringify(e.payload)).join(" ");const reasoningTerms=(text.match(/because|therefore|assume|trade.?off|hypothesis|evidence|constraint|alternative|verify/gi)??[]).length;
  const questions=(text.match(/\?/g)??[]).length;const corrections=(text.match(/fix|correct|debug|mistake|revise|change/gi)??[]).length;const total=Math.max(1,events.length);
  const metrics={
    problemSolving:clamp(42+code.length*2.5+board.length*1.5+reasoningTerms*1.2),
    logicalThinking:clamp(45+reasoningTerms*2+notes.length),
    creativity:clamp(40+board.length*3+questions*1.5+new Set(events.map(e=>e.type)).size*2),
    leadership:clamp(38+chats.length*1.2+reactions.length+Math.min(15,questions*2)),
    communication:clamp(42+Math.min(35,text.length/180)+reasoningTerms),
    consistency:clamp(50+Math.min(30,total/3)),
    adaptability:clamp(42+corrections*4+Math.min(18,new Set(events.map(e=>e.type)).size*2)),
    accuracy:clamp(50+reasoningTerms*1.5+corrections),
    efficiency:clamp(58+Math.min(20,code.length*2)-Math.max(0,total-180)/10),
    learningSpeed:clamp(45+corrections*3+questions*2),
    pressureHandling:clamp(52+Math.min(25,total/4))
  };
  const overall=Object.values(metrics).reduce((a,b)=>a+b,0)/Object.values(metrics).length;
  const sorted=Object.entries(metrics).sort((a,b)=>b[1]-a[1]);const strengths=sorted.slice(0,3).map(([key,value])=>`${label(key)} was demonstrated consistently (${value.toFixed(0)}/100).`);const weaknesses=sorted.slice(-3).reverse().map(([key,value])=>`${label(key)} has the clearest improvement opportunity (${value.toFixed(0)}/100).`);
  const direction=previousOverall===null?"This establishes the participant's first verified performance baseline.":overall>=previousOverall?`Performance improved by ${(overall-previousOverall).toFixed(1)} points compared with the previous session.`:`Performance was ${(previousOverall-overall).toFixed(1)} points below the previous session and should be reviewed against challenge difficulty.`;
  return {summary:`The participant generated ${events.length} verifiable live events across ${new Set(events.map(e=>e.type)).size} activity types. ${direction}`,strengths,weaknesses,mistakes:corrections?[]:["Few explicit corrections or verification steps were visible in the event record."],suggestions:["State assumptions before committing to a solution.","Explain trade-offs while coding or drawing, not only after completion.","Use short verification checkpoints throughout the session."],improvementPlan:["Complete one timed reasoning room each week.","Review the replay and identify one unsupported decision.","Repeat a similar challenge and compare the metric trend."],confidence:clamp(55+Math.min(40,total/3)),metrics};
}
function label(value:string){return value.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase());}

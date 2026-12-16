import {test} from "node:test";
import assert from "node:assert/strict";
import {generalResearch} from "../src/general.mjs";
import {convert, recipes, choose} from "../src/conversion.mjs";
import {sourceGroups,searchSources} from "../src/research-sources.ts";

const first = async ({texts}) => texts.map((_,i) => 10-i);
const route = {run_id:crypto.randomUUID(),trace_id:crypto.randomUUID(),ranking:[{source_id:"worldbank"},{source_id:"eurostat"}]};
const question = "What was Germany's population in 2023?";
const proposal = "Look up resident population. USA|INVALID|2020";
const input = async (source,q) => (await convert(source,q,proposal,first)).terms;
test("every source has a conversion rule",()=>{
  assert.deepEqual(Object.keys(recipes).sort(),sourceGroups.flatMap(g=>g.tools.map(t=>t.id)).sort());
});
test("country and year stay grounded through the HTTP boundary",async t=>{
  const query = await input("worldbank",question);
  assert.equal(query,"DEU|SP.POP.TOTL|2023");
  assert.equal(await input("eurostat",question),"demo_pjan|DE|2023");
  assert.equal(await input("worldbank","France and Germany population"),"");
  assert.equal(await input("eurostat","Germany population"),"");
  let url;
  t.mock.method(globalThis,"fetch",async u=>{url=u;return Response.json([{},[]]);});
  await searchSources(sourceGroups.flatMap(g=>g.tools).find(t=>t.id==="worldbank"),query,new Set());
  assert.equal(url.pathname,"/v2/country/DEU/indicator/SP.POP.TOTL");
  assert.equal(url.searchParams.get("date"),"2023");
});
test("validate inputs before dispatch",async()=>{
  assert.equal(await input("nws","Weather at 91,-78"),"");
  assert.equal(await input("openmeteo","Weather at 35.99, -78.90"),"35.99|-78.90");
  assert.equal(await input("bls","CPI series CUUR0000SA0"),"CUUR0000SA0");
  assert.equal(await input("oecd","find GDP"),"");
  assert.equal(await input("usgs","2023-02-29 to 2023-03-01"),"");
  assert.equal(await input("usgs","2023-03-02 to 2023-03-01"),"");
  assert.equal(await input("usgs","2023-03-01 to 2023-03-02 magnitude 5.5"),"2023-03-01|2023-03-02|5.5");
  await assert.rejects(choose(async()=>[NaN,0],"q",[["a","a"],["b","b"]]));
});
test("a proposed conclusion becomes ranked term candidates",async()=>{
  const result=await convert("wikipedia","How popular is tap dancing?","Tap dancing is very popular worldwide.",first);
  assert.equal(result.terms,"popular tap dancing");
  const expanded=await convert("wikipedia","How popular is tap dancing?","Tap dancing participation surveys",first);
  assert.ok(expanded.candidates.length>1);
});
for(const finish of [true,false]) test("review selects "+(finish?"finish":"continue"),async()=>{
  const calls=[];
  const ask=async x=>{
    if(x.action==="propose"){calls.push(x.plan);return proposal;}
    if(x.action==="reflect") return "Review of available evidence";
    if(x.texts[0].startsWith("The evidence")) return finish?[0,1]:[1,0];
    return first(x);
  };
  const run=await generalResearch(question,route,ask,()=>{},false,"Initial plan",async tool=>[
    {title:"Population",url:"https://example.org/"+tool.id,excerpt:"Population estimate"}]);
  assert.equal(run.attempts.length,finish?1:3);
  assert.equal(run.answer,"Population estimate");
  if(!finish) assert.equal(calls[1],"Review of available evidence");
});
test("low memory bypasses generation and missing coordinates never dispatch",async()=>{
  for(const low of [true,false]){
    const sent=[];
    await generalResearch("Weather here",{...route,ranking:[{source_id:"nws"}]},async x=>{
      if(low || x.label?.includes("NWS")) assert.fail("unexpected model call");
      return x.action==="score"?first(x):"Try 33,-79";
    },()=>{},low,"",async tool=>{sent.push(tool.id);return [];});
    assert.deepEqual(sent,["wikipedia"]);
  }
});

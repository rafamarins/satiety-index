import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../src/site-worker.js';
import {propertyMessage, askOpener} from './property-handoff.js';
import {propertyCopy} from './property-copy.js';
import {checkerTitle} from './property-title.js';
import {resolveRoute} from './home-truths-navigation.js';
import {languages} from './home-truths-ui.js';

const origin = 'https://example.org';
const post = (body, from=origin) => worker.fetch(new Request(origin+'/outros/home-veritas/property', {
  method:'POST', headers:{origin:from,'Content-Type':'application/json'}, body:JSON.stringify(body),
}), {});
const point = {x:1757000,y:5920000};
const rings = [[[1756990,5919990],[1756990,5920010],[1757010,5920010],[1757010,5919990],[1756990,5919990]]];
const feature = (attributes,geometry) => ({attributes,geometry});
const site = feature({territorial_authority:'Auckland'},{rings});
const address = feature({address_id:42,full_address:'1 Test Street, Example',other:'ignored'},point);
const hit = feature({OBJECTID:2});
const level = SusceptibilityValue => feature({SusceptibilityValue});

function services(t, overrides={}) {
  const fixtures = {
    LINZ_NZ_Addresses:[address],
    LINZ_NZ_Property_Boundaries:[site],
    LINZ_NZ_Building_Outlines:[feature({OBJECTID:3},{rings})],
    Overland_Flow_Paths:[], Flood_Plains:[hit], Flood_Prone_Areas:[],
    Stormwater_Pipe:[], Shallow_Landslide_Susceptibility:[level('Very Low'),level('High')],
    Unitary_Plan_Base_Zone:[feature({ZONE:18})],
    metadata:{fields:[{name:'ZONE',domain:{codedValues:[{code:18,name:'Residential - Mixed Housing Suburban Zone'}]}}]},
    ...overrides,
  };
  const calls = {};
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    const name = init.body ? url.split('/').at(-4) : 'metadata';
    calls[name] = {url,params:Object.fromEntries(init.body || [])};
    const data = fixtures[name];
    if (data instanceof Error) throw data;
    return Response.json(Array.isArray(data) ? {features:data} : data);
  });
  return calls;
}

test('Auckland is directly reachable with complete copy in every guide language',()=>{
  assert.equal(resolveRoute('#/auckland').kind,'auckland');
  for (const {code} of languages) {
    assert(checkerTitle[code]);
    assert.deepEqual(Object.keys(propertyCopy[code]).sort(),Object.keys(propertyCopy.en).sort());
    assert.equal(propertyCopy[code].classes.length,5);
    assert(Object.values(propertyCopy[code]).every(Boolean));
  }
});

test('rejects unbounded queries, caller geometry, unsupported methods and cross-origin traffic',async t=>{
  const calls = services(t);
  for (const data of [{query:'Lorne'},{query:'1 Test%'},{query:'1 X_Street'},{id:0},{id:1,geometry:point},{query:'1 '+'a'.repeat(1500)}]) {
    assert.equal((await post(data)).status,400);
  }
  assert.equal((await post({id:42},'https://other.invalid')).status,403);
  assert.equal((await worker.fetch(new Request(origin+'/outros/home-veritas/property'),{})).status,405);
  assert.deepEqual(calls,{});
});

test('limits current Auckland suggestions, escapes quotes, strips extra fields and requires selection',async t=>{
  const calls = services(t,{LINZ_NZ_Addresses:[address,feature({address_id:43,full_address:'1 Test Street, Elsewhere'})]});
  const response = await post({query:"2/1 O’Nēill Street"});
  assert.match(response.headers.get('cache-control'),/no-store/);
  const {matches} = await response.json();
  assert.deepEqual(matches[0],{id:42,label:'1 Test Street, Example'});
  assert.equal(matches.length,2);
  assert.deepEqual(Object.keys(calls),['LINZ_NZ_Addresses']);
  const {params,url} = calls.LINZ_NZ_Addresses;
  assert(!url.includes('NEILL'));
  assert.equal(params.resultRecordCount,'8');
  assert.match(params.where,/territorial_authority='Auckland'.*address_number=1 AND .*LIKE '2\/1 O''NEILL STREET%'/);
});

test('indistinguishable addresses require manual review',async t=>{
  services(t,{LINZ_NZ_Addresses:[address,address]});
  assert.deepEqual(await (await post({query:'1 Test'})).json(),{manual:true});
});

test('empty search, stale selection and service failure remain distinct',async t=>{
  services(t,{LINZ_NZ_Addresses:[]});
  assert.deepEqual((await (await post({query:'1 Test'})).json()).matches,[]);
  assert.equal((await post({id:42})).status,404);
  t.mock.restoreAll();
  services(t,{LINZ_NZ_Addresses:{error:{code:500}}});
  assert.equal((await post({query:'1 Test'})).status,503);
});

test('a single bounded polygon drives the checks, zoning uses the address point and live code domain',async t=>{
  const calls = services(t);
  const data = await (await post({id:42})).json();
  assert.deepEqual(data.rings,rings);
  assert.deepEqual(data.outlines,[rings]);
  assert.deepEqual(data.checks.flow,{status:'mapped',path:'no-match',plain:'mapped',ponding:'no-match'});
  assert.deepEqual(data.checks.landslide,{status:'mapped',level:'High'});
  assert.equal(data.checks.stormwater.status,'no-match');
  assert.match(data.checks.zoning.label,/Mixed Housing/);
  assert.deepEqual(JSON.parse(calls.Unitary_Plan_Base_Zone.params.geometry),point);
  assert.deepEqual(JSON.parse(calls.Flood_Plains.params.geometry),{rings});
  assert.equal(calls.Flood_Plains.params.returnGeometry,'false');
  assert.equal(calls.Flood_Plains.params.inSR,'2193');
  assert(Number.isFinite(Date.parse(data.checked)));
});

test('uncertain boundaries stop before any hazard lookups',async t=>{
  for (const boundary of [[],[site,site],{features:[site],exceededTransferLimit:true},
    [feature(site.attributes,{rings:[[[0,0],[1,1],[2,0],[0,0]]]})]]) {
    const calls = services(t,{LINZ_NZ_Property_Boundaries:boundary});
    const result = await (await post({id:42})).json();
    assert(result.manual);
    assert.equal(result.checks,undefined);
    assert.equal(Object.keys(calls).length,2);
    t.mock.restoreAll();
  }
});

test('a partial flood lookup, ambiguous zoning and failed building service are inconclusive',async t=>{
  services(t,{
    Flood_Plains:{error:{code:500}}, Stormwater_Pipe:[hit],
    LINZ_NZ_Building_Outlines:new Error('timeout'),
    Shallow_Landslide_Susceptibility:[level('Low')],
    Unitary_Plan_Base_Zone:[feature({ZONE:18}),feature({ZONE:27})],
  });
  const {outlines,checks} = await (await post({id:42})).json();
  assert.equal(outlines,null);
  assert.equal(checks.flow.status,'unknown');
  assert.equal(checks.stormwater.status,'mapped');
  assert.equal(checks.zoning.status,'unknown');
  assert.deepEqual(checks.landslide,{status:'no-match',level:'Low'});
});

test('absent, unrecognised or truncated classes never become negatives',async t=>{
  for (const slopes of [[],[level('Unclassified')],{features:[level('Low')],exceededTransferLimit:true}]) {
    services(t,{Shallow_Landslide_Susceptibility:slopes,Stormwater_Pipe:{features:[],exceededTransferLimit:true},
      Overland_Flow_Paths:new Error('timeout'),Unitary_Plan_Base_Zone:[feature({ZONE:999})]});
    const {checks} = await (await post({id:42})).json();
    assert.equal(checks.landslide.status,'unknown');
    assert.equal(checks.zoning.status,'unknown');
    assert.equal(checks.stormwater.status,'unknown');
    assert.equal(checks.flow.path,'unknown');
    assert.equal(checks.flow.status,'mapped');
    t.mock.restoreAll();
  }
});

test('Ask receives only the v1 allowlist on explicit action, once per opening, never after cancellation', t=>{
  const checks = {flow:{status:'mapped',point},landslide:{status:'no-match'},address,zoning:{status:'injected'}};
  const expected = {type:'veritas:property',version:1,region:'auckland',checks:[
    {id:'flow',status:'mapped'},{id:'landslide',status:'no-match'},
    {id:'stormwater',status:'unknown'},{id:'zoning',status:'unknown'},
  ]};
  assert.deepEqual(propertyMessage(checks),expected);
  globalThis.location = {origin};
  t.after(()=>{delete globalThis.location;});
  const messages = [];
  const frame = Object.assign(new EventTarget(),{
    contentWindow:{postMessage:(data,target)=>messages.push([data,target])},hasAttribute(){return !!this.src;},
  });
  const dialog = Object.assign(new EventTarget(),{showModal(){this.open=true;},close(){this.open=false;this.dispatchEvent(new Event('close'));}});
  const button = {focus(){},setAttribute(){}};
  const open = askOpener(frame,dialog,button);
  open(button,checks);
  assert.equal(frame.src,'./ask/?embed=1');
  assert.deepEqual(messages,[]);
  dialog.close();
  frame.dispatchEvent(new Event('load'));
  open(button);
  assert.deepEqual(messages,[[{type:'veritas:pause'},origin]]);
  dialog.close();
  open(button,checks);
  frame.dispatchEvent(new Event('load'));
  assert.deepEqual(messages.slice(2),[[expected,origin]]);
  const newFrame = Object.assign(new EventTarget(),{contentWindow:frame.contentWindow,hasAttribute(){return !!this.src;}});
  askOpener(newFrame,dialog,button)(button,checks);
  newFrame.dispatchEvent(new Event('load'));
  assert.deepEqual(messages.slice(3),[[expected,origin]]);
});

test('empty results outside published pipe extent stay unknown even with complete flood queries',async t=>{
  const west = 1709000;
  const shifted = rings.map(ring=>ring.map(([x,y])=>[x-point.x+west,y]));
  services(t,{
    LINZ_NZ_Addresses:[feature(address.attributes,{x:west,y:point.y})],
    LINZ_NZ_Property_Boundaries:[feature(site.attributes,{rings:shifted})],
    LINZ_NZ_Building_Outlines:[], Flood_Plains:[],
  });
  const data = await (await post({id:42})).json();
  assert.equal(data.checks.stormwater.status,'unknown');
  assert.equal(data.checks.flow.status,'no-match');
  assert.deepEqual(data.outlines,[]);
});

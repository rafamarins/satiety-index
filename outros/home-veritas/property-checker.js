import { icon } from './home-truths-icons.js';
import { aucklandFlood, geoMaps } from './hazard-maps.js';
import { checkerTitle } from './property-title.js';
import { propertyCopy } from './property-copy.js';

const sources = [
  ['NZ Addresses','3632c8130f034ff8bbfb122a50533550'],
  ['NZ Property Boundaries','4b888a6bfee2445782453c5f299bdf3a'],
  ['NZ Building Outlines','ef40ae8beaff4b6eb43f3c6971b34d1b'],
  ['Overland Flow Paths','8217a19b1079402bbd026f5a869e8eed'],
  ['Flood Plains','0d50200579364e0bb6cda2be0893fc8b'],
  ['Flood Prone Areas','0be75c47bc1a4f28b9a7745a3eba5cbf'],
  ['Shallow Landslide Susceptibility','7bc3e13a8c194946b478736afcd9d840'],
  ['Stormwater Pipe','cdea334c7ba9498c89b70977569007d7'],
  ['Unitary Plan Base Zone','232d7b39839d4616bcbfc0509e26d9b3'],
];

function sketch({rings, outlines, point}, copy) {
  const points = rings.flat();
  const xs = points.map(p=>p[0]), ys = points.map(p=>p[1]);
  const x = Math.min(...xs), y = Math.max(...ys);
  const w = Math.max(...xs)-x, h = y-Math.min(...ys);
  const scale = Math.min(340/w, 232/h);
  const left = a => (190 + (a-x-w/2)*scale).toFixed(2);
  const top = b => (136 + (y-b-h/2)*scale).toFixed(2);
  const path = shape => shape.map(ring=>'M'+ring.map(([a,b])=>left(a)+','+top(b)).join('L')+'Z').join('');
  const site = path(rings);
  const count = outlines === null ? copy.unknown : outlines.length || copy['no-match'];
  return `<figure class="property-plan">
    <svg viewBox="0 0 380 272" aria-hidden="true">
      <clipPath id="site-clip"><path d="${site}" clip-rule="evenodd"/></clipPath>
      <path d="${site}" fill="white" fill-rule="evenodd"/>
      <g clip-path="url(#site-clip)" fill="#123bfa" fill-rule="evenodd">
        ${(outlines||[]).map(shape=>`<path d="${path(shape)}"/>`).join('')}
      </g>
      <path d="${site}" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="${left(point.x)}" cy="${top(point.y)}" r="6" stroke="black" stroke-width="2" fill="#fff12d"/>
    </svg>
    <figcaption><span>${copy.boundary}</span><span>${copy.point}</span><span>${copy.outlines} · ${count}</span></figcaption>
  </figure>`;
}

function report(data, copy, {escape, sourceLink, language}) {
  const {flow, landslide, stormwater, zoning} = data.checks;
  const level = ['Very Low','Low','Moderate','High','Very High'].indexOf(landslide.level);
  const checked = new Intl.DateTimeFormat(language === 'en' ? 'en-NZ' : language,{dateStyle:'long',timeZone:'Pacific/Auckland'}).format(new Date(data.checked));
  const line = (title, status, detail, action, link) => `
    <section class="property-row">
      <div><h2>${title}</h2><strong class="is-${status}">${copy[status]}</strong></div>
      ${detail}<p>${action}</p>${sourceLink(link.label,link.url)}
    </section>`;
  const water = ['path','plain','ponding'].map(key=>`<div><dt>${copy[key]}</dt><dd>${copy[flow[key]]}</dd></div>`).join('');
  return `<div class="property-report">
    <div class="property-overview">
      <span class="eyebrow">${copy.checked} · ${checked}</span>
      <h1 id="topic-title" tabindex="-1">${escape(data.label)}</h1>
      <button type="button" data-again>${icon('arrow-left')} ${copy.retry}</button>
      ${sketch(data,copy)}
      <p>${copy.mapNote}</p>
    </div>
    <div class="property-results">
      <p>${copy.scope}</p>
      ${line(copy.flow,flow.status,`<dl>${water}</dl>`,copy.flowAction,aucklandFlood)}
      ${line(copy.landslide,landslide.status,level<0?'':`<b>${copy.classes[level]}</b>`,copy.slopeNote,geoMaps)}
      ${line(copy.stormwater,stormwater.status,'',copy.pipeAction,geoMaps)}
      ${line(copy.zoning,zoning.status,zoning.label?`<b lang="en">${escape(zoning.label)}</b>`:'',copy.zoneAction,geoMaps)}
      <p><strong>${copy.caution}</strong></p>
      <button type="button" data-ask-checks aria-haspopup="dialog" aria-controls="ask-dialog">${copy.ask} ${icon('arrow-right')}</button>
      <p class="property-note">${copy.share}</p>
    </div>
  </div>`;
}

export function mount(root, tools) {
  const {language,openAsk,escape,sourceLink,artSources} = tools;
  const copy = propertyCopy[language];
  root.innerHTML = `<div class="property-checker">
    <div class="property-search">
      <div>
        <h1 id="topic-title" tabindex="-1">${checkerTitle[language]}</h1>
        <p>${copy.intro}</p>
      </div>
      <img src="assets/home-truths/neighbourhood.webp" ${artSources('neighbourhood','(max-width:740px) 220px, 48vw')} width="1200" height="800" alt="">
      <form autocomplete="off">
        <label for="property-address">${copy.address}</label>
        <div><input id="property-address" type="text" required maxlength="120" placeholder="44 Lorne Street" spellcheck="false" autocomplete="off" aria-describedby="property-privacy">
        <button>${copy.search} ${icon('search')}</button></div>
        <p id="property-privacy" class="property-note">${copy.privacy}</p>
      </form>
      <div class="property-options"><p role="status"></p><div></div></div>
    </div>
    <div class="property-output"></div>
    <div class="property-sources">
      ${sourceLink(aucklandFlood.label,aucklandFlood.url)} ${sourceLink(geoMaps.label,geoMaps.url)}
      <details><summary>${copy.sources}</summary>
        <p>${copy.derived} © Crown copyright 2016, Toitū Te Whenua Land Information New Zealand (LINZ) ·
        ${sourceLink('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')} ·
        Auckland Council (Healthy Waters, Geospatial, WSP, Stormwater Hydraulic Modelling Team, Engineering, Assets and Technical Advisory, Plans and Places).</p>
        ${sources.map(([label,id])=>sourceLink(label,'https://www.arcgis.com/home/item.html?id='+id)).join(' ')}
      </details>
    </div>
  </div>`;
  const search = root.querySelector('.property-search');
  const form = search.querySelector('form'), input = form.querySelector('input');
  const status = search.querySelector('[role=status]'), list = status.nextElementSibling;
  const output = root.querySelector('.property-output');
  let controller;
  function reset() {
    controller?.abort();
    status.textContent = '';
    list.replaceChildren();
    form.querySelector('button').disabled = false;
  }
  async function lookup(body) {
    reset();
    controller = new AbortController();
    const {signal} = controller;
    form.querySelector('button').disabled = true;
    status.textContent = body.id ? copy.checking : copy.waiting;
    try {
      const res = await fetch('./property',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
        cache:'no-store',referrerPolicy:'no-referrer',signal,
      });
      const data = await res.json();
      if (signal.aborted) return;
      if (!res.ok) {
        status.textContent = res.status===400 ? copy.invalid : res.status===404 ? copy.empty : copy.unavailable;
      } else if (data.matches) {
        status.textContent = data.more ? copy.more : data.matches.length ? copy.choose : copy.empty;
        for (const {label,id} of data.matches) {
          const button = document.createElement('button');
          button.type = 'button';
          button.innerHTML = escape(label)+' '+icon('arrow-right');
          button.onclick = () => lookup({id});
          list.append(button);
        }
        list.firstChild?.focus();
      } else if (data.manual) {
        status.textContent = copy.manual;
      } else {
        const html = report(data,copy,tools);
        const title = search.querySelector('h1');
        title.removeAttribute('id');
        output.innerHTML = html;
        search.hidden = true;
        output.querySelector('[data-ask-checks]').onclick = event => openAsk(event.currentTarget,data.checks);
        output.querySelector('[data-again]').onclick = () => {
          output.replaceChildren();
          title.id = 'topic-title';
          search.hidden = false;
          reset();
          input.focus();
          input.select();
        };
        output.querySelector('h1').focus({preventScroll:true});
        window.scrollTo({top:0,behavior:'instant'});
      }
    } catch {
      if (!signal.aborted) status.textContent = copy.unavailable;
    } finally {
      if (!signal.aborted) form.querySelector('button').disabled = false;
    }
  }
  form.onsubmit = event => {event.preventDefault();lookup({query:input.value});};
  input.oninput = reset;
  return () => controller?.abort();
}

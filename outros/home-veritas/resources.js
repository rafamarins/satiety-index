import {roadNoise, districtPlan, resourceConsents, drainage, otagoSLUS, liquefaction, landslides} from './local-checks.js';
import {aucklandFlood, geoMaps, regionalHazards, settledClaims} from './hazard-maps.js';
import {additionalResources} from './agents-sales-reference.js';
export const resources = [
 {category:'BEFORE YOU START',title:'First-home support',description:'Check whether you can use KiwiSaver or a First Home Loan. Confirm eligibility before counting on the money.',url:'https://www.govt.nz/browse/housing-and-property/buying-or-selling-a-home/buying-your-first-home/'},
 {category:'BEFORE YOU START',title:'Can you legally buy?',description:'LINZ’s guidance on citizenship, residency and when overseas investment consent may be needed.',url:'https://www.linz.govt.nz/guidance/overseas-investment/buying-residential-property-live'},
 {category:'MONEY & ADVICE',title:'Choosing a mortgage adviser',description:'Ask which lenders an adviser works with, how they are paid and what fees you might pay.',url:'https://www.fma.govt.nz/consumer/getting-advice/mortgage-advice/'},
 {category:'THE PROPERTY RECORDS',title:'Property titles and restrictions',description:'Find title records and registered documents. Ask your lawyer to interpret easements, covenants and restrictions.',url:'https://lrs.linz.govt.nz/'},
 {category:'THE PROPERTY RECORDS',title:'What to ask the council',description:'LIM, property file, plans, consents and completion records. A LIM and a building inspection answer different questions.',url:'https://www.building.govt.nz/getting-started/your-rights-and-obligations/homeowner-rights-and-obligations/buying-a-house/what-can-the-council-tell-you-about-the-house'},
 {category:'HAZARDS & INSURANCE',title:'Natural hazards',description:'Look into flooding, coastal, earthquake and other hazards. Confirm cover for the specific address before committing.',url:'https://www.settled.govt.nz/buying-a-home/researching-the-property/understanding-the-impact-of-natural-hazards/'},
 {category:'HAZARDS & INSURANCE',title:'Previous damage & claims',description:'Check repairs and the transfer of NHC/EQC claims. A paid claim is not proof that the damage was repaired.',url:'https://www.naturalhazards.govt.nz/insurance-and-claims/claims/buying-or-selling-a-home-with-previous-claims/'},
 {category:'RENOVATIONS & CONSENTS',title:'Do I need consent?',description:'Start with MBIE’s tool, then confirm your exact project with the council. Exempt work still has requirements.',url:'https://www.canibuildit.govt.nz/'},
 {category:'RENOVATIONS & CONSENTS',title:'Building & planning approvals',description:'Check building consent, resource consent and other permissions. One approval does not replace the others.',url:'https://www.building.govt.nz/projects-and-consents/planning-a-successful-build/scope-and-design/check-if-you-need-consents'},
 {category:'RENOVATIONS & CONSENTS',title:'Completion & missing sign-off',description:'Understand a certificate of acceptance and its limits when work was done without the required building consent.',url:'https://www.building.govt.nz/projects-and-consents/sign-off-and-maintenance/completing-your-project/certificate-of-acceptance'},
 {category:'SHARED BUILDINGS',title:'Buying a unit title',description:'Disclosure statements, body corporate information, maintenance funding and shared responsibilities.',url:'https://www.unittitles.govt.nz/buying-or-selling-a-unit-title/buying-or-selling-a-unit-title/buying-a-unit-title/'},
 {category:'THE RULES THEMSELVES',title:'Building Act 2004',description:'The legislation behind building work, consents and compliance. Use the current version with professional advice.',url:'https://www.legislation.govt.nz/act/public/2004/72/en/latest/'},
 {category:'THE RULES THEMSELVES',title:'Unit Titles Act 2010',description:'The legislation on unit ownership, body corporates, financial management and disclosure obligations.',url:'https://www.legislation.govt.nz/act/public/2010/0022/latest/DLM1160440.html'},
 {category:'BEFORE YOU SIGN',title:'Understand the contract',description:'Read about the sale and purchase agreement, conditions and the commitment you are making.',url:'https://www.settled.govt.nz/buying-a-home/making-an-offer/understanding-the-sale-and-purchase-agreement-when-buying/'},
 {category:'RENOVATIONS & SAFETY',title:'Asbestos: check before disturbing',description:'Health New Zealand guidance on suspected asbestos and professional assessment or removal.',url:'https://www.healthnz.govt.nz/health-topics/keeping-healthy/healthy-homes-environments/hazardous-substances/asbestos/dealing-with-asbestos'},
];

resources.push(...additionalResources);

function addResources(category, entries) {
  resources.push(...entries.map(([{label, url}, description]) => ({
    category, title: label, url, description,
  })));
}

addResources('HAZARDS & INSURANCE', [
  [aucklandFlood, 'Enter an Auckland address to see flood plains, flood-prone areas and overland flow paths.'],
  [geoMaps, 'Explore Auckland’s flood layers under Environment → Catchments and Hydrology.'],
  [regionalHazards, 'Choose your region to find council hazard maps.'],
  [settledClaims, 'Look up settled natural hazard claims by address. Open claims do not appear on the map.'],
  [liquefaction, 'Compare liquefaction vulnerability with observations from the 2010–11 earthquakes.'],
  [landslides, 'Learn how to interpret regional landslide susceptibility before checking the slopes in GeoMaps.'],
]);

addResources('THE PROPERTY RECORDS', [
  [roadNoise, 'Use Open in Map Viewer for modelled outdoor noise from state highways and arterial roads. Most inputs date from 2018–20.'],
  [districtPlan, 'Use Property Search to compare zoning on your lot and the neighbouring section. Confirm the rules on the planning maps and in the plan.'],
  [resourceConsents, 'Check nearby development by address and date. Look for decisions as well as applications.'],
  [drainage, 'Trace public stormwater pipes and request a private drainage plan. A fee applies for private plans.'],
  [otagoSLUS, 'Search Otago’s Selected Land Use Sites for HAIL activities. The register is incomplete and a listing alone cannot confirm soil contamination.'],
]);

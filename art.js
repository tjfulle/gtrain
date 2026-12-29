// Icons and the pictures on the home screen.
import{bodyMap}from'./body.js'

const ICONS={
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  ball:'<circle cx="12" cy="12" r="9"/><path d="M6 5.5c3 3.5 3 9.5 0 13M18 5.5c-3 3.5-3 9.5 0 13"/>',
  bat:'<path d="M4 20l5-5M8 16 17.5 4.5a2.1 2.1 0 0 1 3 3L9 17z"/><circle cx="6" cy="7" r="2.5"/>',
  bolt:'<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  lift:'<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',
  mitt:'<path d="M7 20c-3-3-4-7-3-11 .3-2 2.7-2 3 0V6c0-2 3-2 3 0V5c0-2 3-2 3 0v1c0-2 3-2 3 0v4c1-2 4-1.5 3.5 1C18.5 16 16 20 13 20z"/><circle cx="11.5" cy="13" r="2.5"/>',
  diamond:'<path d="M12 4l8 8-8 8-8-8z"/><path d="M12 10l2 2-2 2-2-2z"/>',
  cone:'<path d="M10.5 4h3l4 14h-11zM8.8 10h6.4M7.5 14.5h9M4 20h16"/>',
  moon:'<path d="M20 14A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10z"/>',
  cards:'<rect x="4" y="8" width="13" height="12" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/>',
  chart:'<path d="M4 17l5-6 4 3 7-8M15 6h5v5"/>',
  gear:'<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  check:'<path d="M5 12.5 10 17l9-10"/>',
  next:'<path d="M9 5l7 7-7 7"/>'
}
export const icon=n=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`

const MUSCLES={A:['quads','glutes','chest','back','trunk','calves'],B:['hams','glutes','back','shoulders','rear','trunk']}
const BASES='<path class="dim" d="M70 18 122 70 70 122 18 70z"/>'
const base=(x,y)=>`<rect class="solid" x="${x-6}" y="${y-6}" width="12" height="12" transform="rotate(45 ${x} ${y})"/>`
const BALL='<circle class="solid" r="11"/><path class="seam" d="M-7-8c4 4 4 12 0 16M7-8c-4 4-4 12 0 16"/>'
const at=(x,y)=>`<g transform="translate(${x},${y})">${BALL}</g>`
const TEE=`<path class="dim" d="M34 124h72"/><path d="M58 124c0-8 24-8 24 0M70 118V74"/>${at(70,60)}<path class="dash" d="M20 86C36 40 96 22 124 44"/>`
const PICTURES={
  speed:`${BASES}<path d="M70 122 122 70 70 18"/>${base(70,122)}${base(122,70)}${base(70,18)}${base(18,70)}`,
  infield:`${BASES}${base(70,122)}${base(122,70)}${base(70,18)}${base(18,70)}<path class="dash" d="M70 116C64 92 54 72 44 50"/>${at(42,44)}`,
  agility:`<path class="dash" d="M24 112 60 40 84 104 118 34"/>${[[24,112],[60,40],[84,104],[118,34]].map(([x,y])=>`<path class="solid" d="M${x-9} ${y+9}h18L${x+2} ${y-13}h-4z"/>`).join('')}`,
  catching:`<path class="dim" d="M40 14h60v72H40zM60 14v72M80 14v72M40 38h60M40 62h60"/>${at(90,74)}<path d="M50 104h40v10L70 128 50 114z"/>`,
  throwing:`<path class="dash" d="M12 116C30 50 78 26 116 40"/>${at(116,40)}<path class="dim" d="M8 124h124"/>`,
  home:TEE,
  cage:`<path class="dim" d="M20 16h100v108H20zM40 16v108M60 16v108M80 16v108M100 16v108M20 38h100M20 60h100M20 82h100M20 104h100"/><path class="dash" d="M14 126 84 56"/>${at(92,48)}`,
  done:'<circle class="dim" cx="70" cy="70" r="50"/><path d="M46 72 64 90l32-38"/>'
}
const picture=k=>`<svg class="art" viewBox="0 0 140 140" aria-hidden="true">${PICTURES[k]}</svg>`
export function art(c,s){
  if(c==='strength')return bodyMap(m=>MUSCLES[s].includes(m)?'var(--accent)':'var(--raise)','Muscles in this workout')
  if(c==='hitting')return picture(s==='B'||s==='D'?'cage':'home')
  return picture(PICTURES[c]?c:'done')
}

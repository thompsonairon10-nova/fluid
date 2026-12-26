export const PALETTES=Object.freeze({
 auto:[[.09,.48,.78],[.47,.22,.92],[.30,.90,.86]],
 rainbow:[[.06,.70,1],[.83,.24,.94],[1,.51,.10]],
 cyan:[[.03,.51,.74],[.24,.95,.92],[.68,.95,1]],
 blue:[[.08,.26,.85],[.17,.68,1],[.62,.85,1]],
 purple:[[.33,.14,.78],[.78,.25,.96],[.94,.61,1]],
 pink:[[.76,.10,.38],[1,.35,.67],[1,.76,.83]],
 gold:[[.78,.30,.06],[1,.69,.16],[1,.90,.62]],
 green:[[.05,.65,.25],[.23,.94,.59],[.64,1,.78]],
 red:[[.80,.07,.15],[1,.30,.21],[1,.70,.61]],
 white:[[.44,.57,.66],[.77,.86,.96],[1,1,1]]
});
const byForm={3:'green',4:'pink',5:'gold',7:'purple',11:'cyan',12:'pink',13:'blue',14:'gold',15:'green',16:'blue',18:'purple',19:'rainbow',24:'green',27:'purple',30:'cyan',31:'rainbow',32:'cyan',33:'rainbow'};
export function paletteFor(mode,form){return PALETTES[mode==='auto'?(byForm[form]??'auto'):mode]??PALETTES.auto;}
export function colorCommand(text){const m=String(text).trim().toLowerCase().replace(/[.!?]+$/,'').match(/^(?:color|colour|colors|colours|set (?:color|colour)(?: to)?)\s+(.+)$/);if(!m)return null;const name=({violet:'purple',teal:'cyan',orange:'gold',multicolor:'rainbow',multicolour:'rainbow',automatic:'auto'}[m[1]]??m[1]);return Object.hasOwn(PALETTES,name)?name:null;}

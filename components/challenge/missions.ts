export type ScenarioCategory = "DARK_VESSEL" | "OIL_SLICK" | "NATURAL_LOOKALIKE" | "CLEAR_SECTOR";
export type ChallengeMission = { id: string; title: string; region: string; category: ScenarioCategory; status: ScenarioCategory; sensor: string; x: number; y: number; radius: number; briefing: string; scientificNote: string; windKnots: number; seaState: string; storm: boolean };
const seedRows: [string, string, string, ScenarioCategory, number, number, string, number, string, boolean][] = [
  ["mumbai-dark-trawler","Mumbai High Dark Trawler","Arabian Sea · Mumbai High","DARK_VESSEL",68,42,"Bright hull and Kelvin wake, with legal AIS decoys nearby.",8,"Moderate chop",false],
  ["konkan-bilge","Konkan Coast Bilge Discharge","Arabian Sea · Konkan EEZ","OIL_SLICK",34,60,"A broad low-backscatter streak interrupts rougher water.",12,"Wind-roughened",false],
  ["vizag-blackout","Visakhapatnam AIS Blackout","Bay of Bengal · Visakhapatnam","DARK_VESSEL",75,72,"A bright vessel-like return persists without an AIS match.",10,"Moderate chop",false],
  ["andaman-slick","Andaman Corridor Slick","Andaman Sea · Eastern corridor","OIL_SLICK",52,30,"A faint elongated dark slick crosses the prevailing texture.",7,"Light chop",false],
  ["kutch-smuggler","Gulf of Kutch Night Return","Arabian Sea · Gulf of Kutch","DARK_VESSEL",26,48,"A compact bright return is distinct from sea clutter.",9,"Moderate chop",false],
  ["goa-calm","Goa Low-Wind Mirror","Arabian Sea · Goa","NATURAL_LOOKALIKE",48,31,"A smooth patch appears in calm 2-knot wind; no slick is present.",2,"Calm mirror",false],
  ["monsoon-shadow","Monsoon Rain-Cell Shadow","Bay of Bengal · Odisha","NATURAL_LOOKALIKE",72,39,"A storm cloud / rain-cell shadow creates a dark area in the scan.",18,"Heavy rain cell",true],
  ["clear-lakshadweep","Lakshadweep Clear Sector","Laccadive Sea · Lakshadweep","CLEAR_SECTOR",50,51,"Open sea clutter and legal AIS traffic only; no anomaly is present.",8,"Low swell",false],
  ["kerala-tanker","Kerala Unmatched Tanker","Arabian Sea · Kerala shelf","DARK_VESSEL",61,68,"An elongated bright steel hull returns energy beside its wake.",13,"Moderate chop",false],
  ["mumbai-slick","Mumbai Approach Slick","Arabian Sea · Mumbai approach","OIL_SLICK",27,27,"A subtle dark streak is visible only against the surrounding textured sea.",16,"Rough water",false],
  ["andaman-clear","Andaman Quiet Watch","Andaman Sea · South passage","CLEAR_SECTOR",74,61,"Only ordinary sea clutter and legal AIS ships cross this sector.",6,"Low swell",false],
  ["gulf-calm","Gulf of Mannar Calm Patch","Palk Bay · Gulf of Mannar","NATURAL_LOOKALIKE",39,49,"Low wind damps the capillary waves, mimicking an oil slick.",3,"Calm mirror",false],
  ["konkan-ghost","Konkan Ghost Vessel","Arabian Sea · Konkan shelf","DARK_VESSEL",80,26,"A bright return with a trailing wake has no matched beacon.",14,"Choppy",false],
  ["vizag-slick","Vizag Slick Trace","Bay of Bengal · offshore lane","OIL_SLICK",45,73,"A long, narrow dark return follows the current across rougher backscatter.",11,"Moderate chop",false],
  ["sundarbans-clear","Sundarbans Outer Sector","Bay of Bengal · outer shelf","CLEAR_SECTOR",21,66,"Rain-free open water with clutter but no target signature.",5,"Low swell",false],
];
export const MISSIONS: ChallengeMission[] = seedRows.map(([id,title,region,category,x,y,briefing,windKnots,seaState,storm],i) => ({ id,title,region,category,status:category,sensor:i%2 ? "ISRO EOS-04 · C-BAND" : "ISRO–NASA NISAR · L/S-BAND",x,y,radius:category === "OIL_SLICK" ? 12 : 10,briefing,windKnots,seaState,storm,scientificNote: category === "DARK_VESSEL" ? "Metal hulls and turbulent wakes tend to return strong radar energy. Compare the coherent bright target with surrounding clutter and available AIS." : category === "OIL_SLICK" ? "Oil can damp short capillary waves, reducing radar backscatter and creating an elongated dark patch against rougher water." : category === "NATURAL_LOOKALIKE" ? `A ${windKnots}-knot wind / ${seaState.toLowerCase()} condition can suppress short waves or attenuate returns, imitating an oil slick.` : "No distinct anomaly is present. Normal sea clutter and legal traffic are part of a clear sector." }));

export function dailyMissions(date = new Date().toISOString().slice(0, 10)) {
  let seed = [...date].reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 17);
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  return [...MISSIONS].map((mission) => ({ mission, sort: random() })).sort((a,b) => a.sort-b.sort).slice(0,5).map(x => x.mission);
}

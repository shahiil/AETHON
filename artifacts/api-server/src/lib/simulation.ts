import { db, agentsTable, worldEventsTable, worldStateTable, discoveriesTable, worldConfigTable } from "@workspace/db";
import { eq, sql, ne } from "drizzle-orm";
import { logger } from "./logger";

export const REGIONS = [
  "North America", "South America", "Western Europe", "Eastern Europe", "Middle East",
  "Sub-Saharan Africa", "North Africa", "South Asia", "East Asia", "Southeast Asia",
  "Oceania", "Central Asia", "Siberia", "Caribbean", "Scandinavia"
];

export const REGION_COORDS: Record<string, { lat: [number, number]; lng: [number, number] }> = {
  "North America":      { lat: [25, 60],   lng: [-130, -60] },
  "South America":      { lat: [-55, 15],  lng: [-80, -35] },
  "Western Europe":     { lat: [36, 60],   lng: [-10, 20]  },
  "Eastern Europe":     { lat: [44, 65],   lng: [20, 45]   },
  "Middle East":        { lat: [15, 42],   lng: [32, 65]   },
  "Sub-Saharan Africa": { lat: [-35, 15],  lng: [-18, 50]  },
  "North Africa":       { lat: [15, 38],   lng: [-18, 40]  },
  "South Asia":         { lat: [5, 35],    lng: [60, 95]   },
  "East Asia":          { lat: [20, 55],   lng: [95, 145]  },
  "Southeast Asia":     { lat: [-10, 25],  lng: [95, 145]  },
  "Oceania":            { lat: [-47, -10], lng: [110, 180] },
  "Central Asia":       { lat: [35, 55],   lng: [45, 90]   },
  "Siberia":            { lat: [50, 75],   lng: [60, 160]  },
  "Caribbean":          { lat: [10, 25],   lng: [-85, -60] },
  "Scandinavia":        { lat: [55, 72],   lng: [5, 30]    },
};

const WORLD_NAME = "Aethon";
const REGION_NATIVE_NAMES: Record<string, { nativeName: string; description: string }> = {
  "North America":      { nativeName: "Vorundal",  description: "Land of the Morning Wind"     },
  "South America":      { nativeName: "Kayamara",  description: "The Verdant Heartlands"       },
  "Western Europe":     { nativeName: "Sylveth",   description: "The Old Stone Realm"          },
  "Eastern Europe":     { nativeName: "Dravoss",   description: "Plains of the Long Winter"    },
  "Middle East":        { nativeName: "Kessahar",  description: "The Burning Threshold"        },
  "Sub-Saharan Africa": { nativeName: "Umbara",    description: "The Great Warm Basin"         },
  "North Africa":       { nativeName: "Soleth",    description: "Where the Sun was Born"       },
  "South Asia":         { nativeName: "Indavar",   description: "The River Cradle"             },
  "East Asia":          { nativeName: "Zhenori",   description: "Land of the Rising Depths"    },
  "Southeast Asia":     { nativeName: "Seluna",    description: "The Scattered Pearl Islands"  },
  "Oceania":            { nativeName: "Thalvur",   description: "The Distant Blue Reaches"     },
  "Central Asia":       { nativeName: "Kordaan",   description: "The Steppes of Silence"       },
  "Siberia":            { nativeName: "Rimthar",   description: "The Frozen White"             },
  "Caribbean":          { nativeName: "Vhalossa",  description: "Sea-Kissed Isles"             },
  "Scandinavia":        { nativeName: "Nordveld",  description: "Crown of the World"           },
};

const RELIGIONS    = ["Christianity","Islam","Hinduism","Buddhism","Judaism","Atheism","Animism","Sikhism","Taoism","Other"];
const POLITICS     = ["Progressive","Conservative","Libertarian","Socialist","Nationalist","Centrist","Anarchist","Monarchist"];
const PERSONALITIES= ["Curious","Aggressive","Peaceful","Ambitious","Lazy","Generous","Selfish","Brave","Cowardly","Wise","Impulsive","Stoic"];
const MOODS        = ["content","happy","sad","anxious","excited","bored","angry","hopeful","lovesick","grieving","proud","fearful","tired"];
const GENDERS      = ["Male","Female","Non-binary"];

// ── Age-appropriate occupations ─────────────────────────────────────
const INFANT_OCCS       = ["Infant"];
const CHILD_OCCS        = ["Child","Student"];
const TEEN_OCCS         = ["Student","Apprentice","Farm Hand","Herder","Helper"];
const YOUNG_ADULT_OCCS  = ["Farmer","Merchant","Artist","Priest","Fisherman","Builder","Cook","Hunter","Scholar","Guard","Soldier","Sailor","Trader","Miner","Shepherd","Teacher","Healer"];
const ADULT_OCCS        = ["Farmer","Teacher","Doctor","Merchant","Soldier","Artist","Priest","Fisherman","Builder","Cook","Hunter","Scholar","Blacksmith","Healer","Guard","Nomad","Shepherd","Miner","Sailor","Politician","Philosopher","Scribe","Trader","Village Chief","Engineer","Cartographer","Diplomat","Herbalist"];
const ELDER_OCCS        = ["Elder","Healer","Philosopher","Priest","Scribe","Merchant","Farmer","Scholar","Village Chief","Herbalist","Storyteller","Advisor","Sage"];

function getOccupationForAge(age: number): string {
  if (age <= 2)  return pick(INFANT_OCCS);
  if (age <= 12) return pick(CHILD_OCCS);
  if (age <= 17) return pick(TEEN_OCCS);
  if (age <= 30) return pick(YOUNG_ADULT_OCCS);
  if (age <= 65) return pick(ADULT_OCCS);
  return pick(ELDER_OCCS);
}

const DISCOVERY_TEMPLATES = [
  { category: "Agriculture", titles: ["Crop Rotation","Irrigation Canals","Seed Selection","Composting Methods","Soil Enrichment","Water Conservation Farming","Seasonal Planting Calendar"] },
  { category: "Medicine",    titles: ["Herbal Remedies","Wound Suturing","Fever Treatment","Bone Setting","Infection Prevention","Pain Relief Poultice","Childbirth Techniques","Trepanation","Plant-based Antidotes"] },
  { category: "Engineering", titles: ["The Arch","Load-bearing Walls","Rope Bridges","Water Wheels","Simple Pulleys","The Wheel","Wooden Scaffolding","Aqueduct Design","The Lever","Metal Forging"] },
  { category: "Philosophy",  titles: ["The Social Contract","Theory of Justice","Nature of Consciousness","On Free Will","The Golden Mean","Doctrine of Karma","Ethics of War","The Perfect Society"] },
  { category: "Arts",        titles: ["Rhythmic Poetry","Cave Murals","Story-Weaving","Musical Scale","Dance as Prayer","The Epic Form","Color Pigments","Narrative Theater","Sculpture Techniques"] },
  { category: "Science",     titles: ["Fire Making","Stars Navigation","Lunar Calendar","Eclipse Prediction","Natural Law","Gravity Observation","Chemical Reactions","Geometry Principles","Optics and Light"] },
  { category: "Politics",    titles: ["The Council System","Written Laws","Trade Agreements","The Census","Democratic Vote","Taxation Records","The Treaty","Diplomatic Immunity"] },
  { category: "Religion",    titles: ["The Creation Myth","Afterlife Beliefs","Divine Covenant","Sacred Geometry","The Pantheon","Ancestor Worship","The Great Flood Story","Holy Pilgrimage","The Underworld Map"] },
];

const FIRST_NAMES_M  = ["Amir","Kai","Luca","Omar","Jin","Erik","Diego","Arjun","Mateo","Yusuf","Finn","Dmitri","Carlos","Rafi","Soren","Tao","Ibrahim","Marco","Cyrus","Elias","Bao","Felix","Hamid","Ivan","Javier","Kiran","Leo","Niko","Orion","Paulo","Ren","Sven","Tariq","Umar","Vasil","Xander","Yosef","Zane","Abel","Dario","Emre","Fabio","Goran","Hiro","Idris","Jasper"];
const FIRST_NAMES_F  = ["Leila","Mia","Yuki","Amara","Sofia","Ingrid","Zara","Priya","Luna","Fatima","Sienna","Nadia","Rosa","Hana","Astrid","Mei","Aisha","Chiara","Dani","Elena","Freya","Gaia","Hira","Iris","Jana","Kaia","Liora","Mira","Nina","Ora","Petra","Runa","Sana","Tala","Uma","Vivi","Wren","Yara","Zelda","Bea","Cleo","Delphi","Enya","Fiona","Greta"];
const FIRST_NAMES_NB = ["Alex","Jordan","River","Sage","Quinn","Avery","Rowan","Skye","Blake","Remy","Ari","Cael","Desi","Emery","Finch","Harbor","Indigo","Juniper","Kestrel","Lark","Merritt","Nova","Onyx","Pax","Reed"];
const LAST_NAMES     = ["Chen","Silva","Andersen","Okafor","Petrov","Yamamoto","Garcia","Hassan","Kowalski","Nkosi","Johansson","Patel","Reyes","Kato","Mueller","Adeyemi","Nakamura","Lindqvist","Mensah","Volkov","Hernandez","Tanaka","Bergstrom","Osei","Klein","Tremblay","Park","Singh","Costa","Diallo","Ferreira","Gupta","Hofmann","Ibrahim","Jansen","Kamau","Laurent","Moreau","Nwosu","Ortega","Papadakis","Queiroz","Rashidi","Sorensen","Torres","Ueda","Vasquez","Weber","Xiao","Yilmaz","Zuniga"];

function rand(min: number, max: number): number { return Math.random() * (max - min) + min; }
function randInt(min: number, max: number): number { return Math.floor(rand(min, max + 1)); }
function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

function generateName(gender: string): string {
  let firstName: string;
  if (gender === "Male") firstName = pick(FIRST_NAMES_M);
  else if (gender === "Female") firstName = pick(FIRST_NAMES_F);
  else firstName = pick(FIRST_NAMES_NB);
  return `${firstName} ${pick(LAST_NAMES)}`;
}

export function coordsForRegion(region: string): { lat: number; lng: number } {
  const bounds = REGION_COORDS[region] ?? { lat: [-60, 80], lng: [-180, 180] };
  return { lat: rand(bounds.lat[0], bounds.lat[1]), lng: rand(bounds.lng[0], bounds.lng[1]) };
}

export async function initWorldNames(): Promise<void> {
  const existing = await db.select().from(worldConfigTable).where(eq(worldConfigTable.key, "world_name")).limit(1);
  if (existing.length > 0) return;
  const entries = [
    { key: "world_name", value: WORLD_NAME },
    { key: "region_names", value: JSON.stringify(REGION_NATIVE_NAMES) },
  ];
  for (const entry of entries) {
    await db.insert(worldConfigTable).values(entry).onConflictDoNothing();
  }
  logger.info("Initialized world names");
}

export async function seedAgents(count = 300): Promise<void> {
  const agents = [];
  for (let i = 0; i < count; i++) {
    const gender  = pick(GENDERS);
    const region  = pick(REGIONS);
    const coords  = coordsForRegion(region);
    const age     = randInt(1, 72);
    const birthYear = 2025 - age;
    const occupation = getOccupationForAge(age);

    // Realistic biometrics by age group — harsh world, low baseline happiness
    let baseHealth = 70, baseEnergy = 65, baseHappiness = 38;
    if (age <= 2)       { baseHealth = 90; baseEnergy = 80; baseHappiness = 65; }
    else if (age <= 5)  { baseHealth = 88; baseEnergy = 85; baseHappiness = 58; }
    else if (age <= 12) { baseHealth = 82; baseEnergy = 82; baseHappiness = 48; }
    else if (age <= 17) { baseHealth = 76; baseEnergy = 78; baseHappiness = 38; }
    else if (age <= 30) { baseHealth = 70; baseEnergy = 70; baseHappiness = 40; }
    else if (age <= 50) { baseHealth = 62; baseEnergy = 60; baseHappiness = 42; }
    else if (age <= 65) { baseHealth = 54; baseEnergy = 50; baseHappiness = 44; }
    else if (age <= 75) { baseHealth = 44; baseEnergy = 38; baseHappiness = 46; }
    else                { baseHealth = 35; baseEnergy = 28; baseHappiness = 40; }

    const childCount = age < 18 ? 0 : age <= 25 ? randInt(0, 1) : age <= 40 ? randInt(0, 3) : age <= 60 ? randInt(0, 5) : randInt(1, 7);

    agents.push({
      name:               generateName(gender),
      age,
      gender,
      hunger:             rand(10, 40),
      thirst:             rand(10, 40),
      health:             rand(Math.max(10, baseHealth - 12), Math.min(100, baseHealth + 8)),
      energy:             rand(Math.max(10, baseEnergy - 12), Math.min(100, baseEnergy + 10)),
      happiness:          rand(Math.max(5, baseHappiness - 20), Math.min(100, baseHappiness + 18)),
      lat:                coords.lat,
      lng:                coords.lng,
      status:             age <= 2  ? pick(["sleeping","crying","babbling"]) :
                          age <= 5  ? pick(["playing","sleeping","eating"]) :
                          age <= 12 ? pick(["studying","playing","eating","helping","exploring"]) :
                          age <= 17 ? pick(["studying","training","socializing","working","daydreaming"]) :
                          pick(["working","farming","eating","socializing","resting","praying","sleeping","crafting","trading","teaching","healing","foraging","traveling","fishing","writing","building"]),
      occupation,
      religion:           pick(RELIGIONS),
      politicalAffiliation: age < 16 ? "Undecided" : pick(POLITICS),
      personality:        pick(PERSONALITIES),
      mood:               pick(MOODS),
      isAlive:            true,
      birthYear,
      region,
      partner:            null,
      children:           childCount,
    });
  }
  await db.insert(agentsTable).values(agents);
  logger.info({ count }, "Seeded agents");
}

export async function seedWorldState(): Promise<void> {
  const existing = await db.select().from(worldStateTable).limit(1);
  if (existing.length === 0) {
    await db.insert(worldStateTable).values({ simulationTick: 0, simulationYear: 2025, totalBirths: 0, totalDeaths: 0 });
    logger.info("Seeded world state");
  }
}

const TICK_HUNGER_RATE = 0.06;
const TICK_THIRST_RATE = 0.09;
const TICK_ENERGY_REGEN = 0.18;
const TICK_ENERGY_DRAIN = 0.03;

export async function runSimulationTick(): Promise<{ eventsGenerated: number; agentsUpdated: number }> {
  const stateRows = await db.select().from(worldStateTable).limit(1);
  if (stateRows.length === 0) { await seedWorldState(); return { eventsGenerated: 0, agentsUpdated: 0 }; }

  const state = stateRows[0];
  const newTick = state.simulationTick + 1;

  const aliveAgents = await db.select().from(agentsTable).where(eq(agentsTable.isAlive, true));
  if (aliveAgents.length === 0) return { eventsGenerated: 0, agentsUpdated: 0 };

  const events: Array<{ type: string; description: string; agentId: number | null; agentName: string | null; simulationTick: number }> = [];
  let births = 0, deaths = 0;

  for (const agent of aliveAgents) {
    const updates: Record<string, unknown> = {};

    // Hunger & thirst — children need more frequent feeding
    const hungerMult = agent.age <= 5 ? 1.4 : agent.age <= 12 ? 1.2 : 1.0;
    const thirstMult = agent.age <= 5 ? 1.5 : agent.age <= 12 ? 1.3 : 1.0;
    let newHunger = Math.min(100, agent.hunger + TICK_HUNGER_RATE * hungerMult + rand(0, 0.04));
    let newThirst = Math.min(100, agent.thirst + TICK_THIRST_RATE * thirstMult + rand(0, 0.06));
    let newStatus = agent.status;
    let newMood   = agent.mood;

    if (newHunger > 68) {
      newStatus = "eating";
      newHunger = Math.max(0, newHunger - rand(28, 50));
    }
    if (newThirst > 68) {
      newStatus = newStatus === "eating" ? "eating & drinking" : "drinking";
      newThirst = Math.max(0, newThirst - rand(32, 54));
    }
    updates.hunger = newHunger;
    updates.thirst = newThirst;

    // Energy
    const energyRegenMult = agent.age <= 12 ? 1.35 : agent.age > 65 ? 0.85 : 1.0;
    const energyDrainMult = agent.age > 65  ? 0.7  : 1.0;
    const isResting = ["sleeping","resting","meditating"].includes(newStatus);
    let newEnergy = isResting
      ? Math.min(100, agent.energy + TICK_ENERGY_REGEN * energyRegenMult)
      : Math.max(0,   agent.energy - TICK_ENERGY_DRAIN * energyDrainMult);
    if (newEnergy < 10) { newStatus = "sleeping"; newMood = "tired"; }
    updates.energy = newEnergy;

    // Health
    let newHealth = agent.health;
    const starveDmg  = newHunger > 90 ? rand(0.2, 0.7) : 0;
    const dehydDmg   = newThirst > 90 ? rand(0.4, 1.0) : 0;
    const ageDec     = agent.age > 70 ? rand(0, 0.025) : 0;
    const recovery   = (newHunger < 45 && newThirst < 45 && newEnergy > 45) ? rand(0.04, 0.14) : 0;
    newHealth = Math.max(0, Math.min(100, newHealth - starveDmg - dehydDmg - ageDec + recovery));
    updates.health = newHealth;

    // Happiness — harder world, more negative drift
    let hd = -0.06; // baseline slow decay
    if (newHunger > 60)     hd -= 0.6;
    if (newHunger > 80)     hd -= 0.9;
    if (newThirst > 60)     hd -= 0.7;
    if (newThirst > 80)     hd -= 1.1;
    if (newEnergy < 20)     hd -= 0.4;
    if (newHealth < 40)     hd -= 0.5;
    if (agent.partner)      hd += 0.06;
    if (agent.children > 0) hd += 0.015 * Math.min(agent.children, 4);
    if (["happy","excited","content","proud"].includes(newMood)) hd += 0.07;
    if (["sad","grieving","fearful","anxious","angry"].includes(newMood)) hd -= 0.28;
    if (["tired","bored"].includes(newMood)) hd -= 0.10;
    updates.happiness = Math.max(0, Math.min(100, agent.happiness + hd + rand(-0.08, 0.06)));

    // Aging (once per real day ≈ 86400 ticks)
    let currentAge = agent.age;
    if (newTick % 86400 === 0) {
      currentAge = agent.age + 1;
      updates.age = currentAge;
      // Correct occupation when age threshold is crossed
      if (currentAge === 3  && agent.occupation === "Infant")                                    updates.occupation = "Child";
      else if (currentAge === 6  && ["Infant","Child"].includes(agent.occupation))               updates.occupation = pick(CHILD_OCCS);
      else if (currentAge === 13 && ["Child","Student"].includes(agent.occupation))              updates.occupation = pick(TEEN_OCCS);
      else if (currentAge === 18 && ["Student","Apprentice","Farm Hand","Herder","Helper"].includes(agent.occupation)) updates.occupation = pick(YOUNG_ADULT_OCCS);
      else if (currentAge === 30 && YOUNG_ADULT_OCCS.includes(agent.occupation))                 updates.occupation = pick(ADULT_OCCS);
      else if (currentAge === 66 && !ELDER_OCCS.includes(agent.occupation))                      updates.occupation = pick(ELDER_OCCS);
    }

    // Status rotation
    if (newStatus === agent.status && Math.random() < 0.007) {
      if (currentAge <= 2)       newStatus = pick(["sleeping","crying","babbling","playing","eating"]);
      else if (currentAge <= 5)  newStatus = pick(["playing","sleeping","eating","exploring","napping"]);
      else if (currentAge <= 12) newStatus = pick(["studying","playing","helping","exploring","eating","chasing","daydreaming"]);
      else if (currentAge <= 17) newStatus = pick(["studying","training","socializing","helping","daydreaming","arguing","singing"]);
      else {
        const pool = ["working","farming","eating","socializing","resting","praying","sleeping","crafting","trading","teaching","healing","foraging","traveling","fishing","writing","building","meditating","patrolling","celebrating","arguing","storytelling","sparring","gardening","cooking","studying","gossiping"];
        newStatus = pick(pool);
      }
    }
    updates.status = newStatus;

    if (Math.random() < 0.003) newMood = pick(MOODS);
    updates.mood = newMood;

    // Movement — children move less, travelers more
    if (Math.random() < 0.03 && currentAge > 2) {
      const bounds = REGION_COORDS[agent.region] ?? { lat: [-60, 80], lng: [-180, 180] };
      const moveMag = newStatus === "traveling" ? rand(0.8, 2.0) : currentAge <= 12 ? rand(0.02, 0.15) : rand(0.06, 0.5);
      updates.lat = Math.max(bounds.lat[0], Math.min(bounds.lat[1], agent.lat + rand(-moveMag, moveMag)));
      updates.lng = Math.max(bounds.lng[0], Math.min(bounds.lng[1], agent.lng + rand(-moveMag * 1.6, moveMag * 1.6)));
    }

    // Death
    const ageDeath    = currentAge > 76 && Math.random() < (0.00004 + (currentAge - 76) * 0.000018);
    const healthDeath = newHealth < 4  && Math.random() < 0.05;

    if (ageDeath || healthDeath) {
      updates.isAlive = false;
      updates.status  = "deceased";
      deaths++;
      const regionLabel = REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region;
      const childrenNote = agent.children > 0 ? ` They are survived by ${agent.children} ${agent.children === 1 ? "child" : "children"}.` : "";
      const partnerNote  = agent.partner ? ` Their partner ${agent.partner} was heartbroken.` : "";
      events.push({
        type: "death",
        description: ageDeath
          ? `${agent.name} died peacefully at age ${currentAge} in ${regionLabel}.${childrenNote}${partnerNote}`
          : `${agent.name} succumbed to illness in ${regionLabel} at age ${currentAge}.${childrenNote}${partnerNote}`,
        agentId: agent.id, agentName: agent.name, simulationTick: newTick,
      });
      if (agent.partner) {
        await db.update(agentsTable)
          .set({ partner: null, mood: "grieving", happiness: sql`GREATEST(${agentsTable.happiness} - 22, 0)` })
          .where(eq(agentsTable.name, agent.partner));
      }
    }

    await db.update(agentsTable).set(updates as unknown as Partial<typeof agentsTable.$inferInsert>).where(eq(agentsTable.id, agent.id));
  }

  // ── World events (~1.5% of ticks, harsher distribution) ──────────
  if (Math.random() < 0.015 && aliveAgents.length > 1) {
    const a = pick(aliveAgents);
    const sameRegion = aliveAgents.filter(x => x.id !== a.id && x.region === a.region);
    const b = sameRegion.length > 0 ? pick(sameRegion) : pick(aliveAgents.filter(x => x.id !== a.id));
    const roll = Math.random();
    const regionLabel = REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region;

    if (roll < 0.10 && b && !a.partner && !b.partner && a.age >= 18 && b.age >= 18) {
      // Marriage (rarer now)
      events.push({ type: "marriage", description: `${a.name} and ${b.name} were joined in union in ${regionLabel}. The community celebrated briefly — food was scarce, but spirits lifted for one night.`, agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ partner: b.name, mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 16, 100)` }).where(eq(agentsTable.id, a.id));
      await db.update(agentsTable).set({ partner: a.name, mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 16, 100)` }).where(eq(agentsTable.id, b.id));
    } else if (roll < 0.17 && b && !a.partner && !b.partner && a.age >= 16 && b.age >= 16) {
      // Romance
      events.push({ type: "romance", description: `${a.name} and ${b.name} have grown close in ${regionLabel}. In a world full of hardship, they find warmth in each other.`, agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ mood: "lovesick", happiness: sql`LEAST(${agentsTable.happiness} + 8, 100)` }).where(eq(agentsTable.id, a.id));
      await db.update(agentsTable).set({ mood: "lovesick", happiness: sql`LEAST(${agentsTable.happiness} + 8, 100)` }).where(eq(agentsTable.id, b.id));
    } else if (roll < 0.30 && b) {
      // Conflict
      const conflictDescs = [
        `${a.name} and ${b.name} came to blows over food stores in ${regionLabel}. The fight drew a crowd but no one intervened.`,
        `${a.name} accused ${b.name} of stealing in ${regionLabel}. The argument turned ugly. Blood was drawn.`,
        `Tension between ${a.name} and ${b.name} in ${regionLabel} finally boiled over. Harsh words became fists.`,
        `${a.name} confronted ${b.name} over a debt unpaid for three seasons. ${regionLabel} remembers the screaming.`,
      ];
      events.push({ type: "conflict", description: pick(conflictDescs), agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ mood: "angry", happiness: sql`GREATEST(${agentsTable.happiness} - 8, 0)` }).where(eq(agentsTable.id, a.id));
      await db.update(agentsTable).set({ mood: "fearful", happiness: sql`GREATEST(${agentsTable.happiness} - 5, 0)` }).where(eq(agentsTable.id, b.id));
    } else if (roll < 0.40 && b && a.age >= 14) {
      // Robbery
      const robDesc = [
        `${a.name} waylaid ${b.name} on a dark road in ${regionLabel}, taking their food and coin at knifepoint. Desperation drove the act.`,
        `Under cover of night, ${a.name} ransacked ${b.name}'s stores in ${regionLabel}. Nothing was left but the smell of fear.`,
        `${a.name} robbed ${b.name} in broad daylight in ${regionLabel}. Nobody stopped it. Nobody could afford to.`,
      ];
      events.push({ type: "robbery", description: pick(robDesc), agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ mood: "fearful", happiness: sql`GREATEST(${agentsTable.happiness} - 22, 0)`, health: sql`GREATEST(${agentsTable.health} - 5, 1)` }).where(eq(agentsTable.id, b.id));
      await db.update(agentsTable).set({ hunger: sql`GREATEST(${agentsTable.hunger} - 20, 0)`, mood: "angry" }).where(eq(agentsTable.id, a.id));
    } else if (roll < 0.48 && b) {
      // Assault / fight with injury
      const injuryA = rand(4, 14), injuryB = rand(3, 10);
      const assaultDescs = [
        `${a.name} ambushed ${b.name} near the outskirts of ${regionLabel}. Both were left bloodied. The land does not forgive weakness.`,
        `A brutal brawl between ${a.name} and ${b.name} in ${regionLabel} left both nursing wounds. No winner — only less of each.`,
        `${a.name} attacked ${b.name} over a territorial dispute in ${regionLabel}. Screams were heard across the settlement.`,
      ];
      events.push({ type: "assault", description: pick(assaultDescs), agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ health: sql`GREATEST(${agentsTable.health} - ${injuryA}, 1)`, mood: "angry" }).where(eq(agentsTable.id, a.id));
      await db.update(agentsTable).set({ health: sql`GREATEST(${agentsTable.health} - ${injuryB}, 1)`, mood: "sad", happiness: sql`GREATEST(${agentsTable.happiness} - 18, 0)` }).where(eq(agentsTable.id, b.id));
    } else if (roll < 0.55 && a.hunger > 60) {
      // Starvation crisis
      const starveDescs = [
        `${a.name} collapsed from hunger in ${regionLabel}. Passersby looked away. There was nothing to share.`,
        `${a.name} was found begging in the streets of ${regionLabel}, hollow-eyed and shaking. The harvest failed again.`,
        `${a.name} went three days without food in ${regionLabel}. Their ribs show now. They still work.`,
      ];
      events.push({ type: "starvation", description: pick(starveDescs), agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ mood: "sad", happiness: sql`GREATEST(${agentsTable.happiness} - 25, 0)`, health: sql`GREATEST(${agentsTable.health} - 8, 1)` }).where(eq(agentsTable.id, a.id));
    } else if (roll < 0.62) {
      // Migration — desperation-driven
      const newRegion = pick(REGIONS.filter(r => r !== a.region));
      const newCoords = coordsForRegion(newRegion);
      const newLabel  = REGION_NATIVE_NAMES[newRegion]?.nativeName ?? newRegion;
      events.push({ type: "migration", description: `${a.name} fled ${regionLabel} with nothing but the clothes on their back, heading for ${newLabel}. Anything had to be better than this.`, agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ region: newRegion, lat: newCoords.lat, lng: newCoords.lng, mood: "hopeful" }).where(eq(agentsTable.id, a.id));
    } else if (roll < 0.67) {
      events.push({ type: "election", description: `A fractious assembly in ${regionLabel}. ${a.name} argued loudly for ${a.politicalAffiliation} ideals. Fists were nearly thrown.`, agentId: a.id, agentName: a.name, simulationTick: newTick });
    } else if (roll < 0.76 && b && a.partner === b.name) {
      // Breakup
      events.push({ type: "breakup", description: `${a.name} and ${b.name} separated in ${regionLabel}. Poverty and hunger had eroded what love once held together.`, agentId: a.id, agentName: a.name, simulationTick: newTick });
      await db.update(agentsTable).set({ partner: null, mood: "sad", happiness: sql`GREATEST(${agentsTable.happiness} - 18, 0)` }).where(eq(agentsTable.id, a.id));
      await db.update(agentsTable).set({ partner: null, mood: "sad", happiness: sql`GREATEST(${agentsTable.happiness} - 18, 0)` }).where(eq(agentsTable.id, b.id));
    } else if (roll < 0.86 && a.partner && a.age >= 20 && a.age <= 52 && a.health > 45) {
      // Childbirth for partnered agents
      const childGender = pick(GENDERS);
      const coords = coordsForRegion(a.region);
      const [newChild] = await db.insert(agentsTable).values({
        name:               generateName(childGender),
        age:                0,
        gender:             childGender,
        hunger:             25,
        thirst:             25,
        health:             100,
        energy:             100,
        happiness:          90,
        lat:                coords.lat,
        lng:                coords.lng,
        status:             "sleeping",
        occupation:         "Infant",
        religion:           a.religion,
        politicalAffiliation: "Undecided",
        personality:        pick(PERSONALITIES),
        mood:               "content",
        isAlive:            true,
        birthYear:          state.simulationYear,
        region:             a.region,
        partner:            null,
        children:           0,
      }).returning();
      births++;
      await db.update(agentsTable).set({ children: sql`${agentsTable.children} + 1`, mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 14, 100)` }).where(eq(agentsTable.id, a.id));
      events.push({ type: "birth", description: `${newChild.name} was born in ${regionLabel}. ${a.name} and ${a.partner ?? "their partner"} welcomed the child into the world with tears of joy.`, agentId: newChild.id, agentName: newChild.name, simulationTick: newTick });
    }
  }

  // ── Discovery (rare ~0.5%) ────────────────────────────────────────
  if (Math.random() < 0.005 && aliveAgents.length > 0) {
    const scholars = aliveAgents.filter(a => a.age >= 18 && ["Scholar","Philosopher","Priest","Healer","Engineer","Farmer","Doctor","Teacher","Sage","Herbalist","Cartographer"].includes(a.occupation));
    const agent = scholars.length > 0 ? pick(scholars) : pick(aliveAgents.filter(a => a.age >= 15));
    const cat   = pick(DISCOVERY_TEMPLATES);
    const title = pick(cat.titles);
    const regionLabel = REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region;
    const descMap: Record<string, string> = {
      Agriculture: `${agent.name} of ${regionLabel} developed the practice of ${title.toLowerCase()}, revolutionizing the way land is tended across the region.`,
      Medicine:    `${agent.name} discovered that ${title.toLowerCase()} could save the wounded. Communities will never suffer the same way again.`,
      Engineering: `${agent.name} invented ${title.toLowerCase()} in ${regionLabel}, making structures once thought impossible now a reality.`,
      Philosophy:  `${agent.name} penned the foundational principles of "${title}" — a philosophical work destined to shape minds for generations.`,
      Arts:        `${agent.name} of ${regionLabel} pioneered the form of ${title.toLowerCase()}, giving voice to the deepest longings of the human soul.`,
      Science:     `${agent.name} carefully observed and described ${title.toLowerCase()}, opening a new window into the nature of the world.`,
      Politics:    `${agent.name} proposed ${title.toLowerCase()} as a foundation for governance in ${regionLabel}, sparking debate everywhere.`,
      Religion:    `${agent.name} of ${regionLabel} codified "${title}" — a sacred belief that spread swiftly through the communities of Aethon.`,
    };
    const desc = descMap[cat.category] ?? `${agent.name} discovered ${title}.`;
    await db.insert(discoveriesTable).values({ title, description: desc, category: cat.category, discoveredBy: agent.name, region: agent.region, simulationTick: newTick });
    events.push({ type: "discovery", description: desc, agentId: agent.id, agentName: agent.name, simulationTick: newTick });
  }

  // ── Random birth to keep population healthy ───────────────────────
  if (Math.random() < 0.006 && aliveAgents.length < 600) {
    const fertile = aliveAgents.filter(a => a.age >= 20 && a.age <= 48 && a.health > 58);
    const parent  = fertile.length > 0 ? pick(fertile) : null;
    if (parent) {
      const gender = pick(GENDERS);
      const coords = coordsForRegion(parent.region);
      const [newAgent] = await db.insert(agentsTable).values({
        name: generateName(gender), age: 0, gender,
        hunger: 25, thirst: 25, health: 100, energy: 100, happiness: 90,
        lat: coords.lat, lng: coords.lng, status: "sleeping", occupation: "Infant",
        religion: parent.religion, politicalAffiliation: "Undecided",
        personality: pick(PERSONALITIES), mood: "content",
        isAlive: true, birthYear: state.simulationYear, region: parent.region,
        partner: null, children: 0,
      }).returning();
      births++;
      await db.update(agentsTable).set({ children: sql`${agentsTable.children} + 1`, mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 11, 100)` }).where(eq(agentsTable.id, parent.id));
      events.push({ type: "birth", description: `${newAgent.name} entered the world in ${REGION_NATIVE_NAMES[parent.region]?.nativeName ?? parent.region}. ${parent.name} watched over the child with wonder.`, agentId: newAgent.id, agentName: newAgent.name, simulationTick: newTick });
    }
  }

  if (events.length > 0) await db.insert(worldEventsTable).values(events);

  await db.update(worldStateTable)
    .set({ simulationTick: newTick, totalBirths: sql`${worldStateTable.totalBirths} + ${births}`, totalDeaths: sql`${worldStateTable.totalDeaths} + ${deaths}` })
    .where(eq(worldStateTable.id, state.id));

  return { eventsGenerated: events.length, agentsUpdated: aliveAgents.length };
}

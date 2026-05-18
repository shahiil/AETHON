import { db, agentsTable, worldEventsTable, worldStateTable, discoveriesTable, worldConfigTable } from "@workspace/db";
import { eq, sql, ne } from "drizzle-orm";
import { logger } from "./logger";

export const REGIONS = [
  "North America", "South America", "Western Europe", "Eastern Europe", "Middle East",
  "Sub-Saharan Africa", "North Africa", "South Asia", "East Asia", "Southeast Asia",
  "Oceania", "Central Asia", "Siberia", "Caribbean", "Scandinavia"
];

export const REGION_COORDS: Record<string, { lat: [number, number]; lng: [number, number] }> = {
  "North America":     { lat: [25, 60],   lng: [-130, -60] },
  "South America":     { lat: [-55, 15],  lng: [-80, -35] },
  "Western Europe":    { lat: [36, 60],   lng: [-10, 20] },
  "Eastern Europe":    { lat: [44, 65],   lng: [20, 45] },
  "Middle East":       { lat: [15, 42],   lng: [32, 65] },
  "Sub-Saharan Africa":{ lat: [-35, 15],  lng: [-18, 50] },
  "North Africa":      { lat: [15, 38],   lng: [-18, 40] },
  "South Asia":        { lat: [5, 35],    lng: [60, 95] },
  "East Asia":         { lat: [20, 55],   lng: [95, 145] },
  "Southeast Asia":    { lat: [-10, 25],  lng: [95, 145] },
  "Oceania":           { lat: [-47, -10], lng: [110, 180] },
  "Central Asia":      { lat: [35, 55],   lng: [45, 90] },
  "Siberia":           { lat: [50, 75],   lng: [60, 160] },
  "Caribbean":         { lat: [10, 25],   lng: [-85, -60] },
  "Scandinavia":       { lat: [55, 72],   lng: [5, 30] },
};

// Native world names — agents named their own continents
const WORLD_NAME = "Aethon";
const REGION_NATIVE_NAMES: Record<string, { nativeName: string; description: string }> = {
  "North America":     { nativeName: "Vorundal", description: "Land of the Morning Wind" },
  "South America":     { nativeName: "Kayamara", description: "The Verdant Heartlands" },
  "Western Europe":    { nativeName: "Sylveth", description: "The Old Stone Realm" },
  "Eastern Europe":    { nativeName: "Dravoss", description: "Plains of the Long Winter" },
  "Middle East":       { nativeName: "Kessahar", description: "The Burning Threshold" },
  "Sub-Saharan Africa":{ nativeName: "Umbara", description: "The Great Warm Basin" },
  "North Africa":      { nativeName: "Soleth", description: "Where the Sun was Born" },
  "South Asia":        { nativeName: "Indavar", description: "The River Cradle" },
  "East Asia":         { nativeName: "Zhenori", description: "Land of the Rising Depths" },
  "Southeast Asia":    { nativeName: "Seluna", description: "The Scattered Pearl Islands" },
  "Oceania":           { nativeName: "Thalvur", description: "The Distant Blue Reaches" },
  "Central Asia":      { nativeName: "Kordaan", description: "The Steppes of Silence" },
  "Siberia":           { nativeName: "Rimthar", description: "The Frozen White" },
  "Caribbean":         { nativeName: "Vhalossa", description: "Sea-Kissed Isles" },
  "Scandinavia":       { nativeName: "Nordveld", description: "Crown of the World" },
};

const RELIGIONS = ["Christianity", "Islam", "Hinduism", "Buddhism", "Judaism", "Atheism", "Animism", "Sikhism", "Taoism", "Other"];
const POLITICS = ["Progressive", "Conservative", "Libertarian", "Socialist", "Nationalist", "Centrist", "Anarchist", "Monarchist"];
const OCCUPATIONS = [
  "Farmer", "Teacher", "Doctor", "Engineer", "Merchant", "Soldier", "Artist", "Priest",
  "Fisherman", "Builder", "Cook", "Hunter", "Scholar", "Blacksmith", "Healer", "Guard",
  "Nomad", "Shepherd", "Miner", "Sailor", "Politician", "Philosopher", "Scribe", "Trader"
];
const PERSONALITIES = ["Curious", "Aggressive", "Peaceful", "Ambitious", "Lazy", "Generous", "Selfish", "Brave", "Cowardly", "Wise", "Impulsive", "Stoic"];
const MOODS = ["content", "happy", "sad", "anxious", "excited", "bored", "angry", "hopeful", "lovesick", "grieving", "proud", "fearful"];
const GENDERS = ["Male", "Female", "Non-binary"];

const FIRST_NAMES_M = ["Amir", "Kai", "Luca", "Omar", "Jin", "Erik", "Diego", "Arjun", "Mateo", "Yusuf", "Finn", "Dmitri", "Carlos", "Rafi", "Soren", "Tao", "Ibrahim", "Marco", "Cyrus", "Elias", "Bao", "Felix", "Hamid", "Ivan", "Javier", "Kiran", "Leo", "Niko", "Orion", "Paulo"];
const FIRST_NAMES_F = ["Leila", "Mia", "Yuki", "Amara", "Sofia", "Ingrid", "Zara", "Priya", "Luna", "Fatima", "Sienna", "Nadia", "Rosa", "Hana", "Astrid", "Mei", "Aisha", "Chiara", "Dani", "Elena", "Freya", "Gaia", "Hira", "Iris", "Jana", "Kaia", "Liora", "Mira", "Nina", "Ora"];
const FIRST_NAMES_NB = ["Alex", "Jordan", "River", "Sage", "Quinn", "Avery", "Rowan", "Skye", "Blake", "Remy", "Ari", "Cael", "Desi", "Emery", "Finch"];
const LAST_NAMES = ["Chen", "Silva", "Andersen", "Okafor", "Petrov", "Yamamoto", "Garcia", "Hassan", "Kowalski", "Nkosi", "Johansson", "Patel", "Reyes", "Kato", "Mueller", "Adeyemi", "Nakamura", "Lindqvist", "Mensah", "Volkov", "Hernandez", "Tanaka", "Bergstrom", "Osei", "Klein", "Tremblay", "Park", "Singh", "Costa", "Diallo"];

const DISCOVERY_TEMPLATES = [
  { category: "Agriculture", titles: ["Crop Rotation", "Irrigation Canals", "Seed Selection", "Composting Methods", "Soil Enrichment", "Water Conservation Farming"] },
  { category: "Medicine", titles: ["Herbal Remedies", "Wound Suturing", "Fever Treatment", "Bone Setting", "Infection Prevention", "Pain Relief Poultice", "Childbirth Techniques"] },
  { category: "Engineering", titles: ["The Arch", "Load-bearing Walls", "Rope Bridges", "Water Wheels", "Simple Pulleys", "The Wheel", "Wooden Scaffolding"] },
  { category: "Philosophy", titles: ["The Social Contract", "Theory of Justice", "Nature of Consciousness", "On Free Will", "The Golden Mean", "Doctrine of Karma"] },
  { category: "Arts", titles: ["Rhythmic Poetry", "Cave Murals", "Story-Weaving", "Musical Scale", "Dance as Prayer", "The Epic Form", "Color Pigments"] },
  { category: "Science", titles: ["Fire Making", "Stars Navigation", "Lunar Calendar", "Eclipse Prediction", "Natural Law", "Gravity Observation", "Chemical Reactions"] },
  { category: "Politics", titles: ["The Council System", "Written Laws", "Trade Agreements", "The Census", "Democratic Vote", "Taxation Records"] },
  { category: "Religion", titles: ["The Creation Myth", "Afterlife Beliefs", "Divine Covenant", "Sacred Geometry", "The Pantheon", "Ancestor Worship", "The Great Flood Story"] },
];

function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateName(gender: string): string {
  let firstName: string;
  if (gender === "Male") firstName = pick(FIRST_NAMES_M);
  else if (gender === "Female") firstName = pick(FIRST_NAMES_F);
  else firstName = pick(FIRST_NAMES_NB);
  return `${firstName} ${pick(LAST_NAMES)}`;
}

export function coordsForRegion(region: string): { lat: number; lng: number } {
  const bounds = REGION_COORDS[region] ?? { lat: [-60, 80], lng: [-180, 180] };
  return {
    lat: rand(bounds.lat[0], bounds.lat[1]),
    lng: rand(bounds.lng[0], bounds.lng[1]),
  };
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

export async function seedAgents(count = 250): Promise<void> {
  const agents = [];
  for (let i = 0; i < count; i++) {
    const gender = pick(GENDERS);
    const region = pick(REGIONS);
    const coords = coordsForRegion(region);
    const age = randInt(1, 75);
    const birthYear = 2025 - age;
    // Start everyone with decent hunger/thirst — not starving
    agents.push({
      name: generateName(gender),
      age,
      gender,
      hunger: rand(20, 55),
      thirst: rand(20, 55),
      health: rand(70, 100),
      energy: rand(60, 100),
      happiness: rand(50, 95),
      lat: coords.lat,
      lng: coords.lng,
      status: pick(["working", "farming", "eating", "socializing", "resting", "praying", "sleeping", "studying", "crafting"]),
      occupation: pick(OCCUPATIONS),
      religion: pick(RELIGIONS),
      politicalAffiliation: pick(POLITICS),
      personality: pick(PERSONALITIES),
      mood: pick(MOODS),
      isAlive: true,
      birthYear,
      region,
      partner: null,
      children: age > 18 ? randInt(0, 4) : 0,
    });
  }
  await db.insert(agentsTable).values(agents);
  logger.info({ count }, "Seeded agents");
}

export async function seedWorldState(): Promise<void> {
  const existing = await db.select().from(worldStateTable).limit(1);
  if (existing.length === 0) {
    await db.insert(worldStateTable).values({
      simulationTick: 0,
      simulationYear: 2025,
      totalBirths: 0,
      totalDeaths: 0,
    });
    logger.info("Seeded world state");
  }
}

// Tick represents 1 real second. Per tick:
// - hunger rises ~0.05-0.1 (so fills up in ~10-20 min = 600-1200 ticks of real seconds)
// - agents auto-eat when hunger > 65, auto-drink when thirst > 65
// - health only drops from EXTREME hunger (> 90) or extreme thirst (> 90)
// - death only from health < 5 OR age > 80 with 0.05% chance per tick

const TICK_HUNGER_RATE = 0.08;  // per tick (second)
const TICK_THIRST_RATE = 0.12;  // slightly faster than hunger
const TICK_ENERGY_REGEN = 0.15; // when sleeping/resting
const TICK_ENERGY_DRAIN = 0.04; // when active

export async function runSimulationTick(): Promise<{ eventsGenerated: number; agentsUpdated: number }> {
  const stateRows = await db.select().from(worldStateTable).limit(1);
  if (stateRows.length === 0) {
    await seedWorldState();
    return { eventsGenerated: 0, agentsUpdated: 0 };
  }
  const state = stateRows[0];
  const newTick = state.simulationTick + 1;

  const aliveAgents = await db.select().from(agentsTable).where(eq(agentsTable.isAlive, true));
  if (aliveAgents.length === 0) return { eventsGenerated: 0, agentsUpdated: 0 };

  const events: Array<{
    type: string;
    description: string;
    agentId: number | null;
    agentName: string | null;
    simulationTick: number;
  }> = [];

  let births = 0;
  let deaths = 0;

  // Process in batches for performance
  for (const agent of aliveAgents) {
    const updates: Record<string, unknown> = {};

    // --- Hunger & Thirst ---
    let newHunger = Math.min(100, agent.hunger + TICK_HUNGER_RATE + rand(0, 0.05));
    let newThirst = Math.min(100, agent.thirst + TICK_THIRST_RATE + rand(0, 0.08));

    // Auto-eat when very hungry
    let newStatus = agent.status;
    let newMood = agent.mood;
    if (newHunger > 65) {
      newStatus = "eating";
      newHunger = Math.max(0, newHunger - rand(30, 50));
      if (newHunger < 20) newMood = "content";
    }
    // Auto-drink when very thirsty
    if (newThirst > 65) {
      newStatus = newStatus === "eating" ? "eating & drinking" : "drinking";
      newThirst = Math.max(0, newThirst - rand(35, 55));
    }

    updates.hunger = newHunger;
    updates.thirst = newThirst;

    // --- Energy ---
    const isResting = newStatus === "sleeping" || newStatus === "resting" || newStatus === "meditating";
    let newEnergy = agent.energy;
    if (isResting) {
      newEnergy = Math.min(100, newEnergy + TICK_ENERGY_REGEN);
    } else {
      newEnergy = Math.max(0, newEnergy - TICK_ENERGY_DRAIN);
    }
    // Force sleep if exhausted
    if (newEnergy < 10) {
      newStatus = "sleeping";
      newMood = "tired";
    }
    updates.energy = newEnergy;

    // --- Health --- only damaged by extreme deprivation
    let newHealth = agent.health;
    const starvingDamage = newHunger > 90 ? rand(0.3, 0.8) : 0;
    const dehydratedDamage = newThirst > 90 ? rand(0.5, 1.0) : 0;
    // Slowly recover health when well-fed
    const recovery = (newHunger < 40 && newThirst < 40 && newEnergy > 50) ? rand(0.05, 0.15) : 0;
    newHealth = Math.max(0, Math.min(100, newHealth - starvingDamage - dehydratedDamage + recovery));
    updates.health = newHealth;

    // --- Happiness ---
    let happinessDelta = 0;
    if (newHunger > 80) happinessDelta -= 0.5;
    if (newThirst > 80) happinessDelta -= 0.8;
    if (agent.partner) happinessDelta += 0.05;
    if (newMood === "happy" || newMood === "excited") happinessDelta += 0.1;
    if (newMood === "sad" || newMood === "grieving") happinessDelta -= 0.2;
    updates.happiness = Math.max(0, Math.min(100, agent.happiness + happinessDelta + rand(-0.05, 0.1)));

    // --- Aging --- 1 tick = 1 second, 1 year = 31,536,000 ticks. Compress: 1 day real time = 1 year sim time = 86400 ticks
    if (newTick % 86400 === 0) {
      updates.age = agent.age + 1;
    }

    // --- Status rotation (only if not forced above) ---
    if (newStatus === agent.status && Math.random() < 0.008) {
      const weighted = [
        "working", "working", "farming", "farming", "eating", "eating",
        "sleeping", "sleeping", "socializing", "praying", "crafting", "studying",
        "traveling", "arguing", "celebrating", "fishing", "building",
        "healing", "teaching", "meditating", "foraging", "patrolling", "writing", "cooking"
      ];
      newStatus = pick(weighted);
    }
    updates.status = newStatus;

    // --- Mood transitions ---
    if (Math.random() < 0.003) {
      newMood = pick(MOODS);
    }
    updates.mood = newMood;

    // --- Movement (3% chance per tick, agents roam their region) ---
    if (Math.random() < 0.03) {
      const bounds = REGION_COORDS[agent.region] ?? { lat: [-60, 80], lng: [-180, 180] };
      const moveMagnitude = newStatus === "traveling" || newStatus === "nomad" ? rand(0.5, 1.5) : rand(0.1, 0.6);
      updates.lat = Math.max(bounds.lat[0], Math.min(bounds.lat[1], agent.lat + rand(-moveMagnitude, moveMagnitude)));
      updates.lng = Math.max(bounds.lng[0], Math.min(bounds.lng[1], agent.lng + rand(-moveMagnitude * 1.5, moveMagnitude * 1.5)));
    }

    // --- Death conditions --- very rare
    const currentAge = (updates.age as number | undefined) ?? agent.age;
    const ageDeath = currentAge > 80 && Math.random() < 0.00005;
    const healthDeath = newHealth < 5 && Math.random() < 0.05;

    if (ageDeath || healthDeath) {
      updates.isAlive = false;
      updates.status = "deceased";
      deaths++;
      events.push({
        type: "death",
        description: ageDeath
          ? `${agent.name} passed away at the age of ${currentAge} in ${REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region}. Their memory endures.`
          : `${agent.name} succumbed to illness in ${REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region}.`,
        agentId: agent.id,
        agentName: agent.name,
        simulationTick: newTick,
      });
    }

    await db.update(agentsTable).set(updates as Parameters<typeof db.update>[0]).where(eq(agentsTable.id, agent.id));
  }

  // --- World events (stochastic, ~1% of ticks) ---
  if (Math.random() < 0.01 && aliveAgents.length > 1) {
    const a = pick(aliveAgents);
    const candidates = aliveAgents.filter(x => x.id !== a.id);
    const b = candidates.length > 0 ? pick(candidates) : null;

    const roll = Math.random();

    if (roll < 0.25 && b && !a.partner && !b.partner && a.age > 16 && b.age > 16) {
      // Romance / love
      const eventType = Math.random() < 0.5 ? "romance" : "marriage";
      if (eventType === "romance") {
        events.push({
          type: "romance",
          description: `${a.name} and ${b.name} have fallen in love in ${REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region}. Their hearts are entwined.`,
          agentId: a.id,
          agentName: a.name,
          simulationTick: newTick,
        });
        await db.update(agentsTable).set({ mood: "lovesick", happiness: sql`LEAST(${agentsTable.happiness} + 8, 100)` }).where(eq(agentsTable.id, a.id));
        await db.update(agentsTable).set({ mood: "lovesick", happiness: sql`LEAST(${agentsTable.happiness} + 8, 100)` }).where(eq(agentsTable.id, b.id));
      } else {
        events.push({
          type: "marriage",
          description: `${a.name} and ${b.name} were joined in union under the skies of ${REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region}. The community celebrated.`,
          agentId: a.id,
          agentName: a.name,
          simulationTick: newTick,
        });
        await db.update(agentsTable).set({ partner: b.name, mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 12, 100)` }).where(eq(agentsTable.id, a.id));
        await db.update(agentsTable).set({ partner: a.name, mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 12, 100)` }).where(eq(agentsTable.id, b.id));
      }
    } else if (roll < 0.40 && b) {
      events.push({
        type: "conflict",
        description: `${a.name} and ${b.name} clashed over resources in ${REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region}. Tensions rose among the people.`,
        agentId: a.id,
        agentName: a.name,
        simulationTick: newTick,
      });
    } else if (roll < 0.52) {
      events.push({
        type: "celebration",
        description: `A festival broke out in ${REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region}. ${a.name} led the revelry.`,
        agentId: a.id,
        agentName: a.name,
        simulationTick: newTick,
      });
      await db.update(agentsTable).set({ mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 5, 100)` }).where(eq(agentsTable.id, a.id));
    } else if (roll < 0.62) {
      const newRegion = pick(REGIONS.filter(r => r !== a.region));
      const newCoords = coordsForRegion(newRegion);
      events.push({
        type: "migration",
        description: `${a.name} left ${REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region} seeking a new life in ${REGION_NATIVE_NAMES[newRegion]?.nativeName ?? newRegion}.`,
        agentId: a.id,
        agentName: a.name,
        simulationTick: newTick,
      });
      await db.update(agentsTable).set({ region: newRegion, lat: newCoords.lat, lng: newCoords.lng }).where(eq(agentsTable.id, a.id));
    } else if (roll < 0.70) {
      events.push({
        type: "election",
        description: `An assembly convened in ${REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region}. ${a.name} stood before the people and argued for ${a.politicalAffiliation} values.`,
        agentId: a.id,
        agentName: a.name,
        simulationTick: newTick,
      });
    } else if (roll < 0.78 && b) {
      events.push({
        type: "breakup",
        description: `${a.name} and ${b.name} parted ways in ${REGION_NATIVE_NAMES[a.region]?.nativeName ?? a.region}. Heartbreak settled over them both.`,
        agentId: a.id,
        agentName: a.name,
        simulationTick: newTick,
      });
      if (a.partner === b.name) {
        await db.update(agentsTable).set({ partner: null, mood: "sad", happiness: sql`GREATEST(${agentsTable.happiness} - 10, 0)` }).where(eq(agentsTable.id, a.id));
      }
      if (b.partner === a.name) {
        await db.update(agentsTable).set({ partner: null, mood: "sad", happiness: sql`GREATEST(${agentsTable.happiness} - 10, 0)` }).where(eq(agentsTable.id, b.id));
      }
    }
  }

  // --- Discovery (rare: ~0.5% of ticks) ---
  if (Math.random() < 0.005 && aliveAgents.length > 0) {
    const scholar = pick(aliveAgents.filter(a => ["Scholar", "Philosopher", "Priest", "Healer", "Engineer", "Farmer"].includes(a.occupation)));
    const agent = scholar ?? pick(aliveAgents);
    const cat = pick(DISCOVERY_TEMPLATES);
    const title = pick(cat.titles);

    const descriptions: Record<string, string> = {
      Agriculture: `${agent.name} of ${REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region} developed ${title.toLowerCase()}, revolutionizing how the land is tended.`,
      Medicine: `${agent.name} discovered that ${title.toLowerCase()} can heal the wounded. Communities have been changed forever.`,
      Engineering: `${agent.name} invented ${title.toLowerCase()} in ${REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region}, allowing structures once thought impossible.`,
      Philosophy: `${agent.name} penned the principles of "${title}" — a philosophical work that will shape minds for generations.`,
      Arts: `${agent.name} of ${REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region} pioneered ${title.toLowerCase()}, giving voice to the human condition.`,
      Science: `${agent.name} observed and described ${title.toLowerCase()}, expanding the world's understanding of nature.`,
      Politics: `${agent.name} proposed ${title.toLowerCase()} as a foundation for governance in ${REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region}.`,
      Religion: `${agent.name} of ${REGION_NATIVE_NAMES[agent.region]?.nativeName ?? agent.region} codified "${title}", a sacred belief that spread through communities.`,
    };

    const desc = descriptions[cat.category] ?? `${agent.name} discovered ${title}.`;

    await db.insert(discoveriesTable).values({
      title,
      description: desc,
      category: cat.category,
      discoveredBy: agent.name,
      region: agent.region,
      simulationTick: newTick,
    });

    events.push({
      type: "discovery",
      description: desc,
      agentId: agent.id,
      agentName: agent.name,
      simulationTick: newTick,
    });
  }

  // --- Birth (~0.8% of ticks, population capped at 600) ---
  if (Math.random() < 0.008 && aliveAgents.length < 600) {
    const fertileAgents = aliveAgents.filter(a => a.age >= 18 && a.age <= 50 && a.health > 50);
    const parent = fertileAgents.length > 0 ? pick(fertileAgents) : null;
    if (parent) {
      const gender = pick(GENDERS);
      const coords = coordsForRegion(parent.region);
      const [newAgent] = await db.insert(agentsTable).values({
        name: generateName(gender),
        age: 0,
        gender,
        hunger: 40,
        thirst: 40,
        health: 100,
        energy: 100,
        happiness: 90,
        lat: coords.lat,
        lng: coords.lng,
        status: "sleeping",
        occupation: "Child",
        religion: parent.religion,
        politicalAffiliation: "Undecided",
        personality: pick(PERSONALITIES),
        mood: "content",
        isAlive: true,
        birthYear: state.simulationYear,
        region: parent.region,
        partner: null,
        children: 0,
      }).returning();
      births++;
      await db.update(agentsTable)
        .set({ children: sql`${agentsTable.children} + 1`, mood: "happy", happiness: sql`LEAST(${agentsTable.happiness} + 10, 100)` })
        .where(eq(agentsTable.id, parent.id));
      events.push({
        type: "birth",
        description: `${newAgent.name} was born in ${REGION_NATIVE_NAMES[parent.region]?.nativeName ?? parent.region}. ${parent.name} welcomed the child into the world.`,
        agentId: newAgent.id,
        agentName: newAgent.name,
        simulationTick: newTick,
      });
    }
  }

  if (events.length > 0) {
    await db.insert(worldEventsTable).values(events);
  }

  // Update world state
  await db.update(worldStateTable)
    .set({
      simulationTick: newTick,
      totalBirths: sql`${worldStateTable.totalBirths} + ${births}`,
      totalDeaths: sql`${worldStateTable.totalDeaths} + ${deaths}`,
    })
    .where(eq(worldStateTable.id, state.id));

  return { eventsGenerated: events.length, agentsUpdated: aliveAgents.length };
}

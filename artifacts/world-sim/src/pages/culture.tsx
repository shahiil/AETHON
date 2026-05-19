import { useGetWorldPolitics, getGetWorldPoliticsQueryKey } from "@workspace/api-client-react";

interface RegionCulture {
  native: string;
  region: string;
  language: string;
  langDesc: string;
  words: { word: string; meaning: string }[];
  practices: string;
  beliefs: string;
  art: string;
  greeting: string;
}

const CULTURES: RegionCulture[] = [
  {
    native: "VORUNDAL", region: "North America",
    language: "Vorunthic",
    langDesc: "A guttural tongue with hard consonants and long vowel chains, spoken across the plains and forests of the morning wind.",
    words: [
      { word: "keth-vor", meaning: "hello / safe path" },
      { word: "undral", meaning: "water / river" },
      { word: "braak", meaning: "fire" },
      { word: "solvaas", meaning: "peace" },
      { word: "thren", meaning: "trade / exchange" },
      { word: "varuun", meaning: "spirit / ancestor" },
    ],
    practices: "Vorundali hunters mark their first kill with ash on their brow. Councils are held at sunrise with no weapons drawn. The dead are wrapped in bark and left to the forest floor.",
    beliefs: "Spirits of slain animals must be thanked aloud, or they haunt the hunter's sleep. The Morning Wind is a god that delivers news between villages.",
    art: "Birchwood carvings, throat-singing around fires, and elaborate bead-maps that chart migration routes.",
    greeting: "Keth-vor, wanderer. May your path find water.",
  },
  {
    native: "KAYAMARA", region: "South America",
    language: "Kayali",
    langDesc: "A flowing, nasal language where tone carries meaning. Silence between words is grammatically meaningful.",
    words: [
      { word: "aya-mé", meaning: "hello / I see you" },
      { word: "tiru", meaning: "water / life-flow" },
      { word: "kuyá", meaning: "fire / warmth" },
      { word: "huana", meaning: "peace / stillness" },
      { word: "mirá", meaning: "trade / gift" },
      { word: "kayuu", meaning: "spirit / green force" },
    ],
    practices: "Seeds are sung to before planting. Disputes are settled by the eldest woman in the community. Children are named twice — once at birth, once at first flood season.",
    beliefs: "The jungle breathes and listens. Cutting a tree without ceremony invites sickness. The dead return as birds carrying warnings.",
    art: "Woven grass tapestries encoding genealogies, drum-based long-distance communication, body painting at festivals.",
    greeting: "Aya-mé, iru-kami. The green road brought you here.",
  },
  {
    native: "SYLVETH", region: "Western Europe",
    language: "Sylvethi",
    langDesc: "A lilting language of the old stone halls — soft consonants, rolling Rs, and an elaborate system of honorifics for age and craft.",
    words: [
      { word: "saelveth", meaning: "hello / well-met" },
      { word: "aveln", meaning: "water / rain" },
      { word: "kindra", meaning: "fire / hearth" },
      { word: "paeris", meaning: "peace / accord" },
      { word: "brael", meaning: "trade / fair exchange" },
      { word: "anúr", meaning: "spirit / soul-light" },
    ],
    practices: "Craftsmen stamp completed works with their blood-mark. Marriages require witness of three elders. The first harvest is burned — not eaten — as payment to the soil.",
    beliefs: "Stone holds memory; every wall knows who built it. Oaths sworn on iron are unbreakable. The dead whisper in the wind before winter storms.",
    art: "Illuminated manuscripts, stone relief carving, seven-part choral harmonies, elaborate tapestry calendars.",
    greeting: "Saelveth, wanderer. The fire is yours while you rest.",
  },
  {
    native: "DRAVOSS", region: "Eastern Europe",
    language: "Dravic",
    langDesc: "A harsh, clipped language built for cold plains and long silences. Verbs precede nouns. Insults are considered a form of respect.",
    words: [
      { word: "vrak", meaning: "hello / I acknowledge you" },
      { word: "dolva", meaning: "water / melt" },
      { word: "zhaar", meaning: "fire / survival" },
      { word: "kolvaar", meaning: "peace / no-fight" },
      { word: "targa", meaning: "trade / barter" },
      { word: "dravul", meaning: "spirit / cold-ghost" },
    ],
    practices: "Disputes are resolved by a three-day fast — first to break loses. Bodies are burned before dawn. Children must survive one night alone in the plains before adulthood.",
    beliefs: "Winter is a punishment that must be endured without complaint. Showing weakness in grief invites the long cold. Ancestors live in the ice and must be consulted before major decisions.",
    art: "Iron-work filigree, bone-carved epic poems, war-drum compositions performed by hammer on frozen ground.",
    greeting: "Vrak. You're alive. Good.",
  },
  {
    native: "KESSAHAR", region: "Middle East",
    language: "Kessari",
    langDesc: "A melodic, highly metaphorical language where poetry and everyday speech are indistinguishable. Every greeting contains a small blessing.",
    words: [
      { word: "salha-kess", meaning: "hello / may you be whole" },
      { word: "miyan", meaning: "water / gift of sky" },
      { word: "nar-ula", meaning: "fire / the knowing heat" },
      { word: "salaam-dur", meaning: "peace / the end of dust" },
      { word: "zarak", meaning: "trade / the exchange of trust" },
      { word: "ruhaan", meaning: "spirit / the breath behind breath" },
    ],
    practices: "Hospitality is sacred; turning away a traveler brings 40 days of bad fortune. Trade agreements are sealed with shared food, never paper. The dead are buried facing dawn.",
    beliefs: "Every act has a weight that tips an invisible scale. Merchants who cheat lose their luck permanently. Dreams are messages from dead relatives.",
    art: "Geometric tile-work, epic oral poetry cycles spanning hundreds of verses, intricate perfume-blending as a spiritual practice.",
    greeting: "Salha-kess, stranger. My shade is yours.",
  },
  {
    native: "UMBARA", region: "Sub-Saharan Africa",
    language: "Umbari",
    langDesc: "A tonal, click-infused language where pitch determines meaning. Extended metaphors run through everyday speech like veins through rock.",
    words: [
      { word: "oba!k", meaning: "hello / I am present" },
      { word: "maji-nda", meaning: "water / the world's blood" },
      { word: "motos", meaning: "fire / the one that eats" },
      { word: "amani-ku", meaning: "peace / lion sleeping" },
      { word: "biasha", meaning: "trade / the useful lie" },
      { word: "roho-ndaa", meaning: "spirit / the deep self" },
    ],
    practices: "Community decisions require unanimous agreement — deliberation can last weeks. Coming-of-age rites involve three days of fasting and storytelling. All births are announced to the village by horn.",
    beliefs: "Ancestors vote in community councils through the eldest living voice. Stingy people's crops fail. Those who die angry become lightning.",
    art: "Polyrhythmic drum ensembles, call-and-response oral histories, geometric body scarification, woven proverb-cloth.",
    greeting: "Oba!k, friend. Your hunger ends here.",
  },
  {
    native: "SOLETH", region: "North Africa",
    language: "Solethic",
    langDesc: "A crisp, formal language of the sun-born — terse, precise, and ancient. Written in geometric script carved into clay.",
    words: [
      { word: "akem", meaning: "hello / the sun sees you" },
      { word: "nia", meaning: "water / life" },
      { word: "nour", meaning: "fire / sun's child" },
      { word: "selm", meaning: "peace / the settled sand" },
      { word: "baraka", meaning: "trade / blessed exchange" },
      { word: "rûh", meaning: "spirit / immortal breath" },
    ],
    practices: "Contracts are carved, never spoken. Oaths include a witness and a price for breaking. Mourning lasts exactly seven days with communal feasting.",
    beliefs: "The sun judges every lie told at noon. Water must never be wasted — even a drop carries a name. The desert remembers all crimes.",
    art: "Monumental carved histories, geometric mathematics as sacred practice, astronomy-based calendar festivals.",
    greeting: "Akem, wanderer. The sand has a memory of your steps.",
  },
  {
    native: "INDAVAR", region: "South Asia",
    language: "Indavari",
    langDesc: "A layered, polysyllabic language rich in compound words that describe emotional states with geometric precision.",
    words: [
      { word: "namaste-va", meaning: "hello / the divine in me greets yours" },
      { word: "jal-amrit", meaning: "water / nectar of rivers" },
      { word: "agni-dev", meaning: "fire / god of transformation" },
      { word: "shanti-lok", meaning: "peace / world at rest" },
      { word: "vanik-dharma", meaning: "trade / merchant's duty" },
      { word: "atma-deep", meaning: "spirit / inner lamp" },
    ],
    practices: "Marriages are negotiated by astrologers. Eldest children inherit the trade. Disputes are taken before a council of five unrelated elders.",
    beliefs: "Deeds in life determine the form of the next. Rivers are sacred and must never be polluted. Hospitality to strangers earns divine merit.",
    art: "Epic sung narratives, intricate floor mandalas, percussion-and-drone musical compositions, textile pattern-writing.",
    greeting: "Namaste-va. May your road be free of stones.",
  },
  {
    native: "ZHENORI", region: "East Asia",
    language: "Zhenoric",
    langDesc: "A tonal, monosyllabic language of rising depths — each character a concept, each sentence a poem. Written forms carry more meaning than spoken.",
    words: [
      { word: "zhǎo", meaning: "hello / morning greeting" },
      { word: "shuǐ-yān", meaning: "water / mirror of sky" },
      { word: "huǒ-ming", meaning: "fire / life force" },
      { word: "hé-píng", meaning: "peace / balanced harmony" },
      { word: "mào-yì", meaning: "trade / the bridge of goods" },
      { word: "líng-hún", meaning: "spirit / the wandering soul" },
    ],
    practices: "Ancestors are consulted before every major decision via ritual burning of paper offerings. Merchants keep immaculate written records — dishonesty in records is punishable by exile.",
    beliefs: "Balance between forces governs all events. A prosperous person owes 10% of gains to community. Dying in debt shames three generations.",
    art: "Brush calligraphy as meditative practice, opera with elaborate stylized movement, porcelain as spiritual record-keeping.",
    greeting: "Zhǎo. You have walked far. Eat.",
  },
  {
    native: "THALVUR", region: "Oceania",
    language: "Thalvic",
    langDesc: "A rhythmic, wave-patterned language where stories are navigational and every noun has a direction embedded in it.",
    words: [
      { word: "kia-ora", meaning: "hello / be well" },
      { word: "vai-noa", meaning: "water / free ocean" },
      { word: "ahi-roa", meaning: "fire / long fire" },
      { word: "rongo", meaning: "peace / the listening" },
      { word: "hoko", meaning: "trade / the crossing" },
      { word: "wairua", meaning: "spirit / second self" },
    ],
    practices: "Navigation knowledge is the highest currency — master navigators outrank chiefs. Oral histories are sung across three nights. The dead are sent to sea.",
    beliefs: "Stars are ancestors watching. Whales carry messages between islands. Those who waste food anger the deep.",
    art: "Tattoo-genealogies covering the entire body, sung navigation charts, haka-style group storytelling with percussive movement.",
    greeting: "Kia-ora, traveler. Which star brought you here?",
  },
  {
    native: "NORDVELD", region: "Scandinavia",
    language: "Nordveldi",
    langDesc: "A harsh, beautiful language of the world's crown — poetry is a legal requirement for oaths. Every longhouse has its own dialect.",
    words: [
      { word: "heill", meaning: "hello / be whole" },
      { word: "vatn-dýr", meaning: "water / the deep beast" },
      { word: "eldr-kona", meaning: "fire / fire-wife" },
      { word: "friðr", meaning: "peace / the year between wars" },
      { word: "kaup", meaning: "trade / the fair deal" },
      { word: "hugr", meaning: "spirit / mind-self" },
    ],
    practices: "All disputes must be poeticized before a council — a poor verse loses the case. The dead are honored with a year of open-door feasting. Raiders pay a peace-tax when returning home.",
    beliefs: "The world-tree holds all fates. Death in bed is shameful. The brave dead feast forever in the hall at the top of the sky.",
    art: "Runic stone-poetry, saga recitation lasting weeks, master woodcarving that encodes mythology into architecture.",
    greeting: "Heill, road-walker. The ale is yours.",
  },
];

const REGION_COLORS: Record<string, string> = {
  "VORUNDAL": "#00ff44", "KAYAMARA": "#44ff88", "SYLVETH": "#88ffcc",
  "DRAVOSS": "#00cc88", "KESSAHAR": "#ffcc00", "UMBARA": "#ff8800",
  "SOLETH": "#ffaa44", "INDAVAR": "#ff6688", "ZHENORI": "#cc44ff",
  "THALVUR": "#44ccff", "NORDVELD": "#88aaff",
};

export default function Culture() {
  const { data: politics } = useGetWorldPolitics({
    query: { refetchInterval: 15000, queryKey: getGetWorldPoliticsQueryKey() }
  });

  const globalReligions = politics?.religions ?? [];
  const topGlobalReligions = [...globalReligions].sort((a, b) => b.count - a.count).slice(0, 6);

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <div className="border border-primary/40 bg-card p-4 flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <h1 className="text-primary font-bold tracking-widest text-lg mb-1">CULTURE_DB // AETHON CIVILIZATIONS</h1>
          <p className="text-muted-foreground text-xs tracking-wider">
            Languages, traditions, and beliefs of the world's peoples — evolved naturally across {CULTURES.length} distinct regions.
          </p>
        </div>
        {topGlobalReligions.length > 0 && (
          <div className="border border-border/40 bg-black/20 p-3 min-w-[220px]">
            <div className="text-[10px] text-muted-foreground tracking-widest mb-2">WORLD RELIGIONS (LIVE)</div>
            <div className="space-y-1.5">
              {topGlobalReligions.map(r => (
                <div key={r.label} className="flex items-center gap-2">
                  <div className="text-[10px] text-muted-foreground w-24 truncate shrink-0">{r.label}</div>
                  <div className="flex-1 h-1.5 bg-border/40">
                    <div className="h-full bg-primary/60" style={{ width: `${r.percentage}%` }} />
                  </div>
                  <div className="text-[10px] text-muted-foreground w-8 text-right">{Math.round(r.percentage)}%</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {CULTURES.map(c => {
          const accent = REGION_COLORS[c.native] ?? "#00ff44";

          return (
            <div key={c.native}
                 className="border border-border bg-card flex flex-col"
                 style={{ boxShadow: `0 0 20px ${accent}11 inset` }}>

              {/* Header */}
              <div className="p-4 border-b border-border/50 flex items-start justify-between gap-4">
                <div>
                  <div className="font-bold tracking-widest text-sm" style={{ color: accent }}>{c.native}</div>
                  <div className="text-muted-foreground text-xs mt-0.5">{c.region}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold tracking-widest" style={{ color: accent }}>{c.language}</div>
                  <div className="text-muted-foreground text-[10px] mt-0.5 max-w-[200px] text-right leading-snug">{c.langDesc.split(" — ")[0]}</div>
                </div>
              </div>

              {/* Greeting */}
              <div className="px-4 py-2 border-b border-border/30"
                   style={{ background: `${accent}08` }}>
                <div className="text-[10px] text-muted-foreground tracking-widest mb-0.5">COMMON GREETING</div>
                <div className="text-xs italic" style={{ color: accent }}>"{c.greeting}"</div>
              </div>

              {/* Language sample */}
              <div className="p-4 border-b border-border/30">
                <div className="text-[10px] text-muted-foreground tracking-widest mb-2">VOCABULARY SAMPLE</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {c.words.map(w => (
                    <div key={w.word} className="flex gap-2 items-baseline">
                      <span className="font-bold text-xs shrink-0" style={{ color: accent }}>{w.word}</span>
                      <span className="text-muted-foreground text-[10px] truncate">{w.meaning}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Practices + Beliefs */}
              <div className="p-4 border-b border-border/30 grid grid-cols-1 gap-3">
                <div>
                  <div className="text-[10px] text-muted-foreground tracking-widest mb-1">CULTURAL PRACTICES</div>
                  <p className="text-xs text-foreground/80 leading-relaxed">{c.practices}</p>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground tracking-widest mb-1">BELIEFS</div>
                  <p className="text-xs text-foreground/80 leading-relaxed">{c.beliefs}</p>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground tracking-widest mb-1">ART &amp; EXPRESSION</div>
                  <p className="text-xs text-foreground/80 leading-relaxed">{c.art}</p>
                </div>
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
}

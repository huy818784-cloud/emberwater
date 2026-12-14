// Emberwater — species table, shop catalogue and tuning constants.
// Every fish is drawn procedurally from these parameters (body colour, belly,
// fin, pattern, proportions), so the lake holds ten visibly different species
// with no image assets at all.

const SPECIES = [
  { id:'bluegill', name:'Bluegill',        rarity:1, weight:34, kg:[0.2,0.9],   price:9,   depth:0.25, fight:0.35, len:0.62,
    body:'#3f7fbf', belly:'#cfe6f7', fin:'#274b73', accent:'#ffd166', pattern:'bars',
    blurb:'A palm-sized panfish that guards the reed beds and bites at anything that glitters.' },
  { id:'perch',    name:'Golden Perch',    rarity:1, weight:26, kg:[0.3,1.4],   price:11,  depth:0.35, fight:0.45, len:0.78,
    body:'#d9a441', belly:'#f7e3ae', fin:'#8a5a1d', accent:'#5b3a12', pattern:'bars',
    blurb:'Striped like a tiny tiger, it hunts in schools along the sunlit shallows.' },
  { id:'trout',    name:'Rainbow Trout',   rarity:2, weight:20, kg:[0.6,2.6],   price:16,  depth:0.45, fight:0.75, len:1.0,
    body:'#7fb069', belly:'#f2e8cf', fin:'#4c7a45', accent:'#ef6f9c', pattern:'spots',
    blurb:'A pink ribbon down its flank. Leaps twice before it ever tires.' },
  { id:'bass',     name:'Largemouth Bass', rarity:2, weight:16, kg:[0.8,3.8],   price:18,  depth:0.5,  fight:0.9,  len:1.05,
    body:'#5d8a4a', belly:'#e8f0d0', fin:'#38542c', accent:'#24381c', pattern:'stripe',
    blurb:'Ambush predator of the lily pads. Hits like a dropped toolbox.' },
  { id:'carp',     name:'Mirror Carp',     rarity:2, weight:13, kg:[1.5,6.0],   price:14,  depth:0.8,  fight:0.85, len:1.15,
    body:'#c98f4e', belly:'#f3ddba', fin:'#8a5a2b', accent:'#ffe9b8', pattern:'scales',
    blurb:'Slow, wise and heavy. Its scattered mirror scales catch the last light.' },
  { id:'catfish',  name:'Whisker Catfish', rarity:3, weight:9,  kg:[2.0,9.0],   price:20,  depth:0.9,  fight:1.15, len:1.25,
    body:'#5a5f8a', belly:'#c9cbe0', fin:'#34385c', accent:'#e8e9f5', pattern:'whiskers',
    blurb:'Feels the lake through its whiskers and sulks along the muddy bottom.' },
  { id:'pike',     name:'Northern Pike',   rarity:3, weight:7,  kg:[1.8,7.5],   price:26,  depth:0.55, fight:1.3,  len:1.45,
    body:'#4e7d5a', belly:'#e6eed2', fin:'#2f4f38', accent:'#d9e8a8', pattern:'spots',
    blurb:'A green torpedo with a duckbill jaw. Mind your fingers, and your line.' },
  { id:'koi',      name:'Ember Koi',       rarity:4, weight:3.2,kg:[1.2,4.5],   price:45,  depth:0.4,  fight:1.0,  len:1.1,
    body:'#f4f1e6', belly:'#fffaf0', fin:'#f0855c', accent:'#e4572e', pattern:'patches',
    blurb:'White as paper, patched with ember orange. The harbour pays a fortune for one.' },
  { id:'eel',      name:'Moon Eel',        rarity:4, weight:2.2,kg:[0.8,3.2],   price:60, depth:0.95, fight:1.45, len:1.7,
    body:'#8ea7c2', belly:'#e8f1fa', fin:'#5b7b9c', accent:'#bfe3ff', pattern:'glow',
    blurb:'It only rises when the moon touches the water, trailing pale light.' },
  { id:'sturgeon', name:'Crystal Sturgeon',rarity:5, weight:0.9,kg:[6.0,18.0],  price:28,  depth:0.85, fight:1.8,  len:1.9,
    body:'#7d8fa3', belly:'#eef4f8', fin:'#4a5d70', accent:'#a8e6ff', pattern:'plates',
    blurb:'An armoured elder of the deep channel. One catch can pay for the whole season.' },
];

const RARITY = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const RARITY_COLOR = ['', '#b8c7d9', '#7fd08a', '#5ec8e6', '#c792ff', '#ffc857'];

// Four upgrade tracks, three tiers each. `effect` is read by the simulation.
const SHOP = [
  { id:'rod',  icon:'🎣', name:'Rod',  tiers:[
    { name:'Willow Rod',      cost:0,   desc:'Your grandfather\u2019s. Bends, mostly.' },
    { name:'Carbon Rod',      cost:60,  desc:'+35% cast range, faster reel.' },
    { name:'Emberglass Rod',  cost:160, desc:'+70% cast range, much faster reel.' } ] },
  { id:'line', icon:'🧵', name:'Line', tiers:[
    { name:'Cotton Line',     cost:0,   desc:'Snaps if you bully it.' },
    { name:'Braided Line',    cost:55,  desc:'Tension limit +45%.' },
    { name:'Spider-Silk Line',cost:150, desc:'Tension limit +100%.' } ] },
  { id:'lure', icon:'✨', name:'Lure', tiers:[
    { name:'Tin Spoon',       cost:0,   desc:'Shiny enough for panfish.' },
    { name:'Firefly Lure',    cost:70,  desc:'Rare fish notice you sooner.' },
    { name:'Moonstone Lure',  cost:190, desc:'Legends rise from the deep.' } ] },
  { id:'bait', icon:'🪱', name:'Bait', tiers:[
    { name:'Garden Worms',    cost:0,   desc:'Honest worms, honest fish.' },
    { name:'Honey Grubs',     cost:45,  desc:'Bites come 40% faster.' },
    { name:'Star Anise Paste',cost:120, desc:'Bites come twice as fast.' } ] },
];

const DAY_SECONDS = 240;      // one dusk of fishing, 17:00 -> 21:00
const DAY_GOAL = 150;         // dollars the harbour stall hopes for
const START_MONEY = 25;

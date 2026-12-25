/* ============================================================
   fungi.js — what the Fungi & Mushrooms section teaches.

   Written for learning to recognise and record fungi, never for
   deciding what to eat. Nothing here says a mushroom is edible.
   ============================================================ */
window.FUNGI = {
  TAXON: 47170, // kingdom Fungi on iNaturalist

  /* the shots that make a find identifiable later */
  slots: [
    { id: 'habitat', icon: '🌲', name: 'Where it grows', hint: 'Step back: the tree, log or lawn' },
    { id: 'top', icon: '🍄', name: 'Top of the cap', hint: 'With a coin or ruler for size' },
    { id: 'under', icon: '🔃', name: 'Underside', hint: 'Gills, pores or teeth, in focus' },
    { id: 'side', icon: '📐', name: 'Side view', hint: 'How gills meet the stem; any ring' },
    { id: 'base', icon: '⛏️', name: 'Base, dug up', hint: 'Never pulled: look for a sac' },
    { id: 'cut', icon: '🔪', name: 'Cut in half', hint: 'Top to bottom; again after 5 minutes' },
    { id: 'print', icon: '🖤', name: 'Spore print', hint: 'On white and black paper' }
  ],
  pins: ['cap', 'cap margin', 'warts', 'gills', 'pores', 'teeth', 'ridges', 'stem', 'ring', 'volva', 'bulb', 'mycelium', 'flesh', 'bruising', 'milk', 'scales', 'umbo', 'spore print', 'tree it grows on'],

  /* the diagram: x, y are on a 600 x 460 drawing */
  parts: [
    { id: 'cap', n: 'Cap (pileus)', x: 300, y: 72, d: 'The umbrella that keeps rain off the spores. Record its width, colour, whether it is dry, sticky or slimy, and how it changes with age: young caps are often domes, old ones flat or upturned.' },
    { id: 'warts', n: 'Warts', x: 226, y: 92, d: 'Torn scraps of the universal veil that wrapped the whole young mushroom. They sit on the skin and rain can wash them off, so their absence proves nothing.' },
    { id: 'margin', n: 'Margin', x: 488, y: 176, d: 'The cap’s edge. Note if it is smooth, lined like a comb, split, inrolled, or hung with shreds of veil.' },
    { id: 'gills', n: 'Gills (lamellae)', x: 392, y: 196, d: 'Thin blades that multiply the surface that makes spores. Record the colour in a young and an old one, how crowded they are, and how they meet the stem. Other fungi use pores, teeth or ridges for the same job.' },
    { id: 'flesh', n: 'Flesh (context)', x: 300, y: 128, d: 'The inside of the cap. Slice it and watch for five minutes: some boletes turn blue in seconds, milk caps bleed, others stay white. Smell it too: almond, anise, radish, flour, bleach. Never smell a false morel or a ripe puffball.' },
    { id: 'ring', n: 'Ring (annulus)', x: 338, y: 248, d: 'What is left of the partial veil that once covered the gills. It can be a skirt, a collar, a cobweb, or gone. Look for spores that have fallen on it: a free spore print.' },
    { id: 'stem', n: 'Stem (stipe)', x: 300, y: 300, d: 'Lifts the cap into moving air. Note its texture, whether it is hollow, and whether it snaps like chalk (Russula and Lactarius) or tears in strings.' },
    { id: 'volva', n: 'Volva', x: 246, y: 366, d: 'A cup or sac at the base, the lower half of the universal veil. It is the most important thing to check for and the easiest to leave behind in the soil. A volva with a ring and white gills is the pattern of the deadly Amanitas.' },
    { id: 'mycelium', n: 'Mycelium', x: 300, y: 420, d: 'The fungus itself: a web of threads one cell wide, digesting wood or trading minerals for sugar with tree roots. The mushroom is only its fruit. Picking one harms the fungus about as much as picking an apple harms the tree.' },
    { id: 'spores', n: 'Spores', x: 456, y: 270, d: 'Single cells, a hundred or so to a millimetre, falling by the million an hour from a large cap. In a pile they show a colour, and that colour narrows the possibilities faster than any other test you can do at home.' }
  ],

  attach: [
    { id: 'free', n: 'Free', d: 'Stop short of the stem' },
    { id: 'adnate', n: 'Attached', d: 'Meet it squarely' },
    { id: 'notched', n: 'Notched', d: 'Dip up just before it' },
    { id: 'decurrent', n: 'Running down', d: 'Continue down the stem' }
  ],

  spores: [
    { id: 'white', n: 'White to cream', c: '#f6f1e1', g: 'Amanita, Armillaria, Mycena, Pleurotus, most Russula and Lactarius. Shows only on dark paper.' },
    { id: 'pink', n: 'Pink to salmon', c: '#dba08c', g: 'Entoloma, Pluteus, Volvariella.' },
    { id: 'rusty', n: 'Rusty to yellow-brown', c: '#a5592a', g: 'Cortinarius, Galerina, Gymnopilus, Pholiota. Two of these groups contain deadly species.' },
    { id: 'choc', n: 'Chocolate to purple-brown', c: '#4c2c29', g: 'Agaricus, Hypholoma, Stropharia.' },
    { id: 'olive', n: 'Olive-brown', c: '#6f6233', g: 'Most boletes, the soft mushrooms with pores.' },
    { id: 'black', n: 'Black', c: '#17150f', g: 'Coprinus and the other inky caps, Panaeolus.' },
    { id: 'green', n: 'Dull green', c: '#8b9b72', g: 'Chlorophyllum molybdites, the poisonous green-spored parasol. Almost nothing else.' }
  ],

  /* what is under the cap: the first question of every key */
  groups: [
    { id: 'gills', n: 'Gills', icon: '🍄', sci: 'Russula emetica', look: 'Separate blades you can bend with a fingernail.', more: 'The largest group and the hardest. Next, take a spore print and look for a ring and a volva.' },
    { id: 'pores', n: 'Pores, soft body', icon: '🧽', sci: 'Exsudoporus frostii', look: 'A sponge of tubes under a fleshy cap with a central stem. The sponge peels away.', more: 'Boletes. Nearly all live on tree roots, so record the trees. Cut one and watch for blue.' },
    { id: 'shelf', n: 'Pores, tough shelf', icon: '🪵', sci: 'Trametes versicolor', look: 'A leathery or woody bracket on wood, pores sometimes too fine to see without a lens.', more: 'Polypores. They recycle the forest’s dead timber. Many last all winter, which makes them the group to learn in January.' },
    { id: 'teeth', n: 'Teeth', icon: '🦷', sci: 'Hericium americanum', look: 'Hanging spines, like icicles or a hedgehog’s underside.', more: 'A small group, and one of the easiest to recognise to genus.' },
    { id: 'ridges', n: 'Blunt ridges', icon: '🎺', sci: 'Cantharellus cinnabarinus', look: 'Low forking wrinkles that are part of the flesh. They will not peel off as blades.', more: 'Chanterelles and trumpets. Telling a ridge from a true gill is a skill to practise on many specimens.' },
    { id: 'ball', n: 'Ball, no opening', icon: '⚪', sci: 'Lycoperdon perlatum', look: 'A sphere or pear with the spores inside.', more: 'Puffballs and earthballs. Slice a firm one top to bottom: the egg of an Amanita looks the same from outside and shows a tiny folded mushroom within. If it is dry and papery, leave it shut: the dust is spores and should not be breathed in.' },
    { id: 'cup', n: 'Cup', icon: '🥣', sci: 'Sarcoscypha austriaca', look: 'A bowl or saucer with a smooth lining that makes the spores.', more: 'Mostly sac fungi. Breathe on a ripe one and it may puff out a visible cloud of spores.' },
    { id: 'morel', n: 'Honeycomb or brain', icon: '🧠', sci: 'Morchella americana', look: 'A pitted or wrinkled head on a pale stem, in spring.', more: 'Morels and false morels. Cut lengthwise: a morel is one hollow chamber.' },
    { id: 'coral', n: 'Coral or club', icon: '🪸', sci: 'Artomyces pyxidatus', look: 'Upright branches or single fingers.', more: 'Several unrelated lineages arrived at this shape. The branch tips are the clue: crowned, blunt or sharp.' },
    { id: 'jelly', n: 'Jelly', icon: '🍮', sci: 'Tremella mesenterica', look: 'Rubbery, translucent, shrinking to a crust when dry and swelling again after rain.', more: 'They can dry and revive many times, making spores each time.' },
    { id: 'stink', n: 'Stinkhorn', icon: '🪰', sci: 'Phallus ravenelii', look: 'A spongy column from an egg, tipped with foul slime.', more: 'You will usually smell it first. Insects do the work wind does for the others.' }
  ],

  /* pairs that have fooled people: the reason a picture is never enough */
  pairs: [
    { a: { sci: 'Cantharellus cinnabarinus', n: 'Cinnabar chanterelle' }, b: { sci: 'Omphalotus illudens', n: 'Jack-o’-lantern', bad: true }, t: 'Orange, with something running down the stem', d: 'The chanterelle has blunt, forking ridges, comes up from soil, alone or in loose groups but not joined at the base, and is whitish inside. The jack-o’-lantern has thin sharp gills, grows in clusters from wood or buried roots and is orange all the way through. It causes hours of vomiting.' },
    { a: { sci: 'Armillaria mellea', n: 'Honey mushroom' }, b: { sci: 'Galerina marginata', n: 'Funeral bell', bad: true }, t: 'Brown caps with a ring, on a log in fall', d: 'The honey mushroom’s spore print is white. The funeral bell’s is rusty brown, and it can kill. Its ring is thin and often gone. They can fruit on the same log on the same day, so every single cap has to be checked.' },
    { a: { sci: 'Lycoperdon perlatum', n: 'Common puffball' }, b: { sci: 'Amanita bisporigera', n: 'Destroying angel', bad: true }, t: 'A small white ball in the leaves', d: 'A young destroying angel is still inside its egg. Sliced top to bottom, a puffball is plain white throughout; the egg shows the outline of a cap, gills and stem.' },
    { a: { sci: 'Morchella americana', n: 'Yellow morel' }, b: { sci: 'Gyromitra esculenta', n: 'False morel', bad: true }, t: 'A wrinkled brown head in May', d: 'The morel has pits, like a honeycomb, and one hollow space inside from tip to base. The false morel has folds, like a brain, and is chambered or stuffed inside. Its poison breaks down into a rocket-fuel chemical.' },
    { a: { sci: 'Coprinus comatus', n: 'Shaggy mane' }, b: { sci: 'Chlorophyllum molybdites', n: 'Green-spored parasol', bad: true }, t: 'Tall, white and scaly, on a lawn', d: 'The shaggy mane is a cylinder that melts to black ink from the bottom up. The parasol opens flat, and its gills turn grey-green with age. Take a print: black or green. The parasol is the most common cause of mushroom poisoning in North America.' }
  ],

  /* photographs an identifier needs, by what is under the cap */
  need: { gills: ['top', 'under', 'side', 'base', 'print'], pores: ['top', 'under', 'side', 'base', 'cut'], shelf: ['habitat', 'top', 'under'], teeth: ['habitat', 'side'], ridges: ['top', 'under', 'side', 'cut'], ball: ['top', 'cut'], cup: ['habitat', 'top', 'under'], morel: ['side', 'cut'], coral: ['habitat', 'side', 'cut'], jelly: ['habitat', 'top'], stink: ['side', 'base'] },

  /* What must be true before a find gets one of these names. Checked in December 2026
     against MushroomExpert.com (Michael Kuo) and the sources listed in KATIE.md.
     u under the cap; p spore print; s where it grows; m first and last usual month;
     v volva; r ring; must: things to see for herself; not: what it gets mistaken for;
     lim: why a photograph alone cannot settle it. */
  checks: {
    'Amanita muscaria': { u: ['gills'], p: ['white'], s: ['soil'], m: [7, 11], must: ['Cap yellow to orange, with loose cottony warts', 'Gills white', 'Base a swollen bulb with shaggy rings of tissue above it, not a loose sac'], not: 'Other yellow and orange Amanitas. Rain can wash off the warts.', lim: 'Names in this group are still being revised. Eastern yellow ones are often called variety guessowii.' },
    'Amanita bisporigera': { u: ['gills'], p: ['white'], s: ['soil'], m: [7, 11], v: 'yes', must: ['Pure white all over, cap smooth with no warts', 'Thin skirt-like ring high on the stem', 'White sac round the base, seen after digging', 'Oaks or other hardwoods nearby'], not: 'Volvopluteus, which has a sac but no ring and a pink print, and white Agaricus, which has a chocolate print and no sac.', lim: 'Several white Amanitas here share this look. All of them should be treated as deadly.' },
    'Galerina marginata': { u: ['gills'], p: ['rusty'], s: ['wood'], v: 'no', must: ['On rotting wood, usually clustered', 'Small: cap about 1.5 to 5 cm, brown', 'Gills yellowish, then rusty brown', 'A thin ring, or a faint line where one was'], not: 'Honey mushrooms, velvet foot and many other small brown mushrooms.', lim: 'Small brown mushrooms need a microscope to be sure.' },
    'Omphalotus illudens': { u: ['gills'], p: ['white'], s: ['wood'], m: [7, 11], v: 'no', r: 'no', must: ['Big clusters joined at the base', 'At a hardwood stump or over buried roots, often oak', 'True thin gills running down the stem', 'Flesh orange when cut'], not: 'Chanterelles, which have blunt ridges and grow from soil.' },
    'Chlorophyllum molybdites': { u: ['gills'], p: ['green'], s: ['lawn'], m: [6, 11], v: 'no', must: ['In a lawn or meadow', 'Cap 10 cm or wider, with brown scales on white', 'A ring on the stem', 'Gills white when young, grey-green when old'], not: 'Other parasols. The green spore print is what decides it.' },
    'Coprinus comatus': { u: ['gills'], p: ['black'], s: ['lawn', 'soil'], m: [6, 11], v: 'no', must: ['Tall white cylinder with shaggy scales', 'Gills packed like pages: white, then pink, then black', 'Older ones melting to black ink from the edge'], not: 'Other inky caps, which are greyer and not shaggy.' },
    'Mycena leana': { u: ['gills'], p: ['white'], s: ['wood'], m: [6, 11], v: 'no', r: 'no', must: ['Tight cluster on dead hardwood', 'Cap 1 to 4 cm, bright orange, sticky when wet', 'Gill edges brighter orange than their sides'], not: 'Other small orange mushrooms, which lack the bright gill edge.' },
    'Entoloma abortivum': { u: ['gills'], p: ['pink'], s: ['soil', 'wood'], m: [8, 11], v: 'no', r: 'no', must: ['Grey to grey-brown dry cap, 2 to 8 cm', 'Gills pale grey turning pink', 'Lumpy white knots or honey mushrooms growing near'], not: 'Other Entolomas, several of them poisonous.', lim: 'Without the white knots beside it, call it Entoloma and stop there.' },
    'Armillaria mellea': { u: ['gills'], p: ['white'], s: ['wood'], m: [8, 11], v: 'no', must: ['Tight cluster on or beside hardwood', 'Cap golden yellow, nearly smooth', 'Whitish ring, often with a yellow edge'], not: 'The deadly funeral bell, which has a rusty print and can share the log. Check every cap.', lim: 'North America has about nine honey mushrooms. Some can only be told apart by DNA.' },
    'Calvatia gigantea': { u: ['ball'], m: [8, 10], must: ['Often 20 cm or more across when grown', 'White and smooth outside', 'Inside plain white and even, with no outline of a cap'], not: 'Smaller puffballs, earthballs and Amanita eggs.' },
    'Cantharellus cinnabarinus': { u: ['ridges'], p: ['white', 'pink'], s: ['soil'], m: [6, 10], v: 'no', r: 'no', must: ['Small: cap 1 to 4 cm, pinkish orange', 'Blunt ridges with cross-veins, running down the stem', 'From soil under hardwoods, not joined in a cluster', 'Flesh whitish inside'], not: 'Jack-o’-lanterns and small orange waxcaps, which have true gills.' },
    'Craterellus fallax': { u: ['ridges'], s: ['soil', 'moss'], m: [6, 11], v: 'no', r: 'no', must: ['Hollow funnel, dark grey to black', 'Outside smooth or barely wrinkled', 'Thin and brittle, under oaks or other hardwoods'], not: 'Other dark trumpets and Urnula, a tough black spring cup.' },
    'Exsudoporus frostii': { u: ['pores'], p: ['olive'], s: ['soil'], m: [6, 10], v: 'no', r: 'no', must: ['Cap truly red and sticky', 'Pores red', 'Stem with a deep raised net', 'Blue at once where cut or pressed'], not: 'Other red-pored boletes.' },
    'Scleroderma citrinum': { u: ['ball'], m: [7, 11], must: ['Hard, yellow-brown and coarsely scaly', 'Purple-black inside with a pale rind'], not: 'Puffballs, which are soft and white inside when young.' },
    'Laetiporus sulphureus': { u: ['shelf'], s: ['wood'], m: [6, 11], must: ['Overlapping shelves up on the trunk of a hardwood, usually oak', 'Orange above', 'Pore surface yellow'], not: 'Laetiporus cincinnatus, a rosette at the foot of the tree with white pores, and Laetiporus huroniensis, on conifers.' },
    'Trametes versicolor': { u: ['shelf'], s: ['wood'], must: ['Pores visible with a lens, 3 or more to a millimetre', 'Top velvety', 'Strongly contrasting colour bands', 'Thin and bendy when fresh'], not: 'False turkey tail (Stereum), smooth underneath with no pores, and other Trametes.' },
    'Ganoderma tsugae': { u: ['shelf'], s: ['wood'], m: [5, 11], must: ['On hemlock, checked by its flat needles or bark', 'Top red to orange and varnished', 'Pores white when fresh, bruising brown'], not: 'Other varnished shelves on hardwood.' },
    'Hericium americanum': { u: ['teeth'], s: ['wood'], m: [8, 11], must: ['White, branched from a common base', 'Spines hanging in tufts, many over 1 cm long', 'On hardwood'], not: 'Hericium coralloides, with short spines in rows, and Hericium erinaceus, one unbranched clump.' },
    'Lactarius indigo': { u: ['gills'], p: ['white'], s: ['soil'], m: [7, 10], v: 'no', r: 'no', must: ['Blue all over, fading to silvery', 'Bleeds deep blue milk when a gill is cut', 'Milk turns green'], not: 'Nothing else here bleeds blue milk. Blue Cortinarius have no milk and a rusty print.' },
    'Russula emetica': { u: ['gills'], p: ['white'], s: ['moss', 'soil'], m: [7, 11], v: 'no', r: 'no', must: ['Red cap, pure white gills and stem', 'Stem snaps like chalk', 'In sphagnum moss or wet conifer woods'], not: 'Dozens of other red Russulas.', lim: 'Most red Russulas cannot be named from a photograph. Record it as Russula unless an expert says more.' },
    'Phallus ravenelii': { u: ['stink'], m: [8, 11], must: ['Head smooth or grainy under the slime, not honeycombed', 'Pinkish or purplish sac at the base', 'Bad smell'], not: 'Phallus impudicus, whose head is pitted.' },
    'Tremella mesenterica': { u: ['jelly'], s: ['wood'], must: ['Yellow to orange jelly folds', 'On a hardwood stick, often with bark still on'], not: 'Dacrymyces, a jelly that favours conifer wood.', lim: 'It and Dacrymyces can look the same without a microscope. Naming the wood helps.' },
    'Morchella americana': { u: ['morel'], s: ['soil'], m: [4, 6], must: ['Pits and ridges like a honeycomb', 'Bottom of the cap joined to the stem', 'One hollow space from tip to base when cut'], not: 'False morels, which are folded and chambered, and half-free morels, whose cap hangs loose.', lim: 'Yellow morels are separated by DNA. Yellow morel is an honest name.' },
    'Gyromitra esculenta': { u: ['morel'], s: ['soil'], m: [4, 6], must: ['Folded like a brain, with no pits', 'Reddish brown', 'Near conifers, in spring'], not: 'True morels and other Gyromitra.', lim: 'Eastern finds may be Gyromitra venenata, separated by DNA. Both are poisonous. Photograph it where it stands and leave it there.' },
    'Sarcoscypha austriaca': { u: ['cup'], s: ['wood'], m: [2, 5], must: ['Bright red lining, pale downy outside', 'Attached to a dead hardwood stick, perhaps buried'], not: 'Sarcoscypha dudleyi and smaller red cups.', lim: 'It looks identical to Sarcoscypha dudleyi without a microscope.' },
    'Xylaria polymorpha': { u: ['coral'], s: ['wood'], must: ['Black, tough, finger-shaped, 1 to 3 cm thick', 'White inside when cut', 'At the base of a hardwood stump or from buried wood'], not: 'Other Xylaria and old black earth tongues.', lim: 'The species of Xylaria are separated by their spores.' },
    'Cordyceps militaris': { u: ['coral'], m: [7, 11], must: ['Orange club, 2 to 8 cm, pimply at the top', 'Growing out of a buried pupa or caterpillar'], not: 'Orange coral clubs, which have no insect below.' }
  },
  /* the choices under "On what", grouped the way the checks above use them */
  where: { 'Soil or leaf litter': 'soil', 'Living tree': 'wood', 'Dead log, stump or stick': 'wood', 'Buried wood or roots': 'wood', 'Lawn or meadow': 'lawn', 'Moss': 'moss', 'Dung': 'dung', 'Another fungus': 'fungus', 'An insect': 'insect' },

  /* kinds that need more than gloves and soap */
  touch: [
    { re: /^Gyromitra/, sci: 'Gyromitra esculenta', n: 'False morels', do: 'Photograph outdoors and leave it there.', d: 'The poison evaporates and can be breathed in. Do not sniff it, carry it in a closed car, dry it or keep it in a room.' },
    { re: /^(Lycoperdon|Calvatia|Apioperdon|Scleroderma|Bovista)/, sci: 'Lycoperdon perlatum', n: 'Ripe puffballs and earthballs', do: 'Never puff one near a face.', d: 'In 1994 eight Wisconsin teenagers became ill after breathing in and chewing puffballs; five were hospitalised. Slice only firm, fresh ones. If it is dry and papery, photograph it and step back upwind.' },
    { re: /^Suillus/, sci: 'Suillus americanus', n: 'Slippery jacks', do: 'Gloves on.', d: 'Slimy yellow caps with pores, under white pine. They give some people an itchy, swollen rash one or two days later that lasts about a week.' },
    { re: /^(Trichoderma|Podostroma)/, sci: 'Trichoderma cornu-damae', n: 'Poison fire coral', do: 'Look, do not touch.', d: 'Red fingers or antlers, known from Asia and Australia, not a New York mushroom. It is reported to irritate skin. The habit is worth having anyway: photograph any bright red finger-shaped fungus without touching it.' }
  ]
};

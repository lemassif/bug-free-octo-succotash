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
    { id: 'flesh', n: 'Flesh (context)', x: 300, y: 128, d: 'The inside of the cap. Slice it and watch for five minutes: some boletes turn blue in seconds, milk caps bleed, others stay white. Smell it too: almond, anise, radish, flour, bleach.' },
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
    { id: 'ball', n: 'Ball, no opening', icon: '⚪', sci: 'Lycoperdon perlatum', look: 'A sphere or pear with the spores inside.', more: 'Puffballs and earthballs. Always slice one top to bottom: the egg of an Amanita looks the same from outside and shows a tiny folded mushroom within.' },
    { id: 'cup', n: 'Cup', icon: '🥣', sci: 'Sarcoscypha austriaca', look: 'A bowl or saucer with a smooth lining that makes the spores.', more: 'Mostly sac fungi. Breathe on a ripe one and it may puff out a visible cloud of spores.' },
    { id: 'morel', n: 'Honeycomb or brain', icon: '🧠', sci: 'Morchella americana', look: 'A pitted or wrinkled head on a pale stem, in spring.', more: 'Morels and false morels. Cut lengthwise: a morel is one hollow chamber.' },
    { id: 'coral', n: 'Coral or club', icon: '🪸', sci: 'Artomyces pyxidatus', look: 'Upright branches or single fingers.', more: 'Several unrelated lineages arrived at this shape. The branch tips are the clue: crowned, blunt or sharp.' },
    { id: 'jelly', n: 'Jelly', icon: '🍮', sci: 'Tremella mesenterica', look: 'Rubbery, translucent, shrinking to a crust when dry and swelling again after rain.', more: 'They can dry and revive many times, making spores each time.' },
    { id: 'stink', n: 'Stinkhorn', icon: '🪰', sci: 'Phallus ravenelii', look: 'A spongy column from an egg, tipped with foul slime.', more: 'You will usually smell it first. Insects do the work wind does for the others.' }
  ],

  /* pairs that have fooled people: the reason a picture is never enough */
  pairs: [
    { a: { sci: 'Cantharellus cinnabarinus', n: 'Cinnabar chanterelle' }, b: { sci: 'Omphalotus illudens', n: 'Jack-o’-lantern', bad: true }, t: 'Orange, with something running down the stem', d: 'The chanterelle has blunt, forking ridges, comes up singly from soil and is pale inside. The jack-o’-lantern has thin sharp gills, grows in clusters from wood or buried roots and is orange all the way through. It causes hours of violent vomiting.' },
    { a: { sci: 'Armillaria mellea', n: 'Honey mushroom' }, b: { sci: 'Galerina marginata', n: 'Funeral bell', bad: true }, t: 'Brown caps with a ring, on a log in fall', d: 'The honey mushroom’s spore print is white. The funeral bell’s is rusty brown, and it can kill. They can fruit on the same log on the same day, so every single cap has to be checked.' },
    { a: { sci: 'Lycoperdon perlatum', n: 'Common puffball' }, b: { sci: 'Amanita bisporigera', n: 'Destroying angel', bad: true }, t: 'A small white ball in the leaves', d: 'A young destroying angel is still inside its egg. Sliced top to bottom, a puffball is plain white throughout; the egg shows the outline of a cap, gills and stem.' },
    { a: { sci: 'Morchella americana', n: 'Yellow morel' }, b: { sci: 'Gyromitra esculenta', n: 'False morel', bad: true }, t: 'A wrinkled brown head in May', d: 'The morel has pits, like a honeycomb, and one hollow space inside from tip to base. The false morel has folds, like a brain, and is chambered or stuffed inside. Its poison breaks down into a rocket-fuel chemical.' },
    { a: { sci: 'Coprinus comatus', n: 'Shaggy mane' }, b: { sci: 'Chlorophyllum molybdites', n: 'Green-spored parasol', bad: true }, t: 'Tall, white and scaly, on a lawn', d: 'The shaggy mane is a cylinder that melts to black ink from the bottom up. The parasol opens flat, and its gills turn grey-green with age. Take a print: black or green. The parasol is among the most common causes of mushroom poisoning in North America.' }
  ]
};

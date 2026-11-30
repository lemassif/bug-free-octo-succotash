/* Story Time: short stories at a second-grade reading level.

   Every paragraph is four sentences or fewer, so a page is never a
   wall of words. {name} becomes the child's name, so the stories are
   about him. Each page has a little picture made of emoji. */
window.STORIES = [
  {
    id: 'big-fish', title: 'The Big Fish', em: '🎣',
    pages: [
      { art: '🧒 👴 🌅', text: '{name} and Papa went to the lake. The sun was up, and the water was still. Papa got the rods and the bait. "Let\'s catch a big one," he said.' },
      { art: '🎣 🌊 ⏳', text: '{name} cast his line far out. He sat and he waited. Then the rod gave a big tug! "I got one!" he yelled.' },
      { art: '🐟 💦 🙌', text: 'He pulled and pulled with all his might. A big fish jumped up out of the water. It was as long as his arm! Papa gave him a high five.' },
      { art: '📸 🐟 👋', text: 'They took a picture of the fish. Then {name} let it swim away. "Grow bigger," he said with a smile. "We will be back to catch you!"' }
    ]
  },
  {
    id: 'goal', title: 'Goal!', em: '⚽',
    pages: [
      { art: '🏟️ 🔴 🔵', text: 'It was the last game of the year. {name} ran out onto the green field. His team had red shirts. The other team had blue shirts.' },
      { art: '⚽ 🏃 📣', text: 'The ball went up and down the field. No one could score. Then the coach called, "Go, {name}, go!" He ran as fast as he could.' },
      { art: '🦵 ⚽ 🥅', text: '{name} kicked the ball with a big swing. It flew past the goalie and into the net. Goal! His team jumped and cheered.' },
      { art: '🍊 😊 🏆', text: 'After the game, they all had orange slices. {name} was tired but happy. "Best game ever," he said.' }
    ]
  },
  {
    id: 'snow-day', title: 'Snow Day', em: '❄️',
    pages: [
      { art: '🪟 ❄️ 🏠', text: '{name} woke up and looked out the window. The whole yard was white with snow! There was no school today. It was a snow day!' },
      { art: '🧥 🧢 🥾', text: 'He put on his coat, his hat, and his boots. He got his red sled from the shed. Then he ran to the big hill. Snow crunched under his feet.' },
      { art: '🛷 ⛰️ 💨', text: '{name} sat on the sled and held on tight. Down the hill he went, fast as a rocket! The cold wind blew on his cheeks. He went up and down ten times.' },
      { art: '☕ 🍡 😋', text: 'At last he came inside to get warm. Mom made hot cocoa with lots of marshmallows. {name} sipped it slowly. "Can it snow again tomorrow?" he asked.' }
    ]
  },
  {
    id: 'rex', title: 'Where Is Rex?', em: '🐶',
    pages: [
      { art: '🐶 🛏️ ❓', text: 'Rex is a small brown dog with big floppy ears. One day, Rex was not in his bed. He was not in the yard. "Where is Rex?" asked {name}.' },
      { art: '🔍 🪑 🏚️', text: '{name} looked under the table. He looked behind the shed. He called, "Here, Rex!" But there was no bark.' },
      { art: '🚪 📦 🐾', text: 'Then {name} heard a sound in the garage. Scratch, scratch, scratch! He opened the door. There was Rex, digging in a box of old toys.' },
      { art: '🎾 🐶 🤗', text: 'Rex had found his favorite tennis ball. He dropped it at {name}\'s feet. {name} laughed and gave Rex a big hug. Then they played catch until dinner.' }
    ]
  },
  {
    id: 'moon', title: 'Rocket to the Moon', em: '🚀',
    pages: [
      { art: '📦 🎨 🚀', text: '{name} built a rocket out of a big box. He painted it silver and red. He drew a window and some fins. Now it was ready to fly!' },
      { art: '🪖 🔟 🔥', text: 'He climbed inside and put on his helmet. "Ten, nine, eight," he counted. "Three, two, one, blast off!" The rocket shook and roared.' },
      { art: '☁️ ⭐ 🌕', text: 'In his mind, {name} flew past the clouds and the stars. He landed on the moon with a soft bump. He jumped very high, because the moon has less gravity. He found a shiny gray rock.' },
      { art: '🥪 🌍 🪨', text: 'Then Mom called, "Time for lunch!" {name} flew his rocket back home to Earth. He still had his moon rock in his hand. It looked a lot like a rock from the yard.' }
    ]
  },
  {
    id: 'match', title: 'The Wrestling Match', em: '🤼',
    pages: [
      { art: '🟦 🤝 📢', text: '{name} stood on the big blue mat. His coach gave him a nod. He shook hands with the other boy. Then the ref blew the whistle.' },
      { art: '🤼 ⬅️ ➡️', text: '{name} kept his feet wide and his back strong. He moved left, then right. Then he went in fast for a takedown. Two points!' },
      { art: '💪 😌 ✋', text: 'The other boy tried to roll away. {name} held on and kept calm, just like his coach taught him. The ref slapped the mat. It was a pin!' },
      { art: '🤝 🙌 🏅', text: '{name} helped the other boy up and shook his hand. "Good match," he said. His coach gave him a big high five. Being a good sport is part of winning.' }
    ]
  },
  {
    id: 'pancakes', title: 'Pancakes for Mom', em: '🥞',
    pages: [
      { art: '🎂 👩 💡', text: 'It was Mom\'s birthday. {name} wanted to make her something special. "I know," he said. "I will make pancakes!"' },
      { art: '🥣 🥚 🍳', text: 'Dad helped him mix the flour, milk, and eggs. {name} stirred and stirred until it was smooth. Dad poured the batter in the hot pan. Then {name} flipped the pancakes with a big spatula.' },
      { art: '🥞 😂 🍓', text: 'One pancake landed on the floor with a flop! {name} and Dad began to giggle. They made a tall stack with the rest. {name} put a strawberry on top.' },
      { art: '🎉 👩 😍', text: 'Mom came down the stairs. "Happy birthday!" they shouted. Mom smiled a big smile. "These are the best pancakes in the world," she said.' }
    ]
  },
  {
    id: 'frog', title: 'The Frog in the Pond', em: '🐸',
    pages: [
      { art: '🐸 🪷 🎵', text: 'A little green frog lived in a pond. He sat on a lily pad all day long. He liked to sing, "Ribbit, ribbit!" He liked to catch bugs with his long tongue.' },
      { art: '🐟 🪷 💦', text: 'One day, a big fish swam under the lily pad. The frog did not see it. The fish opened its mouth wide. Splash!' },
      { art: '🐸 ⬆️ 🪵', text: 'The frog jumped as high as he could. He landed on a log, safe and sound. The fish swam away with nothing for lunch. The frog let out a happy croak.' },
      { art: '👀 🐸 🧠', text: 'From then on, the frog kept one eye on the water. He still liked to sing and catch bugs. But he was a smart frog now. And smart frogs stay safe.' }
    ]
  },
  {
    id: 'ski', title: 'Down the Ski Hill', em: '⛷️',
    pages: [
      { art: '🏔️ 🌲 🎿', text: '{name} and his family went up the mountain. The trees were covered in snow. He clicked his boots into his skis. Then they rode the chairlift to the top.' },
      { art: '🔭 🐜 ⛷️', text: 'From the top, {name} could see for miles. The people below looked as small as ants. He pointed his skis down the hill. "Here I go!" he said.' },
      { art: '〰️ ❄️ 🌲', text: 'He made big S turns, left and right. The snow sprayed out behind him. He went past a tree and over a little bump. He landed and kept on going!' },
      { art: '👨 🥶 ☝️', text: 'At the bottom, his dad was waiting. "You are a real skier now," Dad said. {name} was cold, but he did not want to stop. "One more run!" he said.' }
    ]
  },
  {
    id: 'tooth', title: 'The Wiggly Tooth', em: '🦷',
    pages: [
      { art: '🦷 😬 👅', text: '{name} had a wiggly tooth. It was in the front, on the top. He wiggled it with his tongue all day. It felt funny!' },
      { art: '🍎 🍽️ 😁', text: 'At dinner, he bit into a crunchy apple. Crunch! Something fell onto his plate, and it was his tooth! Now there was a gap in his smile.' },
      { art: '🛏️ 🦷 😴', text: '{name} put the tooth under his pillow that night. He tried to stay awake to see the tooth fairy. But his eyes got heavy, and he fell asleep.' },
      { art: '🌞 🪙 📝', text: 'In the morning, he looked under his pillow. The tooth was gone! In its place was a shiny coin and a tiny note. The note said, "Keep brushing!"' }
    ]
  },
  {
    id: 'pie', title: 'The Thanksgiving Pie', em: '🥧',
    pages: [
      { art: '🦃 👵 🥧', text: 'It was Thanksgiving, and the house smelled sweet. Grandma was making a pumpkin pie. {name} got to help. He put on a big apron.' },
      { art: '🥄 🎃 ⏲️', text: '{name} poured in the sugar and the spice. Grandma let him stir the orange filling. Then they put the pie in the hot oven. They had to wait one whole hour!' },
      { art: '🍽️ 👨‍👩‍👧‍👦 🙏', text: 'At last the pie came out, brown and warm. The whole family sat down at the big table. Each person said what they were thankful for. {name} said, "I am thankful for my family and for pie!"' },
      { art: '😂 🥧 🍦', text: 'Everyone laughed. Then Grandma cut the pie into slices. {name} got the very first piece, with a big spoon of whipped cream. It was the best pie he ever ate.' }
    ]
  },
  {
    id: 'hide-seek', title: 'Hide and Seek with Tater', em: '🙈',
    pages: [
      { art: '🙈 🔢 🏠', text: 'Cousin Tater came over to play. "Let\'s play hide and seek!" said {name}. Tater covered both eyes and counted to twenty. {name} ran off to find a good spot.' },
      { art: '🛏️ 🧺 🤫', text: '{name} looked under the bed, but it was too small. Then he saw the big laundry basket. He climbed in and pulled a blanket over his head. He had to be very, very quiet.' },
      { art: '👣 🔍 😆', text: '"Ready or not, here I come!" called Tater. Tater looked behind the door and under the table. Then the blanket began to shake, because {name} was trying not to laugh. "Found you!" shouted Tater.' },
      { art: '🔁 🧦 🍪', text: 'Now it was {name}\'s turn to count. Tater hid behind the big chair in the den. {name} found Tater by spotting two socks sticking out. They played until it was time for cookies.' }
    ]
  }
];

/* What happened? Three questions after each story: one about who or
   where, one about what happened, and one about why. Every wrong
   answer carries a tag naming the thinking error behind it (see
   js/evaluate.js), the same as the course, so the owl coaches the
   right habit and the report can say which one shows up:
     not-in-story      sounds sensible, but the story never said it
     missed-detail     the story said something else; he flew past it
     story-word-match  words from the story that don't answer the question
     sequence-error    the right event in the wrong order
   {name} becomes his name. A hint is spoken on the second try. */
(function () {
  var C = Curriculum.C;
  var Q = {
    'big-fish': [
      { q: 'Where did {name} and Papa go fishing?', hint: 'Look back at the very first page.',
        choices: [C('At the lake', 1), C('At the creek', 'not-in-story'), C('In the ocean', 'not-in-story')] },
      { q: 'What happened right after the rod gave a big tug?', hint: 'The tug came first. What did {name} do next?',
        choices: [C('{name} yelled, "I got one!"', 1), C('They took a picture of the fish', 'sequence-error'), C('Papa got the rods and the bait', 'sequence-error')] },
      { q: 'Why did {name} let the fish swim away?', hint: 'Think about what he said to the fish.',
        choices: [C('So it could grow even bigger', 1), C('Because it was too small', 'missed-detail'), C('Because Papa told him to', 'not-in-story')] }
    ],
    'goal': [
      { q: 'What color shirts did {name}\'s team wear?', hint: 'One team had red shirts and the other had blue.',
        choices: [C('Red', 1), C('Blue', 'missed-detail'), C('Green, like the field', 'story-word-match')] },
      { q: 'What happened just before {name} kicked the ball?', hint: 'Who called out to him?',
        choices: [C('The coach called, "Go, {name}, go!"', 1), C('They all had orange slices', 'sequence-error'), C('His team jumped and cheered', 'sequence-error')] },
      { q: 'How did {name} feel after the game?', hint: 'Look at the last page.',
        choices: [C('Tired but happy', 1), C('Sad that the game was over', 'not-in-story'), C('Mad at the goalie', 'not-in-story')] }
    ],
    'snow-day': [
      { q: 'Where did {name} get his sled?', hint: 'He got it before he ran to the hill.',
        choices: [C('From the shed', 1), C('From the big hill', 'story-word-match'), C('From Mom', 'missed-detail')] },
      { q: 'What did {name} do after he came inside?', hint: 'Mom made something warm.',
        choices: [C('He drank hot cocoa', 1), C('He put on his boots', 'sequence-error'), C('He rode his sled down the hill', 'sequence-error')] },
      { q: 'Why did {name} ask, "Can it snow again tomorrow?"', hint: 'Think about how much fun he had.',
        choices: [C('He had fun and wanted another snow day', 1), C('He wanted to stay inside all day', 'missed-detail'), C('He did not like his red sled', 'not-in-story')] }
    ],
    'rex': [
      { q: 'Where did {name} find Rex?', hint: 'Where did he hear a sound?',
        choices: [C('In the garage', 1), C('Behind the shed', 'missed-detail'), C('Under the table', 'missed-detail')] },
      { q: 'What did {name} hear that helped him find Rex?', hint: 'The story says there was no bark.',
        choices: [C('Scratch, scratch, scratch', 1), C('A loud bark', 'missed-detail'), C('Mom calling his name', 'not-in-story')] },
      { q: 'What was Rex digging for?', hint: 'What did Rex drop at {name}\'s feet?',
        choices: [C('His favorite tennis ball', 1), C('A box of old toys', 'story-word-match'), C('His dog bed', 'not-in-story')] }
    ],
    'moon': [
      { q: 'What did {name} build his rocket out of?', hint: 'Look at the very first sentence.',
        choices: [C('A big box', 1), C('Silver and red paint', 'part-whole-mixup'), C('A shiny gray rock', 'story-word-match')] },
      { q: 'Why could {name} jump very high on the moon?', hint: 'The story tells you why, with the word "because".',
        choices: [C('The moon has less gravity', 1), C('He had his helmet on', 'not-in-story'), C('The rocket shook and roared', 'story-word-match')] },
      { q: 'Did {name} really fly to the moon?', hint: 'Look for the words "In his mind."',
        choices: [C('No, he flew there in his mind', 1), C('Yes, because he found a moon rock', 'literal-appearance'), C('Yes, he flew past the clouds', 'missed-detail')] }
    ],
    'match': [
      { q: 'How many points did {name} get for his takedown?', hint: 'Look at the second page.',
        choices: [C('Two', 1), C('One', 'off-by-one'), C('Ten', 'not-in-story')] },
      { q: 'What did {name} do after the pin?', hint: 'Look at the last page.',
        choices: [C('He helped the other boy up and shook his hand', 1), C('He went in fast for a takedown', 'sequence-error'), C('He tried to roll away', 'missed-detail')] },
      { q: 'What does the story say is part of winning?', hint: 'Read the very last sentence again.',
        choices: [C('Being a good sport', 1), C('Getting a high five', 'story-word-match'), C('Being the biggest boy', 'not-in-story')] }
    ],
    'pancakes': [
      { q: 'Why did {name} make pancakes?', hint: 'Look at the very first sentence.',
        choices: [C('It was Mom\'s birthday', 1), C('He was very hungry', 'not-in-story'), C('Dad asked him to', 'missed-detail')] },
      { q: 'What happened to one of the pancakes?', hint: 'Something went flop!',
        choices: [C('It landed on the floor', 1), C('It got a strawberry on top', 'missed-detail'), C('Mom ate it first', 'not-in-story')] },
      { q: 'How did Mom feel about the pancakes?', hint: 'What did Mom say?',
        choices: [C('She loved them', 1), C('She was upset about the mess', 'not-in-story'), C('She did not get to see them', 'not-in-story')] }
    ],
    'frog': [
      { q: 'Where did the frog sit all day?', hint: 'Look at the first page.',
        choices: [C('On a lily pad', 1), C('On a log', 'missed-detail'), C('Under the water', 'not-in-story')] },
      { q: 'How did the frog get away from the big fish?', hint: 'What did the frog do when he heard the splash?',
        choices: [C('He jumped as high as he could', 1), C('He sang, "Ribbit, ribbit!"', 'story-word-match'), C('He swam under the lily pad', 'missed-detail')] },
      { q: 'What did the frog learn?', hint: 'Look at the last page. What does he keep an eye on now?',
        choices: [C('To watch the water for danger', 1), C('To stop singing', 'missed-detail'), C('To eat fish for lunch', 'not-in-story')] }
    ],
    'ski': [
      { q: 'How did they get to the top of the mountain?', hint: 'Look at the end of the first page.',
        choices: [C('They rode the chairlift', 1), C('They walked up the hill', 'not-in-story'), C('They skied up the hill', 'not-in-story')] },
      { q: 'Why did the people below look as small as ants?', hint: 'Where was {name} standing?',
        choices: [C('He was way up high at the top', 1), C('They really were ants', 'literal-appearance'), C('They were all little kids', 'not-in-story')] },
      { q: 'What does "One more run!" tell you about {name}?', hint: 'He was cold, but did he want to stop?',
        choices: [C('He loved skiing and did not want to stop', 1), C('He was too cold to ski', 'missed-detail'), C('He wanted to go home', 'missed-detail')] }
    ],
    'tooth': [
      { q: 'What made {name}\'s tooth come out?', hint: 'What happened at dinner?',
        choices: [C('He bit into a crunchy apple', 1), C('He wiggled it with his tongue', 'missed-detail'), C('He brushed it too hard', 'not-in-story')] },
      { q: 'What did {name} do with his tooth that night?', hint: 'Look at the third page.',
        choices: [C('He put it under his pillow', 1), C('He left it on his plate', 'sequence-error'), C('He gave it to Mom', 'not-in-story')] },
      { q: 'What did the tiny note say?', hint: 'Look at the very last sentence.',
        choices: [C('"Keep brushing!"', 1), C('"Happy birthday!"', 'not-in-story'), C('"Go to sleep!"', 'not-in-story')] }
    ],
    'pie': [
      { q: 'What kind of pie did {name} and Grandma make?', hint: 'Look at the first page.',
        choices: [C('Pumpkin', 1), C('Orange, like the filling', 'story-word-match'), C('Apple', 'not-in-story')] },
      { q: 'How long did the pie bake in the oven?', hint: 'Check the word after the number: minutes or hours?',
        choices: [C('One whole hour', 1), C('One minute', 'unit-mixup'), C('All day long', 'not-in-story')] },
      { q: 'Why did everyone laugh?', hint: 'What did {name} say he was thankful for?',
        choices: [C('{name} said he was thankful for pie', 1), C('The pie fell on the floor', 'not-in-story'), C('Grandma cut the pie into slices', 'sequence-error')] }
    ],
    'hide-seek': [
      { q: 'How high did Tater count?', hint: 'Look at the first page.',
        choices: [C('To twenty', 1), C('To ten', 'missed-detail'), C('To three', 'not-in-story')] },
      { q: 'Where did {name} hide?', hint: 'The bed was too small. Where did he climb in?',
        choices: [C('In the laundry basket', 1), C('Under the bed', 'missed-detail'), C('Behind the big chair', 'missed-detail')] },
      { q: 'How did Tater find {name}?', hint: 'What did the blanket do?',
        choices: [C('The blanket shook because {name} was trying not to laugh', 1), C('Tater saw two socks sticking out', 'missed-detail'), C('{name} called out, "Here I am!"', 'not-in-story')] }
    ]
  };
  window.STORIES.forEach(function (s) { s.quiz = Q[s.id] || []; });
})();

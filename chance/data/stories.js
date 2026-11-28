/* Story Time: short stories at a second-grade reading level.

   Every paragraph is four sentences or fewer, so a page is never a
   wall of words. {name} becomes the child's name, so the stories are
   about him. Each page has a little picture made of emoji. */
window.STORIES = [
  {
    id: 'big-fish', title: 'The Big Fish', em: '🎣',
    pages: [
      { art: '🧒 👴 🌅', text: '{name} and Grandpa went to the lake. The sun was up, and the water was still. Grandpa got the rods and the bait. "Let\'s catch a big one," he said.' },
      { art: '🎣 🌊 ⏳', text: '{name} cast his line far out. He sat and he waited. Then the rod gave a big tug! "I got one!" he yelled.' },
      { art: '🐟 💦 🙌', text: 'He pulled and pulled with all his might. A big fish jumped up out of the water. It was as long as his arm! Grandpa gave him a high five.' },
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
    id: 'tennis', title: 'Tennis with Dad', em: '🎾',
    pages: [
      { art: '🎾 🏞️ 👨', text: '{name} got a new tennis racket. It was blue and white, with tight strings. He went to the park with Dad to try it out. The court had a big net in the middle.' },
      { art: '🎾 💨 😮', text: 'Dad hit the ball over the net. {name} swung hard, but he missed! "Watch the ball," Dad said. "Keep your eyes on it."' },
      { art: '👀 🎾 🔁', text: 'The next ball came, and {name} watched it closely. He swung, and the ball went back over the net. Dad hit it back again. Back and forth went the ball, five times in a row!' },
      { art: '🏠 😄 ⭐', text: 'On the way home, {name} could not stop smiling. "Can we play again tomorrow?" he asked. "You bet," said Dad. "You are a natural!"' }
    ]
  }
];

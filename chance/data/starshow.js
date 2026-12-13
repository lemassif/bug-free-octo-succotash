/* ============================================================
   data/starshow.js: everything in the Star Show that can change

   The Star Show (🌌 tile) is a 60-second 3D show: a giant red star
   collapses, explodes as a supernova and becomes a black hole. Then
   Chance drags around the universe and taps real stars to hear their
   names, how far away they are, and a fun fact.

   This file is the part to edit when Chance asks for a change ("make
   the black hole purple", "add Saturn", "say my cousin's name"). The
   engine in js/starshow.js reads it and needs no change for:
     - the words the narrator says, and when
     - every color in the show
     - the stars he can tap: add, remove or rename any of them
   See CLAUDE.md, "Chance's commands", for the rules.

   Colors are CSS hex. Times are seconds into the show. {name} in a
   line becomes the child's name from the app (Chance).

   Facts must be true. Distances are from Earth in light-years,
   rounded the way a science museum would; "about" means scientists
   still disagree on the exact number.
   ============================================================ */

window.STARSHOW = {
  title: 'Star Show',
  sub: 'Watch a giant star explode and turn into a black hole. Then tap the stars to meet them.',

  /* The show's clock is fixed: the star shrinks at 19 s, explodes at
     27 s, the black hole appears from 31 s, the camera pulls back at
     54 s, and he takes over at 60 s. A line waits for the line before
     it to finish, so a slow voice never talks over itself. */
  lines: [
    { at: 0,  text: 'Hi, {name}! Let’s fly out into the universe. Every tiny light out here is a star.' },
    { at: 8,  text: 'Look at this giant red star. It is so big, more than a billion Earths could fit inside it!' },
    { at: 17, text: 'This star has been shining for millions of years. Now its fuel is running out, and it starts to squeeze in on itself.' },
    { at: 27, text: 'Then... BOOM! A supernova! One exploding star can shine brighter than a whole galaxy.' },
    { at: 34, text: 'The middle of the star gets crushed into a black hole. Its gravity is so strong that not even light can get out.' },
    { at: 44, text: 'That glowing ring is hot gas, spinning around the black hole super fast. Dust from the explosion will one day make new stars and planets.' },
    { at: 54, text: 'Now it’s your turn. Tap any star to learn its name and how far away it is!' }
  ],

  explore: {
    hint: 'Tap a star to meet it',
    help: 'Drag to look around. Pinch to zoom. Stars are not drawn to real size or distance.'
  },

  colors: {
    sky: '#02030a',
    giant: '#d8431c',          // the red supergiant's surface
    giantGlow: '#ff7a30',      // its glow
    collapseGlow: '#aad8ff',   // the glow as it squeezes in
    blast: ['#ffd98c', '#ff8033', '#8cbfff', '#ffffff', '#ff66a6'],
    shockwave: '#9fd4ff',
    diskInner: '#fff2d9',      // hottest gas, next to the black hole
    diskOuter: '#cc3314',      // coolest gas, at the edge of the ring
    photonRing: '#ffd9a0',
    halo: '#ff8a3a',
    galaxyCore: '#ffd18c',
    galaxyArms: '#9ebdff',
    galaxySpots: '#ff73b3',
    nebulas: ['#5b35ff', '#14a0b8', '#c2358a', '#3456ff', '#ff7a3c', '#7a3cff']
  },

  /* The middle of the show, also tappable */
  blackHole: {
    name: 'The black hole from our show',
    kind: 'Black hole',
    where: 'Right here in the middle',
    light: 'This one is made up for our show.',
    fact: 'The closest real black hole we know of is called Gaia BH1. It is about 1,560 light-years from Earth.'
  },

  /* The stars to tap. size: how big it looks (8 small, 16 huge).
     about: true adds "about" to the distance. galaxy: true draws a
     fuzzy oval instead of a star. */
  stars: [
    { name: 'Sirius', ly: '8.6', kind: 'The brightest star in our night sky', color: '#d6e4ff', size: 12, fact: 'People call it the Dog Star. It shines twice as bright as any other star we can see at night.' },
    { name: 'Betelgeuse', ly: '550', about: true, kind: 'Red supergiant', color: '#ff6a3a', size: 16, fact: 'A giant red star in Orion, just like the star in our show. One day it will explode as a supernova!' },
    { name: 'Proxima Centauri', ly: '4.2', kind: 'The closest star to our Sun', color: '#ff5a40', size: 8, fact: 'It is a small red star. It is so dim that you need a telescope to see it.' },
    { name: 'Polaris', ly: '430', about: true, kind: 'The North Star', color: '#fff1c8', size: 12, fact: 'It stays almost still in the sky, so sailors used it to find their way north.' },
    { name: 'Vega', ly: '25', kind: 'Blue-white star', color: '#cfe0ff', size: 12, fact: 'In about 12,000 years, Vega will become our North Star.' },
    { name: 'Cygnus X-1', ly: '7,200', about: true, kind: 'A real black hole', color: '#9fc8ff', size: 11, fact: 'This black hole pulls gas off a giant blue star right next to it.' },
    { name: 'Rigel', ly: '860', about: true, kind: 'Blue supergiant', color: '#a9c8ff', size: 15, fact: 'The brightest star in Orion. It glows more than 100,000 times brighter than our Sun.' },
    { name: 'Alpha Centauri A', ly: '4.4', kind: 'A star a lot like our Sun', color: '#fff0b0', size: 11, fact: 'It has a star buddy, Alpha Centauri B, and the two circle around each other.' },
    { name: 'Arcturus', ly: '37', kind: 'Orange giant', color: '#ffb46a', size: 13, fact: 'It is the brightest star in the northern half of the sky.' },
    { name: 'Antares', ly: '550', about: true, kind: 'Red supergiant', color: '#ff5530', size: 15, fact: 'Its name means rival of Mars, because it glows red just like Mars.' },
    { name: 'Andromeda Galaxy', ly: '2.5 million', kind: 'A whole galaxy, our neighbor', color: '#c8d4ff', size: 12, galaxy: true, fact: 'It has about a trillion stars. It is one of the farthest things you can see with just your eyes.' },
    { name: 'Altair', ly: '17', kind: 'Fast spinning star', color: '#f2f4ff', size: 11, fact: 'It spins so fast that it is squished into an egg shape!' },
    { name: 'Aldebaran', ly: '65', kind: 'Orange giant', color: '#ffa050', size: 13, fact: 'It is the glowing orange eye of Taurus the Bull.' },
    { name: 'Canopus', ly: '310', about: true, kind: 'Second brightest star in our night sky', color: '#fff8e8', size: 13, fact: 'Spacecraft use Canopus like a road sign to find their way.' },
    { name: 'Capella', ly: '43', kind: 'Four stars in one', color: '#ffe9a0', size: 12, fact: 'It looks like one star, but it is really two pairs of stars. That makes four!' },
    { name: 'Spica', ly: '250', about: true, kind: 'Two hot blue stars', color: '#b0caff', size: 12, fact: 'Its two stars spin so close together that they pull each other into egg shapes.' },
    { name: 'Barnard’s Star', ly: '6', kind: 'Speedy little red star', color: '#ff6650', size: 8, fact: 'It moves across our sky faster than any other star.' },
    { name: 'Pollux', ly: '34', kind: 'Orange giant', color: '#ffbe78', size: 12, fact: 'It is one of the Gemini twins, and a planet circles around it!' },
    { name: 'Procyon', ly: '11.5', kind: 'Yellow-white star', color: '#fff5d6', size: 11, fact: 'Its name means before the dog, because it rises just before Sirius, the Dog Star.' },
    { name: 'Regulus', ly: '79', kind: 'The heart of Leo the Lion', color: '#d0ddff', size: 12, fact: 'It spins very fast, once every 16 hours.' }
  ]
};

// Everything in the shop. Prices are in play coins earned in the games.

const A = (id, e, name, price, level = 1) => ({ id: 'av_' + id, cat: 'avatar', e, name, price, level });
const F = (id, name, price, level, css) => ({ id: 'fr_' + id, cat: 'frame', name, price, level, css });
const CB = (id, name, price, level, css) => ({ id: 'cb_' + id, cat: 'cardback', name, price, level, css });
const FE = (id, name, price, level, css) => ({ id: 'felt_' + id, cat: 'felt', name, price, level, css });
const H = (slot, id, e, name, price, level = 1, extra = {}) => ({ id: `${slot}_${id}`, cat: 'home', slot, e, name, price, level, ...extra });

export const CATALOG = [
  // Profile pictures
  A('rose', '🌹', 'Rose', 0),
  { ...A('baci', '🐶', 'Baci', 0), img: 'img/baci-face.jpg' },
  { ...A('kiba', '🐕', 'Kiba', 0), img: 'img/kiba-face.jpg' },
  { ...A('max', '🐕', 'Max', 0), img: 'img/max-face.jpg' },
  { ...A('puck', '🐕', 'Puck', 0), img: 'img/puck-face.jpg' },
  A('kitty', '🐱', 'Kitty', 250_000),
  A('puppy', '🐶', 'Puppy', 250_000),
  A('sunflower', '🌻', 'Sunflower', 400_000),
  A('butterfly', '🦋', 'Butterfly', 500_000),
  A('bird', '🐦', 'Songbird', 600_000, 2),
  A('clover', '🍀', 'Lucky Clover', 750_000, 2),
  A('cupcake', '🧁', 'Cupcake', 900_000, 3),
  A('parrot', '🦜', 'Parrot', 1_200_000, 4),
  A('owl', '🦉', 'Wise Owl', 1_500_000, 5),
  A('cherry', '🍒', 'Cherries', 2_000_000, 6),
  A('peacock', '🦚', 'Peacock', 3_000_000, 8),
  A('unicorn', '🦄', 'Unicorn', 4_000_000, 10),
  A('diamond', '💎', 'Diamond', 6_000_000, 12),
  A('queen', '👑', 'Queen', 10_000_000, 15),
  A('star', '🌟', 'Superstar', 20_000_000, 20),

  // Frames around the profile picture
  F('none', 'Plain', 0, 1, 'background:#fff3'),
  F('silver', 'Silver', 500_000, 2, 'background:conic-gradient(#eee,#999,#fff,#888,#eee)'),
  F('gold', 'Gold', 1_500_000, 4, 'background:conic-gradient(#fff3a0,#c98a00,#ffe066,#a86b00,#fff3a0)'),
  F('ruby', 'Ruby', 3_000_000, 6, 'background:conic-gradient(#ff8fa3,#a3001b,#ff4d6d,#6a0010,#ff8fa3)'),
  F('emerald', 'Emerald', 5_000_000, 9, 'background:conic-gradient(#a8ffcf,#007a3d,#2ee88a,#004d26,#a8ffcf)'),
  F('rainbow', 'Rainbow', 9_000_000, 12, 'background:conic-gradient(red,orange,yellow,lime,cyan,blue,violet,red)'),
  F('diamond', 'Diamond Sparkle', 18_000_000, 16, 'background:conic-gradient(#fff,#bfefff,#fff,#d6c2ff,#fff,#bfefff,#fff)'),

  // Solitaire card backs
  CB('red', 'Classic Red', 0, 1, 'background:repeating-linear-gradient(45deg,#c1121f 0 6px,#a00d18 6px 12px)'),
  CB('blue', 'Royal Blue', 300_000, 1, 'background:repeating-linear-gradient(45deg,#1d4ed8 0 6px,#1e3a8a 6px 12px)'),
  CB('green', 'Garden Green', 500_000, 2, 'background:radial-gradient(circle at 50% 50%,#34d399 0 3px,transparent 4px) 0 0/12px 12px,#065f46'),
  CB('gold', 'Gold Filigree', 1_500_000, 4, 'background:repeating-radial-gradient(circle at 50% 50%,#ffe28a 0 3px,#b8860b 3px 6px)'),
  CB('rose', 'Pink Roses', 2_000_000, 5, 'background:radial-gradient(circle,#ff8fab 0 4px,transparent 5px) 0 0/14px 14px,radial-gradient(circle,#ffc2d1 0 2px,transparent 3px) 7px 7px/14px 14px,#c9184a'),
  CB('stars', 'Starry Night', 3_000_000, 7, 'background:radial-gradient(circle,#fff 0 1.5px,transparent 2px) 0 0/10px 10px,radial-gradient(circle,#ffe066 0 1.5px,transparent 2px) 5px 5px/10px 10px,#1b1464'),
  CB('purple', 'Purple Velvet', 5_000_000, 10, 'background:repeating-conic-gradient(#7b2cbf 0 25%,#5a189a 0 50%) 0 0/12px 12px'),

  // Solitaire table felt
  FE('green', 'Casino Green', 0, 1, 'radial-gradient(ellipse at 50% 30%,#1f8a4c,#0b4a26)'),
  FE('blue', 'Royal Blue', 400_000, 2, 'radial-gradient(ellipse at 50% 30%,#2563eb,#0c2461)'),
  FE('red', 'Burgundy', 800_000, 3, 'radial-gradient(ellipse at 50% 30%,#a4133c,#4a0418)'),
  FE('purple', 'Plum', 1_500_000, 5, 'radial-gradient(ellipse at 50% 30%,#7b2cbf,#2d0a4e)'),
  FE('teal', 'Ocean Teal', 2_500_000, 7, 'radial-gradient(ellipse at 50% 30%,#0f9b9b,#053b3b)'),
  FE('black', 'High Roller Black', 5_000_000, 10, 'radial-gradient(ellipse at 50% 30%,#3a3a3a,#0a0a0a)'),

  // Home: the room itself
  H('room', 'cottage', '🏡', 'Cozy Cottage', 0, 1, { wall: 'linear-gradient(#f6e7c8,#e9d3a7)', floor: 'repeating-linear-gradient(90deg,#9c6b3c 0 40px,#8a5c31 40px 80px)', title: 'Cozy Cottage' }),
  H('room', 'beach', '🏖️', 'Beach House', 8_000_000, 4, { wall: 'linear-gradient(#cdeffd,#9fdcf5)', floor: 'repeating-linear-gradient(90deg,#f0d9a8 0 40px,#e6cc94 40px 80px)', title: 'Beach House' }),
  H('room', 'manor', '🏰', 'Country Manor', 25_000_000, 8, { wall: 'repeating-linear-gradient(90deg,#d9c3e6 0 30px,#cdb3dd 30px 60px)', floor: 'repeating-linear-gradient(45deg,#6b3e26 0 30px,#5a321e 30px 60px)', title: 'Country Manor' }),
  H('room', 'penthouse', '🌆', 'Vegas Penthouse', 60_000_000, 12, { wall: 'linear-gradient(#2b2d42,#1a1b2e)', floor: 'repeating-conic-gradient(#e8e8e8 0 25%,#bdbdbd 0 50%) 0 0/60px 60px', title: 'Vegas Penthouse', dark: true }),
  H('room', 'palace', '👑', 'Royal Palace', 150_000_000, 18, { wall: 'linear-gradient(#7a0b14,#4a050c)', floor: 'repeating-conic-gradient(#f3e5ab 0 25%,#c9a24a 0 50%) 0 0/60px 60px', title: 'Royal Palace', dark: true }),

  // Window view
  H('window', 'garden', '🌷', 'Flower Garden', 300_000),
  H('window', 'sunset', '🌅', 'Sunset', 800_000, 2),
  H('window', 'mountain', '🏔️', 'Mountains', 1_500_000, 3),
  H('window', 'ocean', '🏝️', 'Tropical Island', 3_000_000, 5),
  H('window', 'paris', '🗼', 'Paris', 6_000_000, 8),
  H('window', 'city', '🌃', 'Vegas Lights', 12_000_000, 11),

  // Wall
  H('wall', 'painting', '🖼️', 'Painting', 400_000),
  H('wall', 'clock', '🕰️', 'Mantel Clock', 900_000, 2),
  H('wall', 'mirror', '🪞', 'Gold Mirror', 2_000_000, 4),
  H('wall', 'trophy', '🏆', 'Trophy', 5_000_000, 7),
  H('wall', 'crown', '👑', 'Crown Display', 15_000_000, 13),

  // Seating
  H('sofa', 'chair', '🪑', 'Rocking Chair', 500_000),
  H('sofa', 'couch', '🛋️', 'Comfy Sofa', 1_500_000, 2),
  H('sofa', 'bed', '🛏️', 'Canopy Bed', 7_000_000, 9),

  // Plant
  H('plant', 'sprout', '🌱', 'Little Sprout', 150_000),
  H('plant', 'potted', '🪴', 'Potted Plant', 450_000),
  H('plant', 'tulip', '🌷', 'Tulips', 900_000, 2),
  H('plant', 'sunflower', '🌻', 'Sunflowers', 1_800_000, 3),
  H('plant', 'blossom', '🌸', 'Cherry Blossom', 4_000_000, 6),
  H('plant', 'palm', '🌴', 'Palm Tree', 9_000_000, 10),

  // Pet
  H('pet', 'cat', '🐈', 'Cat', 600_000, 1, { sound: 'Meow!' }),
  H('pet', 'dog', '🐕', 'Dog', 600_000, 1, { sound: 'Woof!' }),
  H('pet', 'canary', '🐤', 'Canary', 1_000_000, 2, { sound: 'Tweet!' }),
  H('pet', 'fish', '🐠', 'Goldfish', 1_200_000, 3, { sound: 'Blub!' }),
  H('pet', 'poodle', '🐩', 'Poodle', 3_500_000, 5, { sound: 'Yip!' }),
  H('pet', 'parrot', '🦜', 'Parrot', 6_000_000, 8, { sound: 'Hello, gorgeous!' }),
  H('pet', 'peacock', '🦚', 'Peacock', 14_000_000, 12, { sound: 'Squawk!' }),

  // Table
  H('table', 'tea', '🫖', 'Tea Set', 300_000),
  H('table', 'cake', '🍰', 'Cake', 600_000),
  H('table', 'flowers', '💐', 'Bouquet', 1_000_000, 2),
  H('table', 'yarn', '🧶', 'Knitting', 1_200_000, 3),
  H('table', 'puzzle', '🧩', 'Jigsaw Puzzle', 2_000_000, 4),
  H('table', 'champagne', '🍾', 'Champagne', 8_000_000, 10),

  // Music corner
  H('music', 'radio', '📻', 'Radio', 500_000, 1, { sound: '🎵 La la la!' }),
  H('music', 'tv', '📺', 'Television', 1_500_000, 2, { sound: 'It\'s Wheel time!' }),
  H('music', 'phono', '🎶', 'Record Player', 3_000_000, 4, { sound: '🎵 Moon River...' }),
  H('music', 'piano', '🎹', 'Grand Piano', 10_000_000, 9, { sound: '🎹 Plink plonk!' }),

  // Lighting
  H('light', 'candle', '🕯️', 'Candles', 250_000),
  H('light', 'lamp', '💡', 'Lamp', 700_000, 2),
  H('light', 'lantern', '🏮', 'Lantern', 2_500_000, 5),
  H('light', 'disco', '🪩', 'Disco Ball', 12_000_000, 11),

  // Driveway
  H('ride', 'bike', '🚲', 'Bicycle', 1_000_000, 2),
  H('ride', 'scooter', '🛵', 'Scooter', 3_000_000, 4),
  H('ride', 'car', '🚗', 'Red Car', 8_000_000, 6),
  H('ride', 'sports', '🏎️', 'Sports Car', 20_000_000, 10),
  H('ride', 'limo', '🚘', 'Limousine', 40_000_000, 13),
  H('ride', 'yacht', '🛥️', 'Yacht', 75_000_000, 16),
  H('ride', 'heli', '🚁', 'Helicopter', 120_000_000, 20),
];

export const item = (id) => CATALOG.find((i) => i.id === id);

export const HOME_SLOTS = [
  { slot: 'room', name: 'House', e: '🏡' },
  { slot: 'window', name: 'Window', e: '🪟' },
  { slot: 'wall', name: 'Wall', e: '🖼️' },
  { slot: 'sofa', name: 'Seating', e: '🛋️' },
  { slot: 'plant', name: 'Plant', e: '🪴' },
  { slot: 'pet', name: 'Pet', e: '🐾' },
  { slot: 'table', name: 'Table', e: '☕' },
  { slot: 'music', name: 'Music', e: '🎵' },
  { slot: 'light', name: 'Light', e: '💡' },
  { slot: 'ride', name: 'Driveway', e: '🚗' },
];

export const SHOP_TABS = [
  { key: 'home', name: 'My Home', e: '🏡' },
  { key: 'avatar', name: 'Pictures', e: '🙂' },
  { key: 'frame', name: 'Frames', e: '🖼️' },
  { key: 'cardback', name: 'Cards', e: '🂠' },
  { key: 'felt', name: 'Tables', e: '🟩' },
];

// Names of the pictures the illustrated styles can draw (see render/art/icons.tsx).
export const ICON_NAMES = [
  'sun', 'moon', 'star', 'cloud', 'rain', 'drop', 'leaf', 'tree', 'flower', 'sprout', 'fire', 'bolt',
  'earth', 'mountain', 'wave', 'rocket', 'planet', 'atom', 'flask', 'magnet', 'microscope', 'heart', 'brain', 'eye',
  'hand', 'person', 'people', 'house', 'factory', 'shop', 'city', 'car', 'train', 'plane', 'ship', 'bicycle',
  'phone', 'laptop', 'server', 'database', 'chip', 'network', 'robot', 'lock', 'key', 'shield', 'mail', 'chat',
  'search', 'gear', 'wrench', 'book', 'pencil', 'paper', 'bulb', 'clock', 'hourglass', 'calendar', 'coin', 'money',
  'cart', 'box', 'chart', 'growth', 'target', 'flag', 'trophy', 'apple', 'cup', 'bread', 'fish', 'cat',
  'bird', 'bacteria', 'dna', 'pill', 'thermometer', 'battery', 'plug', 'camera', 'play', 'music', 'megaphone', 'handshake',
  'scales', 'door', 'map', 'recycle', 'question', 'check', 'cross',
] as const;
export type IconName = (typeof ICON_NAMES)[number];

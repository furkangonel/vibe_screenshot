export type FontChoice = {
  name: string;
  family: string;
  category: 'Sans serif' | 'Serif' | 'Display' | 'Monospace';
};
const groups = {
  'Sans serif': [
    'Avenir Next',
    'Avenir',
    'Helvetica Neue',
    'Arial',
    'Verdana',
    'Trebuchet MS',
    'Gill Sans',
    'Optima',
    'Futura',
    'Century Gothic',
    'Calibri',
    'Segoe UI',
    'Tahoma',
    'Geneva',
    'Lucida Grande',
    'Inter',
    'SF Pro Display',
  ],
  Serif: [
    'Georgia',
    'Times New Roman',
    'Baskerville',
    'Palatino',
    'Cochin',
    'Didot',
    'Bodoni 72',
    'Iowan Old Style',
    'Charter',
    'Cambria',
    'Constantia',
    'Book Antiqua',
    'Hoefler Text',
  ],
  Display: [
    'Avenir Next Condensed',
    'Arial Narrow',
    'Impact',
    'Copperplate',
    'American Typewriter',
    'Rockwell',
    'Marker Felt',
    'Noteworthy',
    'Chalkboard SE',
    'Snell Roundhand',
    'Brush Script MT',
    'Papyrus',
  ],
  Monospace: ['SF Mono', 'Menlo', 'Monaco', 'Consolas', 'Courier New', 'Andale Mono', 'Roboto Mono'],
} as const;
export const FONT_CHOICES: FontChoice[] = [
  {
    name: 'System Sans',
    family: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    category: 'Sans serif',
  },
  ...Object.entries(groups).flatMap(([category, names]) =>
    names.map((name) => ({
      name,
      family: `"${name}", ${category === 'Serif' ? 'serif' : category === 'Monospace' ? 'monospace' : 'sans-serif'}`,
      category: category as FontChoice['category'],
    })),
  ),
];

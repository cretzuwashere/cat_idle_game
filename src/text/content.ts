// Names and lines of all content, keyed by content id. Owner: content package. Tone rules: GDD 26.
//   name   what it is called
//   rule   what it does, one sentence. {mods.add.shoveShelf}, {rules.music.every}... are filled in from the content row,
//          so a changed number can never leave a wrong sentence behind.
//   text   the dry line underneath
export interface Entry {
  name: string;
  rule?: string;
  hint?: string;
  text?: string;
}

export const CONTENT_TEXT: Record<string, Entry> = {
  sh_1: { name: 'Coffee Table', text: 'Saucers. They were too close to the edge. Now they are not.' },
  sh_2: { name: 'Side Table', text: 'Mugs, mostly full.' },
  sh_3: { name: 'Bookcase', text: 'Alphabetical, briefly.' },
  sh_4: { name: 'Kitchen Counter', text: 'You are not allowed up here. Noted.' },
  sh_5: { name: 'Mantelpiece', text: 'Framed photographs of people who trusted you.' },
  sh_6: { name: 'Wardrobe Top', text: 'Suitcases. Going somewhere after all.' },
  sh_7: { name: 'Attic Beam', text: 'Boxes marked FRAGILE, which is a suggestion.' },
  sh_8: { name: 'Chimney Ledge', text: 'One stork nest, unoccupied. Checked.' },
  sh_9: { name: 'Low Cloud', text: 'Softer than it looks. Falls the same.' },
  sh_10: { name: 'Weather Balloon', text: 'Forecast: down.' },
  sh_11: { name: 'Old Satellite', text: 'It was still sending. Now it is descending.' },
  sh_12: { name: "The Moon's Shelf", text: 'Dusty. Nobody has been up here to clean since 1972.' },

  cat_pudding: { name: 'Pudding', rule: 'Shove bonus x{temper.mul.shove}', text: 'Started this.' },
  cat_professor: { name: 'Professor', rule: 'Stare exponent x{temper.mul.stare}', text: 'Peer-reviewed glare.' },
  cat_dumpling: { name: 'Dumpling', rule: 'Nap rate x{temper.mul.nap}', text: 'Asleep before the end of this sen' },
  cat_biscuit: { name: 'Biscuit', rule: 'Knead step time x{temper.mul.kneadEvery}', text: 'Bakes under pressure.' },

  hb_sh3: { name: 'High Paws', rule: 'Shove counts {mods.add.shoveShelf} shelves higher', text: 'Reach is a mindset.' },
  hb_sh5: {
    name: 'Follow-Through',
    rule: 'Shove effects x{rules.afterSweepShove.mul} for {rules.afterSweepShove.sec} s after a Sweep',
    text: 'Commit to the bit.',
  },
  hb_sw3: { name: 'Fine Rubble', rule: 'rubble exponent +{mods.add.sAdd} on every shelf', text: 'Smaller pieces, more places.' },

  tr_restless: {
    name: 'Musical Shelves',
    rule: 'every {rules.music.every} s all cats move up one shelf; Knead restarts',
    hint: 'plans that work anywhere; no Knead',
    text: 'The music stopped. Nobody sat.',
  },
  tr_topheavy: {
    name: 'Wobbly Tower',
    rule: 'Sweeps go in order: the highest shelf below the top first, then downwards, then again from the top',
    hint: 'let the low shelves grow while the high ones go first',
    text: 'Someone stacked this like a dare.',
  },
};

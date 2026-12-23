// Names and lines of all content, keyed by content id. Owner: content package. Tone rules: GDD 26.
//   name   what it is called
//   rule   what it does, one sentence. {mods.add.shoveShelf} is filled in from the content row, so a changed number can
//          never leave a wrong sentence behind. No digits outside braces (tested); counts fixed by the engine are words.
//   hint   counter hint of a trait        star   its third star
//   text   the dry line underneath
//
// Paths: a field of the row; `BALANCE.x`, `RUNS.x`, `JOBS.x` for global numbers; an array counts as its length.
// Formats: |pct 0.004 -> 0.4%   |more 1.15 -> 15%   |less 0.7 -> 30%   |abs -1 -> 1
//          |s house seconds, times Pace if known   |sec real seconds   |lean when the Lean starts, and when it does without this
// Powers are shown as a before and after, with nothing else in play (GDD 3 writes them as exponents, players do not think in them):
//          |first |fifth  what ×10 rubble on that shelf becomes when this is added to its exponent
//          |stare  the same for a cat next to one Stare   |pow ×10 to this power   |leaves ×10 of a shelf as rubble   |share a part of a Sweep
//          |plus ×10 when this is added to the power   |box what a box keeps of ×100 rubble, |share0 only the number
import * as CONTENT from '../content/index.ts';

export interface Entry {
  name: string;
  rule?: string;
  hint?: string;
  star?: string;
  text?: string;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ORDER = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
/** Counts of the content as words: a sentence changes when its table does. */
export const inWords = (n: number): string => NUMBERS[n] ?? String(n);
export const upper = (s: string): string => s.slice(0, 1).toUpperCase() + s.slice(1);
/** What StarDef.needs asks for: Eclipses that have ended, or Moonlight earned in all */
const sold = (id: 'ml_fickle' | 'ml_sill' | 'ml_party' | 'ml_ladder'): string => {
  const [counter, n] = CONTENT.STARS[id]!.needs!.split(':');
  return counter === 'M' ? 'after {needs} Moonlight in all' : `after the ${ORDER[Number(n)]} Eclipse`;
};

const RAW: Record<string, Entry> = {
  // ---------------------------------------------------------------- shelves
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
  // before the Eclipse rows 9 to 12 are drawn as these (GDD 7.6)
  sh_9_home: { name: 'Attic', text: 'Old Boxes. The older ones fall better.' },
  sh_10_home: { name: 'Roof', text: 'Old Boxes, with a view.' },
  sh_11_home: { name: 'Chimney', text: 'Old Boxes. Santa was not consulted.' },
  sh_12_home: { name: 'Flagpole', text: 'One Old Box, balanced. Not for long.' },

  // ---------------------------------------------------------------- cats
  cat_pudding: { name: 'Pudding', rule: 'Her Shove bonus is ×{temper.mul.shove}.', text: 'Started this.' },
  cat_professor: { name: 'Professor', rule: 'His Stare is ×{temper.mul.stare} as strong.', text: 'Peer-reviewed glare.' },
  cat_dumpling: { name: 'Dumpling', rule: 'His Naps charge ×{temper.mul.nap} as fast.', text: 'Asleep before the end of this sen' },
  cat_biscuit: { name: 'Biscuit', rule: 'His Knead steps take ×{temper.mul.kneadEvery} the time.', text: 'Bakes under pressure.' },
  cat_noodle: { name: 'Noodle', rule: 'Her Stare also reaches two shelves away, at ×{temper.max.reach2}.', text: 'Longer than expected.' },
  cat_duchess: { name: 'Duchess', rule: 'Without neighbours her bonus is ×{temper.mul.alone}.', text: 'Does not do "together".' },
  cat_tank: { name: 'Tank', rule: 'His Shove and Knead count {temper.add.items} more items on his shelf.', text: 'Load-bearing.' },
  cat_socks: { name: 'Socks', rule: 'He keeps {temper.max.kneadKeep|pct} of his Knead steps when his shelf is swept.', text: 'Moves on quickly.' },
  cat_moonpie: { name: 'Moonpie', rule: 'On the top two shelves her bonus is ×{temper.mul.topTwo}.', text: 'Looks up a lot.' },
  cat_olive: { name: 'Olive', rule: 'Her Knead steps are ×{temper.mul.kneadStep} as strong.', text: 'Small. Dense.' },
  cat_captain: { name: 'Captain', rule: 'His Shove counts {temper.add.shoveShelf} shelves higher.', text: 'Retired. From what, unclear.' },
  cat_mittens: { name: 'Mittens', rule: 'Sweeping her shelf costs ×{temper.mul.sweepCost} Zoomies.', text: 'Extra toes, extra reach.' },
  cat_boo: { name: 'Boo', rule: 'She ignores the major trait; the shelf she sits on does not.', text: 'Officially, there is no such cat.' },
  cat_ditto: { name: 'Ditto', rule: 'Uses the temperament of the nearest cat below.', text: 'Ditto.' },

  qk_lap: { name: 'Lap Cat', rule: 'Knead starts {temper.add.kneadStart} steps higher.', text: 'Any lap. Every lap.' },
  qk_loud: { name: 'Loud Purr', rule: 'Naps charge ×{temper.mul.nap} as fast.', text: 'The neighbours have asked about it.' },
  qk_long: { name: 'Long Arms', rule: 'Shove counts {temper.add.shoveShelf} shelf higher.', text: 'Nothing is at the back any more.' },
  qk_side: { name: 'Side-Eye', rule: 'Stare also reaches two shelves away, at ×{temper.max.reach2}.', text: 'Was not even looking at you.' },
  qk_morning: { name: 'Morning Person', rule: 'Bonus ×{temper.mul.early} in the first {earlySec|s} of a loop.', text: 'Five o\'clock is a shared hour.' },
  qk_tidy: { name: 'Tidy Paws', rule: 'Sweeping this shelf gives back {temper.add.sweepRefund} Zoomies.', text: 'Leaves no mug half fallen.' },
  qk_treat: { name: 'Treat Motivated', rule: 'Items on this shelf cost {temper.mul.priceCut} times less.', text: 'Will negotiate. Has already eaten the terms.' },
  qk_heavy: { name: 'Heavy Sleeper', rule: 'Shove and Knead count {temper.add.items} more items on the shelf.', text: 'The shelf has formed an opinion.' },
  qk_friends: { name: 'Best Friends', rule: 'Stronger next to a cat in the same posture: {temper.add.friends|plus}.', text: 'They planned the same outfit.' },
  qk_owl: { name: 'Night Owl', rule: 'Bonus ×{temper.mul.bonus} in Towers.', text: 'Has been awake since you went to bed.' },
  qk_home: { name: 'Homebody', rule: 'Bonus ×{temper.mul.bonus} in side households.', text: 'Has seen outside. Fine, thanks.' },
  qk_proud: { name: 'Proud', rule: 'Bonus ×{temper.mul.upperHalf} on the upper half of the shelves.', text: 'The view is mostly of you, below.' },

  // ---------------------------------------------------------------- Habits
  hb_sh3: { name: 'High Paws', rule: 'Shove counts {mods.add.shoveShelf} shelves higher.', text: 'Reach is a mindset.' },
  hb_sh1: { name: 'Muscle Memory', rule: 'Shove also counts {mods.add.shoveMemory|pct} of the items swept off its shelf this loop.', text: 'The paw remembers.' },
  hb_sh5: {
    name: 'Follow-Through', rule: 'Shove effects are ×{rules.afterSweepShove.mul} for {rules.afterSweepShove.sec|s} after a Sweep.',
    text: 'Commit to the bit.',
  },
  hb_sh7: { name: 'Floor Work', rule: 'Shove counts {mods.add.shoveShelf} shelves higher, but is {mods.mul.shove|less} weaker: best on the low shelves.', text: 'Why climb. Things are also down here.' },
  hb_sh8: { name: 'Light Touch', rule: 'Shove is {mods.mul.shove|more} stronger, but counts at most {mods.min.shoveCap} items on its shelf.', text: 'One claw. Well placed.' },
  hb_sh9: { name: 'One Big Pile', rule: 'Shove is {mods.mul.shove|more} stronger and counts up to {mods.add.shoveCap} more items.', text: 'All eggs, one shelf. Good.' },
  hb_mx12: { name: 'Bulk Order', rule: 'All shelves except the top one cost {mods.mul.allCut} times less.', text: 'A dozen of each. The human will pay.' },
  hb_sw3: { name: 'Fine Rubble', rule: 'Sweeps leave more rubble on every shelf: on the first, {mods.add.sAdd|first}.', text: 'Smaller pieces, more places.' },
  hb_sw4: { name: 'Chain Reaction', rule: 'A second Sweep within {mods.max.chainSec|s} costs ×{mods.max.chainCost} Zoomies.', text: 'And another thing.' },
  hb_sw5: { name: 'Bottom Drawer', rule: 'Sweeps leave more rubble on the first shelf: {mods.add.sFirst|first}.', text: 'Start with the socks.' },
  hb_na3: { name: 'Bigger Basket', rule: 'Zoomies bank +{mods.add.zoomBank}, charge time ×{mods.mul.zoomSec}.', text: 'Room for the tail.' },
  hb_na5: { name: 'Fresh Start', rule: 'Each Topple fills Zoomies to the bank +{mods.max.zoomRefill}; Nap rate +{mods.add.napRate}.', text: 'New floor, new me.' },
  hb_st2: { name: 'Unblinking', rule: 'Stare is stronger: next to it, a cat with {mods.add.stare|stare}.', text: 'You blinked.' },
  hb_st1: { name: 'Long Stare', rule: 'Stare also reaches two shelves away, at ×{mods.max.stareFar}.', text: 'Across the room, through the soul.' },
  hb_kn3: { name: 'Already Warm', rule: 'Knead starts at step {mods.add.kneadStart}.', text: 'Pre-heated.' },
  hb_kn4: { name: 'Quick Paws', rule: 'Knead steps take ×{mods.mul.kneadEvery} the time.', text: 'Biscuits, express.' },
  hb_sh4: { name: 'Team Lift', rule: 'Each Shove is {mods.add.shoveTeam|pct} stronger per other Shove.', text: 'Lift with the back paws.' },
  hb_sw1: { name: 'Splash', rule: 'A Sweep also leaves rubble one shelf up: {mods.max.splashUp|share}.', text: 'Collateral.' },
  hb_na1: { name: 'Power Nap', rule: 'Naps ignore the items on their shelf and charge ×{mods.mul.napRate} as fast.', text: 'Seven minutes. Legendary.' },
  hb_kn2: { name: 'Deep Pile', rule: 'Knead goes {mods.add.kneadCap} steps further; steps take ×{mods.mul.kneadEvery} the time.', text: 'That blanket is finished.' },
  hb_st4: { name: 'Price Check', rule: 'Shelves next to a Stare cost {mods.mul.stareCut} times less.', text: 'Nobody haggles with that face.' },
  hb_sw6: { name: 'High Dive', rule: 'Sweeps leave more rubble from the fifth shelf up: there, {mods.add.sHigh|fifth}.', text: 'From up there everything is small.' },
  hb_sh6: { name: 'Show-off', rule: 'Stare is stronger on Shove cats: next to it, one with {mods.add.stareShove|stare}.', text: 'Are you watching? Watch this.' },
  hb_sw2: { name: 'Domino', rule: 'A Sweep also sweeps the shelf below, for free.', text: 'It was like that when I got here.' },
  hb_kn1: { name: 'Stubborn', rule: 'A Sweep does not reset Knead, which counts the most items its shelf had this loop.', text: 'No.' },
  hb_st5: { name: 'Judgement', rule: 'Sweeps next to a Stare leave more rubble: on the first shelf, {mods.add.sStare|first}.', text: 'You did that. On purpose. Good.' },
  hb_na4: { name: 'Cuddle Puddle', rule: 'Neighbouring Naps charge {mods.add.napPile|pct} more.', text: 'Limbs: shared.' },
  hb_sh2: { name: 'Weight Behind It', rule: 'Shove also counts {mods.add.shoveUp|pct} of the items one shelf up.', text: 'Physics is on your side.' },
  hb_kn5: { name: 'Purr Engine', rule: 'Each Knead at step ten or higher charges Zoomies like ×{mods.add.kneadPurr} Nap.', text: 'Runs on warmth.' },
  hb_na2: { name: 'Dream Pushing', rule: 'A Nap cat pushes {mods.add.napPush|pct} more per stored Zoomies.', text: 'The paws twitch. Something falls.' },
  hb_st3: { name: 'Supervisor', rule: 'A Stare cat pushes {mods.add.stareSelf|pct} more per neighbour.', text: 'Delegation.' },
  hb_na6: { name: 'One Eye Open', rule: 'A Nap also Stares a little: next to it, {mods.max.napStare|plus}.', text: 'Fast asleep. Sees everything.' },
  hb_kn6: { name: 'Air Kneading', rule: 'Knead steps no longer need items on the shelf.', text: 'There is no blanket.' },
  hb_mx1: { name: 'Full House', rule: 'Push +{mods.add.perItem|pct} for every standing item.', text: 'Every surface, used.' },
  hb_mx2: { name: 'On a Roll', rule: 'Push +{mods.add.perSweep|pct} for every Sweep of this loop that raised its rubble.', text: 'Why stop.' },
  hb_mx3: { name: 'Full Cast', rule: 'With all four postures at work, push is ×{mods.mul.quartet}.', text: 'Everyone has a job. One of them is asleep.' },
  hb_mx4: { name: 'Personal Space', rule: 'Cats without neighbours have a bonus of ×{mods.mul.alone}.', text: 'Not you.' },
  hb_mx5: { name: 'Clearance', rule: 'The top shelf costs {mods.mul.topCut} times less.', text: 'Everything must go.' },
  hb_mx6: { name: 'Old Dust', rule: 'Boxes keep more rubble: {mods.max.pack|box} instead of {BALANCE.boxExponent|share0}.', text: 'Heritage.' },
  hb_mx7: { name: 'Morning Rush', rule: 'Push ×{mods.mul.dawn} in the first {mods.max.dawnSec|s} of a loop.', text: 'First paw, first served.' },
  hb_mx8: { name: 'Tall Pile', rule: 'Every Shove and Knead counts {mods.add.catItems} more items on its shelf.', text: 'It is structural.' },
  hb_mx9: { name: 'Side Door', rule: 'The van needs {mods.mul.vanSec|less} less time.', text: 'The driver has been befriended.' },
  hb_mx10: { name: 'Restless Paws', rule: 'Each item above a shelf\'s highest count of this loop charges {mods.add.zoomPerBuy} Zoomies.', text: 'New thing. New thing. New thing.' },
  hb_mx11: { name: 'Lean On Me', rule: 'The Lean starts after {mods.min.leanAfter|lean}.', text: 'Weight, applied with affection.' },

  // ---------------------------------------------------------------- majors
  tr_heatwave: {
    name: 'Heatwave', rule: 'If fewer than {rules.heat.napShare|pct} of your cats Nap, push is ×{rules.heat.push}.',
    hint: 'Two or three Naps, then Shove and Stare on what is left.',
    star: 'Never have more Naps than the rule needs.', text: 'Too hot. Shade first.',
  },
  tr_topheavy: {
    name: 'Wobbly Tower', rule: 'Sweeps go in order: from the shelf below the top down to the lowest, then from above again.',
    hint: 'Let the low shelves grow while the high ones go first.',
    star: 'Sweep {starNeed} full rounds in one loop.', text: 'Someone stacked this like a dare.',
  },
  tr_library: {
    name: 'Library Below', rule: 'Shove does nothing; each Sweep stops pushing for {rules.sweepStop.sec|s}.',
    hint: 'Knead and Stare; few, big Sweeps.', star: 'At most {starNeed} Sweeps in every loop.', text: 'Shhh.',
  },
  tr_glass: {
    name: 'Glass House', rule: 'A shelf that pushes {rules.glass.exp|leaves} rubble, but once swept it stays closed until the Topple. No Packing.',
    hint: 'Sweep late, once per shelf.', star: 'Close at least {starNeed} shelves in the last loop.', text: 'It sparkles. Once.',
  },
  tr_restless: {
    name: 'Musical Shelves', rule: 'Every {rules.music.every|s} all cats move up one shelf and Knead restarts.',
    hint: 'Plans that work anywhere; no Knead.', star: 'Never use Knead.', text: 'The music stopped. Nobody sat.',
  },
  tr_doors: {
    name: 'Closed Doors', rule: 'A shelf counts only with a cat on it.', hint: 'Concentrate items where cats are.',
    star: 'Have {starNeed} or more items on one shelf.', text: 'A closed door is an insult.',
  },
  tr_clingy: {
    name: 'Wet Paint', rule: 'A shelf with a cat on it does not count.', hint: 'Fewer cats, on cheap shelves; Naps at the edge.',
    star: 'Keep every post filled for the whole house.', text: 'Paw prints: many.',
  },
  tr_studio: {
    name: 'Studio Flat', rule: 'Only {maxShelves} shelves; from there each Topple needs one more top item.',
    hint: 'Depth: all cats on few shelves.', star: 'Reach rubble ×{starNeed} on one shelf.', text: 'Cosy, says the advert.',
  },
  tr_vacuum: {
    name: 'Vacuum Day',
    rule: 'Each purchase makes noise, one fades per {rules.noise.decay|s}; at {rules.noise.limit} all rubble is lost and nothing pushes for {rules.noise.stop|s}.',
    hint: 'Few, large batches.', star: 'The Vacuum never comes.', text: 'It has eyes.',
  },
  tr_watched: {
    name: 'Stage Fright, Reversed', rule: 'A cat works only next to a Stare cat, a Stare cat only next to another Stare cat.',
    hint: 'Paired Stares in the middle.', star: 'Use Nap in every loop.', text: 'No audience, no show.',
  },
  tr_night: {
    name: 'Night Shift',
    rule: 'By day ({rules.night.day|s}) nothing pushes and each shelf can be swept once, free; by night ({rules.night.night|s}) no Sweeps.',
    hint: 'Sweep everything at every dawn; no Naps.', star: 'Sweep three shelves in one dawn, {starNeed} times.', text: 'Normal cat hours.',
  },
  tr_carpet: {
    name: 'Thick Carpet', rule: 'Items push less: {mods.mul.vExp|pow}; rubble is almost as strong. Another Sweep of the same shelf multiplies its rubble.',
    hint: 'Naps; sweep the same shelf again and again.', star: 'Sweep the same shelf {starNeed} times in one loop.',
    text: 'Things land with a disappointing thup.',
  },

  // ---------------------------------------------------------------- minors
  mi_basket: { name: 'Small Basket', rule: 'The Zoomies bank holds {mods.add.zoomBank|abs} less.', text: 'If it fits. It does not.' },
  mi_dusty: { name: 'Dusty', rule: 'Sweeps leave more rubble: on the first shelf, {mods.add.sAdd|first}.', text: 'Half of it was rubble already.' },
  mi_ceiling: { name: 'High Ceilings', rule: 'From the fifth shelf up items cost {mods.mul.highCost} times more.', text: 'The delivery man brought a longer face.' },
  mi_radiator: { name: 'Warm Radiators', rule: 'Naps charge ×{mods.mul.napRate} as fast.', text: 'Occupied. All of them.' },
  mi_slick: { name: 'Polished Floors', rule: 'Sweeps leave less rubble: on the first shelf, {mods.add.sAdd|first}.', text: 'Things slide away. So do we.' },
  mi_mirror: { name: 'Mirrors', rule: 'Stare is stronger: next to it, a cat with {mods.add.stare|stare}.', text: 'There is another cat. She is excellent.' },
  mi_drowsy: { name: 'Drowsy', rule: 'Zoomies charge time ×{mods.mul.zoomSec}.', text: 'In a minute.' },
  mi_tom: { name: 'Rival Tom', rule: 'Every {rules.tom.every|s} he takes your biggest rubble.', text: 'He says it was his. It was not.' },

  // ---------------------------------------------------------------- Keys
  key_t1: { name: 'Spare Key', rule: 'Houses start with {meta.add.startShelves} more shelf.', text: 'Under the third flowerpot. The first two fell.' },
  key_t2: { name: 'Helpful Human', rule: 'The lowest {helperShelves} shelves stock themselves. Permanent.', text: 'Puts things back. We do not ask why.' },
  key_t3: { name: 'Reflex', rule: 'Sweeps the best shelf when Zoomies are full. Permanent.', text: 'The paw decided. You were informed.' },
  key_t4: { name: 'Second Step', rule: 'Houses start with {meta.add.startShelves} more shelf.', text: 'The first one squeaks.' },
  key_t5: { name: 'Second Helping', rule: 'Habit drafts show {meta.add.draftCards} more card.', text: 'The first helping never happened.' },
  key_t6: { name: 'Warm Welcome', rule: 'Each loop starts with +{mods.add.zoomStart} Zoomies.', text: 'Somebody left the heating on for us.' },
  key_t7: { name: 'Change of Heart', rule: '{meta.add.habitRerolls} more Habit reroll per house.', text: 'Out. No, in. No, out.' },
  key_t8: { name: 'House Hunter', rule: '{meta.add.offerRerolls} more reroll of the house offers per lot.', text: 'Viewed it. Sat in it. Next.' },
  key_t9: { name: 'Third Step', rule: 'Houses start with {meta.add.startShelves} more shelf.', text: 'From here you can see the fridge.' },
  key_t10: { name: 'Longer Shelf', rule: 'Souvenir capacity +{meta.add.souvenirCap}.', text: 'For things that must not fall. Yet.' },
  key_t11: { name: 'Cat Flap', rule: 'Another {meta.add.offlineCredit|pct} of your time away counts. Permanent.', text: 'Business hours: all of them.' },
  key_t12: { name: 'Master Key', rule: 'Also opens the first node of both closed branches.', text: 'It was never locked. We just stared.' },
  key_a1: { name: 'Collector', rule: 'Push +{mods.add.perItem|pct} for every standing item.', text: 'Bottle caps count. We counted.' },
  key_a2: { name: 'Sit On It', rule: 'Every Shove and Knead counts {mods.add.catItems} more item on its shelf.', text: 'Possession is nine tenths.' },
  key_a3: { name: 'Overflow', rule: 'Shove counts up to {mods.add.shoveCap} more items.', text: 'The shelf is full. Keep going.' },
  key_a4: { name: 'Guarding', rule: 'Stare is stronger: next to it, a cat with {mods.add.stare|stare}.', text: 'Nobody touches this. Except us.' },
  key_a5: { name: 'Nesting', rule: 'Knead goes {mods.add.kneadCap} steps further; steps take ×{mods.mul.kneadEvery} the time.', text: 'Your good jumper was available.' },
  key_a6: { name: 'Museum', rule: 'Push +{mods.add.perItem|pct} for every standing item.', text: 'Please touch.' },
  key_b1: { name: 'Momentum', rule: 'Push +{mods.add.perSweep|pct} for every Sweep of this loop that raised its rubble.', text: 'An object in motion was helped.' },
  key_b2: { name: 'Thorough', rule: 'Sweeps leave more rubble: on the first shelf, {mods.add.sAdd|first}.', text: 'Checked behind it too.' },
  key_b3: { name: 'Zoom Zoom', rule: 'Zoomies charge time ×{mods.mul.zoomSec}.', text: 'Hallway, sofa, wall, hallway.' },
  key_b4: { name: 'High Jinks', rule: 'Sweeps leave more rubble from the fifth shelf up: there, {mods.add.sHigh|fifth}.', text: 'Everything is a floor from high enough.' },
  key_b5: { name: 'Deep Breath', rule: 'Zoomies bank +{mods.add.zoomBank}.', text: 'Hold. Hold. Now.' },
  key_b6: { name: 'Unstoppable', rule: 'Push +{mods.add.perSweep|pct} for every Sweep of this loop that raised its rubble.', text: 'A door was tried. It was a door.' },
  key_c1: { name: 'Favourite Spot', rule: 'Knead starts {mods.add.kneadStart} steps higher.', text: 'The dent is ours. So is the sofa.' },
  key_c2: { name: 'Sunday', rule: 'Naps charge ×{mods.mul.napRate} as fast.', text: 'Also available on weekdays.' },
  key_c3: { name: 'Window Seat', rule: 'Stare also reaches two shelves away, at ×{mods.max.stareFar}.', text: 'The street has been informed.' },
  key_d1: { name: 'Swagger', rule: 'Shove is ×{mods.mul.shove} as strong.', text: 'Walks in like the rent is paid.' },
  key_d2: { name: 'Restocking', rule: 'Each item above a shelf\'s highest count of this loop charges {mods.add.zoomPerBuy} Zoomies.', text: 'Nothing is as exciting as a delivery.' },
  key_d3: { name: 'Early Riser', rule: 'Push ×{mods.mul.dawn} in the first {mods.max.dawnSec|s} of a loop.', text: 'Four in the morning. Everybody up.' },

  // ---------------------------------------------------------------- souvenirs
  sv_glass: { name: 'Magnifying Glass', rule: 'Sweeps leave more rubble: on the first shelf, {mods.add.sAdd|first}.', text: 'Makes small damage look intentional.' },
  sv_vacuum: { name: 'Spare Hose', rule: 'Each item above a shelf\'s highest count of this loop charges {mods.add.zoomPerBuy} Zoomies.', text: 'It cannot hurt us now. Probably.' },
  sv_library: { name: 'Library Card', rule: 'Each Knead step adds {mods.add.kneadStep} more.', text: 'Overdue since kittenhood.' },
  sv_studio: { name: 'Rug', rule: 'Sweeps leave more rubble on the first shelf: {mods.add.sFirst|first}.', text: 'It really tied the flat together.' },
  sv_restless: { name: 'Wind-up Mouse', rule: 'Shove is ×{mods.mul.shove} as strong.', text: 'Still runs. Not far.' },
  sv_heatwave: { name: 'Desk Fan', rule: 'Zoomies charge time ×{mods.mul.zoomSec}.', text: 'Best seat in the house: in front.' },
  sv_clingy: { name: 'Lint Roller', rule: 'Every Shove and Knead counts {mods.add.catItems} more items on its shelf.', text: 'By now it is mostly cat.' },
  sv_watched: { name: 'Googly Eyes', rule: 'Stare is stronger: next to it, a cat with {mods.add.stare|stare}.', text: 'On the teapot. The teapot knows.' },
  sv_night: { name: 'Moon Lamp', rule: 'Each loop starts with +{mods.add.zoomStart} Zoomies; bank +{mods.add.zoomBank}.', text: 'Practice.' },
  sv_carpet: { name: 'Loft Bed', rule: 'Sweeps leave more rubble from the fifth shelf up: there, {mods.add.sHigh|fifth}.', text: 'You sleep below. That is the arrangement.' },
  sv_topheavy: { name: 'Plumb Line', rule: 'The top shelf costs {mods.mul.topCut} times less.', text: 'Shows exactly which way is down.' },
  sv_doors: { name: 'Doorstop', rule: 'Push +{mods.add.perItem|pct} for every standing item.', text: 'No door shall ever close again.' },

  // ---------------------------------------------------------------- Instincts
  in_copy: { name: 'Copycat', rule: 'A Sweep also leaves rubble on both neighbours: {mods.max.splashUp|share}. The Zoomies bank holds {mods.add.zoomBank|abs} less.', text: 'Saw it once. Did it better.' },
  in_heavy: { name: 'Gravity', rule: 'Every Shove and Knead counts {mods.add.catItems} more items on its shelf.', text: 'Not a law. A friend.' },
  in_quartet: { name: 'Quartet', rule: 'With all four postures at work, push is ×{mods.mul.quartet}.', text: 'One of them only hums.' },
  in_avalanche: { name: 'Avalanche', rule: 'Rubble is stronger: {mods.mul.sMul|pow}. Zoomies charge time ×{mods.mul.zoomSec}.', text: 'Worth the wait. Stand back.' },
  in_busy: { name: 'Busy Paws', rule: 'Each item above a shelf\'s highest count of this loop charges {mods.add.zoomPerBuy} Zoomies.', text: 'Unpacking is the fun part.' },
  in_dawn: { name: 'Crack of Dawn', rule: 'Push ×{mods.mul.dawn} in the first {mods.max.dawnSec|s} of a loop.', text: 'The day is new. The vase is not.' },
  in_drop: { name: 'Long Drop', rule: 'More rubble from the fifth shelf up: there, {mods.add.sHigh|fifth}. Less on the first: {mods.add.sFirst|first}.', text: 'Listen. Wait for it. There.' },
  in_dream: { name: 'Lucid', rule: 'Naps also Stare at ×{mods.max.napStare}.', text: 'One eye is open. It is that one.' },
  in_phantom: { name: 'Phantom Paw', rule: 'Sweeps leave the items standing, and rubble is stronger: {mods.mul.sMul|pow}.', text: 'It fell. It is still there. Both.' },
  in_onemind: { name: 'One Mind', rule: 'If all cats awake Shove, or all Knead, push is +{mods.add.oneMind|pct} for each of them.', text: 'A meeting was not necessary.' },
  in_solo: { name: 'Only Cat', rule: 'Cats without neighbours have a bonus of ×{mods.mul.alone}.', text: 'The others are furniture.' },
  in_keepsake: { name: 'Keepsake', rule: 'A Topple keeps rubble^{mods.add.keepRubble}.', text: 'We kept a piece. Of each.' },

  // ---------------------------------------------------------------- Dares
  da_butter: { name: 'Butterfingers', rule: 'Each purchase stops pushing for {rules.buyStop.sec|s}.', text: 'Dropped it on the way up. Efficient.' },
  da_tidy: { name: 'Tidy Cat', rule: 'At most {rules.buyLimit.perLoop} purchases per loop; the top shelf is free.', text: 'Everything in its place, once.' },
  da_paws: { name: 'Paws Off', rule: 'No Sweeps.', text: 'Look with your eyes. Try.' },
  da_trick: { name: 'One Trick', rule: 'All cats share one posture.', text: 'It is a good trick, though.' },
  da_plain: { name: 'Old Dog', rule: 'No Habits.', text: 'The insult is noted.' },
  da_alone: { name: 'Home Alone', rule: 'Only {setup.posts} cat.', text: 'The house has never been quieter. Suspicious.' },
  da_slow: { name: 'Slow Paws', rule: 'One purchase per {rules.buyCooldown.sec|s}.', text: 'Considered. Reconsidered. Sat down.' },
  da_early: { name: 'Early Night', rule: 'Zoomies never charge; each loop starts with {rules.rations.perLoop}.', text: 'Lights out at eight. Allegedly.' },
  da_twice: { name: 'Double Trouble', rule: 'Two random majors at once.', text: 'They have met. It went badly.' },
  da_tall: { name: 'Vertigo', rule: 'Start with {setup.start} shelves, finish with {setup.end}.', text: 'Do not look down. Push down.' },
  da_blind: { name: 'Eyes Shut', rule: 'No Stare.', text: 'Knows where every vase is anyway.' },
  da_swap: { name: 'Fidget', rule: 'No cat may repeat last loop\'s posture on the same shelf.', text: 'This spot was fine a minute ago.' },
  da_border: { name: 'Travel Light', rule: 'At most {rules.itemLimit.perShelf} items per open shelf in total.', text: 'Toothbrush, vase, second vase.' },
  da_law: { name: 'Night School', rule: 'A random law and a random major.', text: 'Attendance is excellent. Everyone is asleep.' },

  da_sunday: { name: 'Sunday', rule: 'Push is ×{rules.heat.push} unless every cat Naps.', text: 'A full day of work, by our standards.' },
  da_count: { name: 'Measure Twice', rule: 'Each Topple waits for exactly {rules.exactSweeps.count} Sweeps; one more is not possible.', text: 'Then sit on the ruler.' },

  // ---------------------------------------------------------------- automations
  au_stock: { name: 'Auto-Stock', rule: 'Buys the item that pays back fastest, on every shelf below the top.', text: 'It arrives. It falls. The system works.' },
  au_topple: { name: 'Auto-Topple', rule: 'Orders the top shelf and Topples, up to the shelf count you choose.', text: 'Timber, on schedule.' },
  au_sweep: { name: 'Auto-Sweep', rule: 'Sweeps the best shelf when the gain is big enough, and packs boxes.', text: 'One paw is always free for this.' },
  au_plans: { name: 'Plan Book', rule: 'Saves {slots} posture plans, one tap to apply.', text: 'Mostly drawings of vases.' },
  au_habits: { name: 'Taste List', rule: 'Takes Habits by your ranked list.', text: 'We know what we like.' },
  au_traitplans: { name: 'House Rules', rule: 'Applies a saved plan by major trait.', text: 'Rule one: the sofa is not a sofa.' },
  au_stock2: { name: 'Stock Conditions', rule: 'Per shelf on or off, batches, and saving for the top.', text: 'Terms apply. We wrote them.' },
  au_sweep2: { name: 'Sweep Conditions', rule: 'Keep some Zoomies, choose shelves, or wait for dawn or the Topple.', text: 'Not yet. Not yet. Yes.' },
  au_house: { name: "House Hunter's List", rule: 'Picks house offers by ranked majors and pips.', text: 'Must have: ledges. Nice to have: roof.' },
  au_move: { name: 'Auto-Move', rule: 'Moves on when a house is finished.', text: 'Nothing left standing. Next address.' },
  au_tower: { name: 'Night Porter', rule: 'Towers restart with the last plan.', text: 'Never seen awake. Never late.' },
  au_kits: { name: 'Packed Bags', rule: 'Saves whole kits: Keys, souvenirs, Instincts, cats and plans.', text: 'Every bag contains one cat.' },
  au_orders: { name: 'Standing Orders', rule: 'Up to {slots} rules: IF trait, law, custom, loop or time, THEN kit, plan or slider.', text: 'Also valid while sitting.' },
  au_runs: { name: 'Autopilot', rule: 'Plays a list of Rematches, one after the other.', text: 'Nobody is flying this. It is fine.' },

  // ---------------------------------------------------------------- Quick Calls
  qc_vase: { name: 'The Last Vase', rule: 'One loop with {shelves} shelves; Zoomies start at {startZoom}.', text: 'They kept it for last. Kind of them.' },
  qc_three: { name: 'Three Wishes', rule: 'One loop with {habits} fixed Habits you did not choose.', text: 'All three were tuna. We got these.' },
  qc_exact: { name: 'Exactly Six', rule: 'The Topple waits for Sweep number {rules.exactSweeps.count}; one more is not possible.', text: 'Counted on paws. Twice.' },
  qc_lonely: { name: 'One Cat Job', rule: 'One loop with {posts} cat and {shelves} shelves.', text: 'The others are on another call. Asleep.' },
  qc_noisy: { name: 'Shh', rule: 'One loop under Vacuum Day.', text: 'It is in the cupboard. It listens.' },
  qc_swap: { name: 'Wrong Order', rule: 'One loop with the order of goods reversed.', text: 'The saucer is up there. Why.' },
  qc_short: { name: 'Before Lunch', rule: 'One loop in at most {rules.timeLimit.sec|s}, without the Lean.', text: 'Lunch is not flexible.' },
  qc_lucky: { name: 'Mystery Box', rule: 'A random major and {habits} random Habits, {shelves} shelves.', text: 'The box was the best part.' },
  qc_dawn: { name: 'Up Already', rule: 'One loop under Night Shift that starts at night.', text: 'Technically it is still yesterday.' },
  qc_mirror: { name: 'Copy the Neighbour', rule: 'Use exactly the plan shown.', text: 'She does it every day. We watched.' },

  // ---------------------------------------------------------------- bylaws
  by_tall: { name: 'Tall Order', rule: 'Houses have {shelves} more shelves.', text: 'The council likes a skyline. So do we.' },
  by_cupboard: { name: 'Shared Cupboard', rule: 'Habits stay for the whole district; {drafts.atStart} draft per house, at the door.', text: 'Everybody\'s jam. Nobody\'s jam now.' },
  by_uniform: { name: 'Uniform Street', rule: 'You choose one major trait for all houses.', text: 'Every door the same green. Scratched.' },
  by_union: { name: 'Union Rules', rule: 'A cat that worked one loop rests the next.', text: 'Page one: naps. Page two: see page one.' },
  by_terrace: { name: 'Terraced Row', rule: '{lots} more lots; houses have {shelves|abs} fewer shelves.', text: 'Thin walls. Everyone hears the vase.' },
  by_duplex: { name: 'Duplex', rule: 'Every house has two majors; only one rules at a time, and they change at every Topple.', text: 'Upstairs has complained about upstairs.' },
  by_guest: { name: 'Guest Room', rule: '{posts} more post; the Zoomies bank holds {mods.add.zoomBank|abs} less.', text: 'The guest is a cat. It lives here.' },
  by_flea: { name: 'Flea Market', rule: 'Every draft: take {drafts.picks} of {drafts.cards} Habits; keep at most {drafts.keepAtMost}.', text: 'The name was not our idea.' },

  // ---------------------------------------------------------------- landmarks
  lm_clock: { name: 'Clock Tower', rule: 'Knead steps take {mods.mul.kneadEvery|less} less time per level.', text: 'Always dinner time somewhere on it.' },
  lm_bakery: { name: 'Bakery', rule: 'Knead steps are {mods.mul.kneadStep|more} stronger per level.', text: 'Professional kneading. We have notes.' },
  lm_fish: { name: 'Fishmonger', rule: 'Naps charge {mods.mul.napRate|more} faster per level.', text: 'Best dreams in town, upwind.' },
  lm_reading: { name: 'Reading Room', rule: 'Stare is stronger with every level: at the first, a cat with {mods.add.stare|stare}.', text: 'We are on the page you want.' },
  lm_fountain: { name: 'Fountain', rule: 'Sweeps leave more rubble with every level: at the first, {mods.add.sAdd|first}.', text: 'The coins were pushed in. Officially.' },
  lm_garden: { name: 'Catnip Garden', rule: 'Shove is {mods.mul.shove|more} stronger per level.', text: 'Closed for maintenance. Rolled on.' },
  lm_post: { name: 'Post Office', rule: 'Side households push {meta.mul.sidePush|more} more per level.', text: 'Parcels arrive pre-opened.' },
  lm_station: { name: 'Station', rule: 'Treats last {meta.mul.treatMinutes|more} longer per level.', text: 'Mind the gap. We sat in it.' },
  lm_theatre: { name: 'Theatre', rule: 'The first Habit draft of a house shows {meta.add.firstDraftCards} more card per level.', text: 'Red velvet, floor to ceiling. Climbed.' },
  lm_school: { name: 'School', rule: 'Windowsill learning is {meta.mul.sillSpeed|more} faster per level.', text: 'Subjects: birds.' },
  lm_lighthouse: { name: 'Lighthouse', rule: 'Another {meta.add.offlineCredit|pct} of your time away counts per level.', text: 'The largest red dot. Uncatchable.' },
  lm_observatory: { name: 'Observatory', rule: 'Push +{meta.mul.push|more} per level.', text: 'For measuring how far it will fall.' },

  // ---------------------------------------------------------------- countries, stamps, capitals
  cu_frost: { name: 'Winterland', rule: 'Zoomies never charge; every loop starts with {rules.rations.perLoop}.', text: 'White, cold and on every shelf.' },
  cu_ferry: { name: 'Ferry Coast', rule: 'Every {rules.tide.every|s} the upper or the lower half of the shelves is flooded; the top stays dry.', text: 'The sea pushes things too. Amateur.' },
  cu_border: { name: 'Hand Luggage', rule: 'At most {rules.itemLimit.perShelf} items per open shelf in total.', text: 'Anything to declare? Everything. Downwards.' },
  cu_echo: { name: 'Echo Valley', rule: '{rules.echo.delay|s} after a Sweep the shelf above is swept too, for free, and so on upwards.', text: 'It said it first.' },
  cu_rotation: { name: 'Merry-go-round', rule: 'No cat may repeat last loop\'s posture on the same shelf.', text: 'The horses are fake. The dizziness is not.' },
  cu_plateau: { name: 'The Plateau', rule: 'Houses stop at {shelves} shelves; from there each Topple needs one more top item.', text: 'Flat. We looked everywhere.' },
  cu_pilgrim: { name: 'Pilgrim Road', rule: 'Sweeps go in order: from the first shelf up to the last below the top, then again.', text: 'One shelf at a time. That is it.' },
  cu_quarter: { name: 'Old Quarter', rule: 'Every house has {majors} majors, both at once.', text: 'Nothing here is straight. Helpful.' },

  st_frost: { name: 'Winterland Stamp', rule: 'Each loop starts with +{mods.add.zoomStart} Zoomies.', text: 'Still slightly frozen.' },
  st_ferry: { name: 'Ferry Coast Stamp', rule: 'Shelves cost {rules.afterSweepCut.cut} times less for {rules.afterSweepCut.sec|s} after a Sweep.', text: 'Salt in the ink. Tasty.' },
  st_border: { name: 'Hand Luggage Stamp', rule: 'Swept items still count for {mods.max.perItemSwept|pct} in "per standing item" effects.', text: 'Approved. Reluctantly.' },
  st_echo: { name: 'Echo Valley Stamp', rule: 'A Sweep also leaves rubble one shelf up: {mods.max.splashUp|share}.', text: 'Stamped twice. Once by itself.' },
  st_rotation: { name: 'Merry-go-round Stamp', rule: 'A cat that changed posture since the last loop has a bonus of ×{rules.changedPosture.bonus}.', text: 'Upside down on every other page.' },
  st_plateau: { name: 'Plateau Stamp', rule: 'Push ×{mods.mul.lastLoop} in the last loop of a house.', text: 'Very flat, for a stamp.' },
  st_pilgrim: { name: 'Pilgrim Road Stamp', rule: 'Each house starts with {meta.add.extraDrafts} extra Habit draft.', text: 'Worn at the edges. Good walk.' },
  st_quarter: { name: 'Old Quarter Stamp', rule: 'Harmful minor traits are ×{meta.mul.harmfulMinors} as strong.', text: 'An antique. Do not lick.' },

  cp_1: { name: 'Frostburg', rule: 'Zoomies never charge, every loop starts with {rules.rations.perLoop}; {majors} majors.', text: 'The statues are ice. Were.' },
  cp_2: { name: 'Port Saucer', rule: 'The water changes sides every {rules.tide.every|s}.', text: 'Named after what fell in.' },
  cp_3: { name: 'Gate 9', rule: 'At most {rules.itemLimit.perShelf} items per open shelf in total.', text: 'Boarding by group. We are all groups.' },
  cp_4: { name: 'Lower Echo', rule: 'An echo sweeps on every {rules.echo.delay|s}, upwards and also down to the first shelf.', text: 'Even the echo has an echo.' },
  cp_5: { name: 'Carousel', rule: 'On the same shelf no cat may repeat a posture of the last {rules.rotation.loops} loops.', text: 'It has not stopped since spring.' },
  cp_6: { name: 'Flatminster', rule: 'Only {shelves} shelves, and each floor goes on to loop {loops}: one more top item each time.', text: 'The tallest building is a bench.' },
  cp_7: { name: 'Long Mile', rule: 'Sweeps go in steps of {rules.sweepOrder.step}: every other shelf upwards, then the ones between.', text: 'Longer than it says. They know.' },
  cp_8: { name: 'Old Old Town', rule: '{majors} majors and {minors} minor traits.', text: 'The new part is only old.' },

  // ---------------------------------------------------------------- Eclipse
  law_up: { name: 'Things Fall Up', rule: 'The order of goods is reversed: cheap things live on top.', text: 'The ceiling had it coming.' },
  law_nobreak: { name: 'Nothing Breaks', rule: 'No Sweeps; Zoomies buy a Dash: push ×{rules.dash.push} for {rules.dash.sec|s}.', text: 'It bounced. Unacceptable.' },
  law_landing: {
    name: 'Always Landing',
    rule: 'A Topple keeps {mods.max.keepItems|pct} of the items and all rubble; Zoomies never charge, +{rules.landing.perTopple} per Topple, at most {rules.landing.cap}.',
    text: 'On its feet. Even the piano.',
  },
  law_dough: { name: 'Fresh Dough', rule: 'Knead starts full, fades a step per {rules.dough.every|s}, a Sweep refreshes it; steps ×{mods.mul.kneadStep}.', text: 'Best before: now.' },
  bn_up: { name: 'Boon of Things Fall Up', rule: 'Sweeps leave more rubble on the shelf below the top: if it is the fifth, {mods.add.sUnderTop|fifth}.', text: 'Some of it is still up there.' },
  bn_nobreak: { name: 'Boon of Nothing Breaks', rule: 'Dash is available everywhere: push ×{rules.dash.push} for {rules.dash.sec|s}.', text: 'Running, but with a permit.' },
  bn_landing: { name: 'Boon of Always Landing', rule: 'A Topple keeps {mods.max.keepItems|pct} of the items.', text: 'A few of them learned.' },
  bn_dough: { name: 'Boon of Fresh Dough', rule: 'Knead goes {mods.add.kneadCap} steps further.', text: 'The starter is older than the house.' },

  ml_van: { name: 'Night Shift Driver', rule: 'The van needs {mods.mul.vanSec|less} less time.', text: 'Knows every shortcut and every fish shop.' },
  ml_post: { name: 'Sixth Sense', rule: 'Souvenir capacity +{meta.add.souvenirCapPerMastery} per mastered major above {masteredAbove}.', text: 'Something is behind the curtain. Us.' },
  ml_start: { name: 'Skylight', rule: 'Houses start with {meta.max.startShelves} shelves.', text: 'In through the roof, like everyone.' },
  ml_queue: { name: 'Long Van', rule: '{meta.add.runsAhead} more runs can be chosen in advance.', text: 'Fits a street, if folded.' },
  ml_card4: { name: 'Fourth Card', rule: 'Exams may use {meta.max.examCards} cards.', text: 'It was up the sleeve. We have fur.' },
  ml_album: { name: 'Frame', rule: 'Each album item pushes {meta.max.albumEach|pct} more, instead of {BALANCE.extra.album|pct}.', text: 'Hung slightly crooked. By us.' },
  ml_treat: { name: 'Jar of Treats', rule: 'The board stores {meta.max.callStore} Quick Calls; Treats last {meta.mul.treatMinutes|more} longer.', text: 'The lid is a formality.' },
  ml_nap: { name: 'Siesta Star', rule: 'A Nap is halved only at {mods.max.napHalf} items on its shelf.', text: 'Shines mostly after lunch.' },
  ml_shove: { name: 'Paw Star', rule: 'Shove counts up to {mods.add.shoveCap} more items.', text: 'Five points. Four toes and a thumb.' },
  ml_offer: { name: 'Star Chart', rule: 'House offers show {meta.max.offerCards} cards.', text: 'All constellations are cats if you try.' },
  ml_stare: { name: 'Eye Star', rule: 'A Stare cat next to another Stare cat gives {mods.max.stareStare|pct} more Stare.', text: 'It does not twinkle. It watches.' },
  ml_knead: { name: 'Dough Star', rule: 'Knead goes {mods.add.kneadCap} steps further.', text: 'Still rising.' },
  ml_quirk: { name: 'Old Friends', rule: 'Quirks are ×{meta.mul.quirkPower} as strong.', text: 'The same stories, slightly bigger.' },
  ml_inst: { name: 'Fourth Instinct', rule: '{meta.add.instinctSlots} more Instinct slot.', text: 'The first three are food.' },
  ml_tower: { name: 'Night Express', rule: 'Towers run at Pace {meta.min.towerPace} instead of {BALANCE.towerPace}.', text: 'Stops only where something can fall.' },
  ml_fickle: {
    name: 'Fickle Star', text: 'It was over there a minute ago.',
    rule: `{meta.add.habitRerolls} more Habit rerolls per house, {meta.add.offerRerolls} more for the offers; for sale ${sold('ml_fickle')}.`,
  },
  ml_sill: { name: 'Early Bird', rule: `Windowsill learning is {meta.mul.sillSpeed|more} faster; for sale ${sold('ml_sill')}.`, text: 'A star with wings. We have been staring.' },
  ml_party: {
    name: 'Fish Supper', text: 'The whole sky smells of it.',
    rule: `Treats last {meta.mul.treatMinutes|more} longer, queues hold {meta.add.queue} more houses; for sale ${sold('ml_party')}.`,
  },
  ml_ladder: { name: 'The Ladder', rule: `Opens New Moon; for sale ${sold('ml_ladder')}.`, text: 'We could jump. This is for the human.' },

  // ---------------------------------------------------------------- New Moon
  ph_1: { name: 'Thread Moon', rule: '{shelves} shelves, no trait.', text: 'Thin as a whisker. Start pulling.' },
  ph_2: { name: 'Thin Crescent', rule: '{shelves} shelves, {cards} cards of your choice.', text: 'A handle. Convenient.' },
  ph_3: { name: 'First Quarter', rule: '{shelves} shelves, {laws} laws at once: Things Fall Up and Fresh Dough.', text: 'Half of it is showing. Rude.' },
  ph_4: { name: 'Fat Crescent', rule: '{houses} houses at once, {posts} posts and up to {shelves} shelves each; both must finish.', text: 'It has been eating. We respect that.' },
  ph_5: { name: 'Full Moon', rule: '{shelves} shelves, {customs} customs at once: Winterland and Hand Luggage.', text: 'Everybody is awake. Nobody knows why.' },
  ph_6: { name: 'Leaning Moon', rule: '{shelves} shelves, {cards} card, at most {posts} posts. The Lean starts only after {mods.max.leanAfter|s} of a loop.', text: 'Ironic. We noticed.' },
  ph_7: { name: 'Last Quarter', rule: 'Studio Flat; each floor goes on to loop {loops}, one more top item each time.', text: 'We remember the quarters. Coffee table, mostly.' },
  ph_8: { name: 'Dark Moon', rule: '{shelves} shelves, {cards} cards and one law, all your choice.', text: 'It thinks we cannot see it.' },
  tl_keys: { name: 'Keys', rule: 'Every Keys node goes dark, except the permanent ones.', text: 'The human has a set. Somewhere.' },
  tl_souvenirs: { name: 'Souvenirs', rule: 'No souvenir works any more.', text: 'Back on the shelf. For once, gently.' },
  tl_instincts: { name: 'Instincts', rule: 'No Instinct works any more.', text: 'We will have to think. Later.' },
  tl_landmarks: { name: 'Landmarks', rule: 'No landmark works any more.', text: 'The town can sleep now.' },
  tl_stamps: { name: 'Stamps', rule: 'No stamp works any more.', text: 'The Moon does not check passports.' },
  tl_quirks: { name: 'Quirks', rule: 'No quirk works any more.', text: 'Best behaviour. It is only for tonight.' },
  tl_stars: { name: 'Moonlight stars', rule: 'No Moonlight star works any more.', text: 'It gets darker. We see fine.' },
  tl_autos: { name: 'Conditions', rule: 'Auto-Stock and Auto-Sweep work with their default settings only.', text: 'By paw, more or less.' },

  // ---------------------------------------------------------------- first words of house 1 (GDD 19)
  ba_push: { name: 'Push', rule: 'Each push earns Smithereens; the cat goes on by itself.', text: 'It was near the edge anyway.' },
  ba_stock: { name: 'Stock', rule: 'More items on a shelf push more.', text: 'The human puts new ones out. Every time.' },
  ba_shove: { name: 'Shove', rule: 'Stronger the more items stand on its shelf.', text: 'Slowly, with eye contact.' },
  ba_post: { name: 'Posts', rule: 'A cat works on a shelf; one cat per shelf.', text: 'It is a job. There are no hours.' },
  ba_product: { name: 'Every Shelf Counts', rule: 'Shelves multiply each other.', text: 'One mug, and the table is twice the table.' },
  ba_panel: { name: 'Why This Number', rule: 'Tap a number to see what it is made of.', text: 'Mostly gravity.' },
  ba_topplecard: { name: 'Topple Card', rule: 'Fill the order of the top shelf and the furniture falls.', text: 'The reward is more furniture.' },
  ba_max: { name: 'Buy Max', rule: 'Buys as many items as you can pay for.', text: 'All of it. Up there. Thank you.' },
  ba_zoom: { name: 'Zoomies', rule: 'They charge with time and pay for Sweeps.', text: 'Three in the morning, at any hour.' },
  ba_sweep: { name: 'Sweep', rule: 'Clears a shelf; its rubble keeps pushing until the Topple.', text: 'One long, satisfying arm.' },
  ba_topple: { name: 'Topple', rule: 'Everything falls: one more shelf, a stronger push, and a Habit.', text: 'The wall was load-bearing. Was.' },
  ba_nap: { name: 'Nap', rule: 'Charges Zoomies, best on a shelf with few items.', text: 'Working from home.' },
  ba_van: { name: 'The Van', rule: 'The items of the top shelf are delivered one at a time.', text: 'Between eight and six, they said.' },
  ba_stare: { name: 'Stare', rule: 'Makes the neighbours stronger.', text: 'They can feel it.' },
  ba_knead: { name: 'Knead', rule: 'Grows step by step while left alone; restarts when swept or moved.', text: 'Do not interrupt an artist.' },
  ba_lean: { name: 'The Lean', rule: 'When a loop takes too long, push doubles again and again.', text: 'Everyone leans on the shelf. It gives in.' },
  ba_advice: { name: 'Ask the Professor', rule: 'He tries many plans and shows the best three.', text: 'His fee is your chair.' },

  // ---------------------------------------------------------------- systems (GDD 20)
  sy_shelves: { name: 'Shelves and Stock', rule: 'Items push, and shelves multiply each other.', text: 'Everything is on a shelf. For now.' },
  sy_topple: { name: 'Topple, Sweep and Habits', rule: 'Fill the top shelf, take everything down, learn something.', text: 'Education, basically.' },
  sy_houses: { name: 'Move House', rule: 'Each house has a trait of its own and pays Keys.', text: 'The old one had nothing left standing.' },
  sy_packing: { name: 'Packing', rule: 'After the first top item a Sweep also packs a box: the next loop starts with some of that rubble.', text: 'Label: misc. All of them.' },
  sy_dares: { name: 'Dares', rule: 'Small houses with one restriction; the first win pays {BALANCE.keys.dare} Key, and an automation or Treats.', text: 'Somebody said we could not.' },
  sy_stars: { name: 'House stars', rule: 'Finish, finish in time, and meet the condition of the trait.', text: 'We would have done it for nothing.' },
  sy_replays: { name: 'Rematch and Stroll', rule: 'Play finished houses again: weighed anew for stars, or with all your strength for fun.', text: 'They have put everything back. Sweet.' },
  sy_souvenirs: { name: 'Souvenirs', rule: 'Each mastered major leaves one; wear as many as you can carry.', text: 'Carried home in the mouth.' },
  sy_litter: { name: 'New Litter', rule: 'A new street and a new Instinct; Keys start again from the key ring.', text: 'The elders watch from the fence. Nodding.' },
  sy_address: { name: 'Old Address', rule: 'Every new run opens with your last house for a warm-up; it pays {HOUSE_MODES.oldAddress.pays.treat} Treat.', text: 'We still have the key.' },
  sy_corner: { name: 'Corner Houses', rule: 'The last house of a street has two majors and is taller.', text: 'Two streets can hear it fall.' },
  sy_sill: { name: 'Windowsill', rule: 'Cats that are not working watch birds and gain levels.', text: 'Advanced birds. There is an exam.' },
  sy_calls: { name: 'Quick Calls', rule: 'Short jobs by hand; each pays a Treat, which doubles the speed of one household for a while.', text: 'Somebody has a vase. Urgent.' },
  sy_town: { name: 'Town Meeting', rule: 'Each run is a district with its own bylaw, and a second household helps.', text: 'All in favour. All asleep.' },
  sy_upstairs: { name: 'Upstairs', rule: 'Houses have {RUNS.district.0.floors} floors: after the last shelf start again above, with the same Habits.', text: 'There was more house. There was always more.' },
  sy_towers: { name: 'Towers', rule: 'One side household builds all night and needs no attention.', text: 'Good night. Do not mind the noise.' },
  sy_levels: { name: 'Landmark levels', rule: 'Each finished Tower raises one landmark by a level.', text: 'Higher. That was the whole meeting.' },
  sy_house3: { name: 'Third household', rule: 'One more household takes jobs in your town.', text: 'They were already living there.' },
  sy_table: { name: 'Drafting Table', rule: 'Lay trait cards on the table and build that house yourself.', text: 'The pencils rolled off first.' },
  sy_world: { name: 'Grand Tour', rule: 'Each run is a country with its own custom; choose the luggage before you leave.', text: 'Other people have shelves too.' },
  sy_luggage: { name: 'Worn luggage', rule: '{BALANCE.postcardsPerPage} postcards make a page, and a page makes one souvenir lighter.', text: 'Nicely broken in.' },
  sy_stampuse: { name: 'Stamps', rule: 'Each country leaves a small version of its custom, everywhere.', text: 'Ink on the paw. Paw on the sofa.' },
  sy_ticket: { name: 'Combined Tickets', rule: 'Two countries in one trip, with both customs at once.', text: 'Cheaper. That should have warned us.' },
  sy_eclipse: { name: 'Eclipse', rule: 'One law holds in every house, and a new shelf opens in the sky.', text: 'Somebody is standing in the light. Us.' },
  sy_lamps: { name: 'Lamplighting', rule: 'Commissions relight one landmark or stamp each; an Eclipse ends only when its lamps are lit.', text: 'Dark was fine. This is prettier.' },
  sy_log: { name: 'Night Log', rule: 'The first house of each major under each law pushes {BALANCE.extra.night|pct} more, for good.', text: 'Entry one: dark. Entry two: still dark.' },
  sy_stars2: { name: 'Moonlight stars', rule: 'Moonlight buys permanent stars; in the end you can have them all.', text: 'The order is up to you. Allegedly.' },
  sy_exams: { name: 'Exams', rule: 'Build a hard house from your own cards; more cards pay more Moonlight.', text: 'We set the questions. Still hard.' },
  sy_lawcards: { name: 'Law Cards', rule: 'A law whose Boon you own can be laid as a card; it counts as two.', text: 'We have read the small print. Chewed it.' },
  sy_moon: { name: 'New Moon', rule: `${upper(inWords(Object.keys(CONTENT.PHASES).length))} phases; before each one you put a tool away for good.`, text: 'Less to carry. It is a long climb.' },
  sy_finale: { name: 'The Last Push', rule: 'One coffee table, no tools, all shelves up to the Moon.', text: 'It was always a bit close to the edge.' },

  // ---------------------------------------------------------------- scenes (GDD 23)
  sc_1: { name: 'The coffee table', text: 'A coffee table, one cat, the Moon in the window.' },
  sc_2: { name: 'The living room', text: 'The living room.' },
  sc_3: { name: 'The wall', text: 'A whole wall of furniture.' },
  sc_4: { name: 'The attic', text: 'The attic, roof beams.' },
  sc_5: { name: 'The house', text: 'The house from outside, one lit window.' },
  sc_6: { name: 'The street', text: 'A street, four lit houses.' },
  sc_7: { name: 'Dusk', text: 'The street at dusk, kittens on the fence.' },
  sc_8: { name: 'Rooftops', text: 'Rooftops, washing lines, chimney smoke.' },
  sc_9: { name: 'The town', text: 'The town map, unlit.' },
  sc_10: { name: 'The first streets', text: 'The first streets of a town, lamps, a clock tower.' },
  sc_11: { name: 'The night train', text: 'A night train, the town behind.' },
  sc_12: { name: 'The coast', text: 'A coast from the air, a passport on the seat.' },
  sc_13: { name: 'Darkness', text: 'Darkness; the Moon behind the Earth; one window lit.' },
  sc_14: { name: 'Orbit', text: 'A satellite, a very small town far below.' },
  sc_15: { name: 'The Moon', text: 'The Moon, close, with a rim like a saucer.' },
  sc_16: { name: 'The coffee table, again', text: 'The coffee table again; the Moon on it.' },

  // ---------------------------------------------------------------- achievements (GDD 24)
  ac_1: { name: 'First, a saucer', rule: 'Push {need.1} item.' },
  ac_2: { name: 'Gravity works', rule: 'Topple for the first time.' },
  ac_3: { name: 'Again', rule: 'Topple {need.1} times.' },
  ac_4: { name: 'House trained', rule: 'Finish house one.' },
  ac_5: { name: 'House trained, quickly', rule: 'Finish house one in under {limit} minutes. A Rematch counts.' },
  ac_6: { name: 'Clean sweep', rule: 'Sweep {need.1} times.' },
  ac_7: { name: 'Spring cleaning', rule: 'Sweep {need.1} times.' },
  ac_8: { name: 'Minimalist', rule: 'Sweep {need.1} times.' },
  ac_9: { name: 'Nothing on the shelf', rule: 'Sweep every shelf below the top in one loop.' },
  ac_10: { name: 'Patient paws', rule: 'Finish a loop without a Sweep in a house of {limit} or more shelves.' },
  ac_11: { name: 'A hundred at once', rule: 'Own {need.1} items on one shelf.' },
  ac_12: { name: 'Clutter', rule: 'Own {need.1} items at once.' },
  ac_13: { name: 'Warehouse', rule: 'Own {need.1} items at once.' },
  ac_14: { name: 'Biscuits', rule: 'Have a Knead at step {need.1}.' },
  ac_15: { name: 'Bakery hours', rule: 'Have {need.1} Kneads at the cap together.' },
  ac_16: { name: 'Stare down', rule: 'Put a Shove cat between two Stares.' },
  ac_17: { name: 'Everybody asleep', rule: 'Keep all posts on Nap for {need.1} seconds.' },
  ac_18: { name: 'Eye contact', rule: 'Keep all posts on Stare for {need.1} seconds.' },
  ac_19: { name: 'Heavy paw', rule: 'Reach a Shove effect of ×{need.1}.' },
  ac_20: { name: 'Full basket', rule: 'Keep a full Zoomies bank for {need.1|sec}.' },
  ac_21: { name: 'Neighbours', rule: 'Fill {need.1} lots.' },
  ac_22: { name: 'Full street', rule: 'Fill {need.1} lots.' },
  ac_23: { name: 'Variety', rule: 'Have {need.1} different majors on one street.' },
  ac_24: { name: 'One of each', rule: 'Finish a house with each of the {need.1} majors.' },
  ac_25: { name: 'Three stars', rule: 'Finish a house with three stars.' },
  ac_26: { name: 'Constellation', rule: 'Have {need.1} stars on the star sheet.' },
  ac_27: { name: 'Milky Way', rule: 'Have {need.1} stars on the star sheet.' },
  ac_28: { name: 'Perfect street', rule: 'Have three stars on every lot of one street. Rematches count.' },
  ac_29: { name: 'Dare taker', rule: 'Win your first Dare.' },
  ac_30: { name: 'Dare devil', rule: 'Win {need.1} Dares.' },
  ac_31: { name: 'No dare left', rule: 'Win all {need.1} Dares.' },
  ac_32: { name: 'Keyring', rule: 'Have {need.1} Keys spent at once.' },
  ac_33: { name: 'Locksmith', rule: 'Own a whole exclusive branch.' },
  ac_34: { name: 'Undecided', rule: 'Take your Keys back {need.1} times.' },
  ac_35: { name: 'New Litter', rule: 'Start your first New Litter.' },
  ac_36: { name: 'Nine siblings', rule: 'Live with {need.1} cats.' },
  ac_37: { name: 'Full house', rule: 'Live with {need.1} cats.' },
  ac_38: { name: 'Instinctive', rule: 'Use {need.1} different Instincts.' },
  ac_39: { name: 'Every instinct', rule: 'Use all {need.1} Instincts.' },
  ac_40: { name: 'Bird watcher', rule: 'Gain the first cat level.' },
  ac_41: { name: 'Ornithologist', rule: 'Have {need.1} cat levels.' },
  ac_42: { name: 'Knows every bird', rule: 'Have {need.1} cat levels.' },
  ac_43: { name: 'Quirky', rule: 'Have {need.1} quirks.' },
  ac_44: { name: 'Good neighbour', rule: 'Answer {need.1} Quick Calls.' },
  ac_45: { name: 'On speed dial', rule: 'Answer {need.1} Quick Calls.' },
  ac_46: { name: 'Town Meeting', rule: 'Found your first district.' },
  ac_47: { name: 'Urban planner', rule: 'Have {need.1} landmarks touching their favourites on the map.' },
  ac_48: { name: 'City that sleeps', rule: 'Finish all {need.1} districts.' },
  ac_49: { name: 'Night porter', rule: 'Finish your first Tower.' },
  ac_50: { name: 'Skyline', rule: 'Finish {need.1} Towers.' },
  ac_51: { name: 'Landmark', rule: 'Raise a landmark to level {need.1}.' },
  ac_52: { name: 'Old friends', rule: 'Collect {need.1} favours.' },
  ac_53: { name: 'Drafted', rule: 'Finish a house you designed yourself.' },
  ac_54: { name: 'Passport', rule: 'Get your first stamp.' },
  ac_55: { name: 'Well travelled', rule: 'Get all {need.1} stamps.' },
  ac_56: { name: 'Two birds', rule: 'Finish a Combined Ticket.' },
  ac_57: { name: 'Album', rule: 'Collect {need.1} postcards.' },
  ac_58: { name: 'Light packer', rule: 'Finish a country with {limit} empty posts.' },
  ac_59: { name: 'Lights out', rule: 'Start your first Eclipse.' },
  ac_60: { name: 'Loophole', rule: 'Finish a house under each of the {need.1} laws.' },
  ac_61: { name: 'Lawless', rule: 'Own {need.1} Boons.' },
  ac_62: { name: 'Examiner', rule: 'Pass an exam with {limit} cards.' },
  ac_63: { name: 'Head examiner', rule: 'Pass an exam with {limit} cards and three stars.' },
  ac_64: { name: 'Lamplighter', rule: 'Relight all {need.1} landmarks.' },
  ac_65: { name: 'Astronomer', rule: 'Buy all {need.1} Moonlight stars.' },
  ac_66: { name: 'Pen pal', rule: 'Collect {need.1} letters.' },
  ac_67: { name: 'Half Moon', rule: 'Finish {need.1} phases.' },
  ac_68: { name: 'Bare paws', rule: 'Finish a phase with {limit} tools put away.' },
  ac_69: { name: 'The Last Push', rule: 'Push the Moon.' },
  ac_70: { name: 'Put it back', rule: 'Start again after the Moon.' },
  ac_71: { name: 'Overnight success', rule: 'Have a Tower finish while you are away.' },
  ac_72: { name: 'Did nothing, as planned', rule: 'Have Autopilot finish {need.1} Rematches in a row.' },
};

// ---------------------------------------------------------------- album (GDD 25)
const FAVOURS = [
  'Mrs Pell wants her chimney looked at. It was looked at.', 'The baker had too many plates.', 'A piano, second floor, unloved.',
  'The postman dropped nothing today. Help him.', 'Number 12 collects bells. Collected.', 'A chess game nobody was winning.',
  'The twins built a tower of blocks. Rivals.', 'The florist asked for less vase.', 'A model ship reached the floor.',
  'The tailor lost a button. Found forty.', 'The clockmaker would like it to be later.', 'Somebody alphabetised the spices.',
  'A trophy for second place.', 'The librarian looked away on purpose.', 'A very expensive egg.', 'The mayor has a snow globe. Had.',
  'Jam, eleven jars, one shelf.', 'The dentist keeps teeth. Kept.', 'A ladder that needed company.', 'The optician sees it coming.',
  'Wedding china, twice.', 'The night guard was asleep. Respect.', 'A cactus. Lesson learned.', 'Forty-one spoons, one evening.',
  'The aquarium was already empty. Officially.', 'A typewriter, letter by letter.', 'The butcher left a stool out. An invitation.',
  'A birthday cake, two floors.', 'The architect wants to see it from below.', 'One perfect pyramid of oranges.',
  'The school bell, for silence.', 'The town map itself. Folded, then flat.',
  'The new district has new shelves. Rude not to.', 'A choir of glasses. One low note.', 'The plumber keeps spare taps. Kept.',
  'Somebody ironed everything. We sat on it.', 'A globe. Practice.', 'The cinema had one tall screen.',
  'The tram driver waved us through the shop.', 'Last house in town. They left the door open.',
];
const POSTCARDS = [
  'Snow is a tablecloth. Pulled it.', "Icicles: nature's shelf edge.", 'The sled went first.', 'The ferry has railings. For now.',
  'Gulls are loud Rival Toms.', 'Pushed a buoy. It came back. Unsettling.', 'They weighed us at the gate. Insulting.',
  'One bag each. We are the bag.', 'Duty free means free to push.', 'Said meow. It agreed.', 'The valley returned my vase in pieces.',
  'Quiet here if you stop. We did not.', 'Round and round and off.', 'The horse did not blink. Hired.', 'Dizzy is just Zoomies sideways.',
  'Nothing here is tall. We persevere.', 'You can see the edge from here. Lovely.', 'Six shelves. Enough for anyone.',
  'Walked. Sat. Walked. Pushed a milestone.', 'The road provides. The road had crockery.', 'Blisters: none. Beans: many.',
  'This cup is 900 years old. Was.', 'Two museums in one house. Two exits.', 'The guide said please. We said no.',
  'Snowman: standing item. Swept.', 'The ferry cat outranks everyone.', 'They stamped my paw. I stamped the desk.',
  'Shouted at the cliff. It started it.', 'Rode backwards. Saw where I had been. Fine.', 'The horizon is one long shelf.',
  'Kilometre 40. Still no edge.', 'A fountain older than furniture.',
];
const LETTERS = [
  'Rope one. The Moon has not noticed.', 'It noticed.', 'It is heavier on Thursdays.', 'The rope smells of tuna. Morale is high.',
  'From here the town is a saucer.', 'Someone waved. We pushed the wave.', 'The Moon hums. Dumpling hums back.', 'Half the rope is Noodle.',
  'We have found the edge. It is round.', 'The Professor says it is mostly cheese. Peer review pending.', 'Tank leaned. It moved.',
  'Put it back? No.', 'The tide came in to watch.', 'The human is holding a ladder. Nobody asked.',
  'Boo pulled too. Officially, nobody did.', 'The knot is a cat.', 'Duchess supervises the rope.', 'Three ropes hum the same note.',
  'We are on the news. Asleep, but on.', 'The Moon left a ring on the sky. Coaster next time.', 'It smells of old fireworks up here.',
  'Mittens tied a bow. It holds.', 'A comet went past. We let it. Busy.', 'Clouds are not load-bearing. Noted.',
  'The far side is where the lost socks are.', 'We counted the ropes. Then we slept on the count.', 'An owl asked for a permit. We showed it the Moon.',
  'Down there, every light is on for us. Or for breakfast.', 'It leaned back. Rude.',
  'One more rope. Then no more ropes.',
  'The rope is shorter. The Moon is not smaller.', 'Paws only from here.',
];
const FRAMES = [
  'The Tower, before.', 'The Tower, after.', 'The view from the top. Blurred. Tail.', 'A brick we liked.', 'Everyone asleep on the scaffolding.',
  'The crane driver. He blinked first.', 'Sunrise. Nobody saw it. Here it is.', 'The last window. It was the last window.',
  'Tank, holding up the lift.', 'A very long way down. Measured.', 'The human, waving. We think waving.', 'An empty frame. The picture fell.',
];
const album = (prefix: string, title: string, lines: string[]) => lines.forEach((text, i) => { RAW[`${prefix}_${i + 1}`] = { name: `${title} ${i + 1}`, text }; });
album('fv', 'Favour', FAVOURS);
album('pc', 'Postcard', POSTCARDS);
album('lt', 'Letter', LETTERS);
album('fr', 'Frame', FRAMES);

/** House names: "The" + A + B + C (GDD 7.4). Offer.name holds the three indices. */
export const HOUSE_WORDS: [string[], string[], string[]] = [
  ['Crooked', 'Quiet', 'Narrow', 'Draughty', 'Polite', 'Leaning', 'Velvet', 'Borrowed', 'Sleepy', 'Upper', 'Tilted', 'Honest'],
  ['Kettle', 'Teapot', 'Button', 'Sardine', 'Thimble', 'Umbrella', 'Biscuit', 'Lantern', 'Pigeon', 'Cushion', 'Marble', 'Whisker'],
  ['House', 'Cottage', 'Lodge', 'Villa', 'Corner', 'Hall', 'Rooms', 'Manor'],
];
export const houseName = ([a, b, c]: readonly [number, number, number]): string =>
  `The ${HOUSE_WORDS[0][a]} ${HOUSE_WORDS[1][b]} ${HOUSE_WORDS[2][c]}`;

// ---------------------------------------------------------------- filling in the numbers
const { SOURCES, CATS, QUIRKS, SHELVES, AUTOS, ACHIEVEMENTS } = CONTENT;
const ROWS: Record<string, unknown> = {
  ...SOURCES, ...CATS, ...QUIRKS, ...AUTOS, ...ACHIEVEMENTS, ...Object.fromEntries(SHELVES.map((d, i) => [`sh_${i + 1}`, d])),
};

/** 0.30000000000000004 -> "0.3", 2500 -> "2,500" */
const num = (v: number) => {
  const x = Number(v.toPrecision(6));
  return Math.abs(x) >= 1000 ? x.toLocaleString('en-US') : String(x);
};
export const time = (sec: number) => (sec >= 600 ? `${num(Math.round(sec / 60))} min` : sec >= 120 ? `${num(Math.round(sec / 6) / 10)} min` : `${num(Math.round(sec))} s`);

/** BASE_STATS.stare: how much one Stare adds to the exponent of a neighbour. Texts do not load the engine; a test compares them. */
export const STARE = 0.5;
/** BASE_STATS.leanAfter, s: when the Lean starts. Tested like STARE. */
export const LEAN = 420;
const three = (v: number) => num(Number(v.toPrecision(v < 100 ? 2 : 3)));
const became = (power: number) => `×10 becomes ×${three(10 ** power)}`;

const FORMATS: Record<string, (v: number, pace: number) => string> = {
  '': num,
  pct: (v) => `${num(v * 100)}%`,
  more: (v) => `${num((v - 1) * 100)}%`,
  less: (v) => `${num((1 - v) * 100)}%`,
  abs: (v) => num(Math.abs(v)),
  first: (v) => became((SHELVES[0]!.s + v) / SHELVES[0]!.s),
  fifth: (v) => became((SHELVES[4]!.s + v) / SHELVES[4]!.s),
  pow: became,
  plus: (v) => became(1 + v),
  box: (v) => `of ×100 they keep ×${three(100 ** v)}`,
  share0: (v) => `×${three(100 ** v)}`,
  stare: (v) => `×10 counts ×${three(10 ** (1 + STARE + v))} instead of ×${three(10 ** (1 + STARE))}`,
  leaves: (v) => `×10 leaves ×${three(10 ** v)}`,
  share: (v) => `×${three(100 ** v)} where a full one leaves ×100`,
  s: (v, pace) => time(v * pace),
  sec: time,
  lean: (v, pace) => `${time(v * pace)} of a loop instead of ${time(LEAN * pace)}`,
};

/** An unknown path or format stays visible as {path} and fails the tests. */
function fill(text: string, row: unknown, pace: number): string {
  return text.replace(/\{([\w.]+)(?:\|(\w+))?\}/g, (all, path: string, format = '') => {
    const steps = path.split('.');
    let v: unknown = steps[0]! in CONTENT ? CONTENT : row;
    for (const step of steps) v = (v as Record<string, unknown> | undefined)?.[step];
    if (Array.isArray(v)) v = v.length;
    if (typeof v === 'string' && /^[A-Z]+:\d+$/.test(v)) v = Number(v.split(':')[1]); // a Cond like 'M:76' shows its number
    const f = FORMATS[format];
    return typeof v === 'number' && f ? f(v, pace) : all;
  });
}

/** The sentence of an id for a house with this Pace: "every 45 s" becomes "every 2.1 min" in a slow one. */
export function ruleAt(id: string, pace = 1): string {
  return fill(RAW[id]?.rule ?? '', ROWS[id], pace);
}
/** The third star of a major. */
export const starRule = (id: string): string => fill(RAW[id]?.star ?? '', ROWS[id], 1);

/** Sentences with braces, for the tests. */
export const RAW_TEXT: Readonly<Record<string, Entry>> = RAW;

/** Ready to show, numbers filled in for Pace 1. */
export const CONTENT_TEXT: Record<string, Entry> = Object.fromEntries(Object.entries(RAW).map(([id, e]) => [
  id, { ...e, ...(e.rule ? { rule: ruleAt(id) } : {}), ...(e.star ? { star: starRule(id) } : {}) },
]));

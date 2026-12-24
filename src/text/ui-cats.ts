// A cat arrives: the words of the card, of the shadow before it, and of the names. Tone: GDD 26, dry and on the cat's side.
// {he} {him} {his} and {He} {His} come from HE below, {cat} is the name the player sees.
import type { CatId } from '../engine/types.ts';

const HE: CatId[] = ['cat_professor', 'cat_dumpling', 'cat_biscuit', 'cat_tank', 'cat_socks', 'cat_captain'];
/** He or she, for sentences with holes. */
export const wordsFor = (cat: CatId): Record<'he' | 'him' | 'his' | 'He' | 'His', string> =>
  (HE.includes(cat) ? { he: 'he', him: 'him', his: 'his', He: 'He', His: 'His' } : { he: 'she', him: 'her', his: 'her', He: 'She', His: 'Her' });

export const UI_CATS_TEXT: Record<string, string> = {
  // the loop before
  'watch.topple': 'Somebody is watching. Topple to let {him} in.',
  'watch.house': 'Somebody is waiting outside. Finish this house to meet {him}.',

  // the card
  'arrive.label': '{cat} has moved in',
  'arrive.kicker': 'Somebody moved in',
  'arrive.good': 'Good at:',
  'arrive.job': '{His} first job',
  'arrive.bare': 'Counted with {n} items a shelf.',
  'arrive.sits': '{He} has chosen a place already: {job}.',
  'arrive.later': 'Later',
  'arrive.laterNote': 'You can always change it under Cats.',
  'arrive.hello': 'Make room for {him}',
  'job.at': '{posture} on the {shelf}',
  'job.push': 'Push {x}',
  'job.beside': 'Beside {cat}, push {x}',
  'job.knead': 'Push {now}, later {x}',
  'job.nap': 'Zoomies charge {x} as fast',
  'job.napPush': 'Push {push}, Zoomies {x} as fast',

  // names
  'name.label': 'Name',
  'name.note': 'You can change the name.',
  'name.change': 'Change the name of {cat}',
  'name.save': 'Keep this name',

  // what each posture is for
  'good.shove': 'Pushes harder with every item on {his} shelf.',
  'good.knead': 'Grows stronger step by step while {his} shelf is left alone.',
  'good.stare': 'Makes the cats beside {him} stronger.',
  'good.nap': 'Charges Zoomies while {he} sleeps.',
  // and what those are good at who have no posture of their own
  'good.cat_duchess': 'a shelf of her own',
  'good.cat_tank': 'full shelves',
  'good.cat_moonpie': 'the top of the house',
  'good.cat_mittens': 'Sweeps',
  'good.cat_boo': 'difficult houses',
  'good.cat_ditto': 'whatever is needed',

  // two lines about each of them
  'who.cat_professor': 'He has read every book in this house by sitting on it.|Pushing is for others. He looks at them until it is done properly.',
  'who.cat_dumpling': 'He came to see the sofa and was asleep before he saw it.|He wakes up for dinner and for things that fall off a table.',
  'who.cat_biscuit': 'He followed you home and has been kneading the doormat since.|Give him a shelf and some peace, and he forgets the time.',
  'who.cat_noodle': 'Her front end arrived this morning, the rest at noon.|She can look round a corner and keep her seat.',
  'who.cat_duchess': 'She has inspected the house and will allow it.|She takes the shelf with nobody beside it. It was hers anyway.',
  'who.cat_tank': 'The stairs announced him.|He believes he is a small cat. Nobody has found the right moment.',
  'who.cat_socks': 'He has moved house more often than most boxes.|Sweep his shelf and he goes on almost where he was.',
  'who.cat_moonpie': 'She sits at the highest window and will not say what she is counting.|The nearer the ceiling, the better her mood.',
  'who.cat_olive': 'She is small enough to lose and heavy enough to notice.|What she has kneaded stays kneaded.',
  'who.cat_captain': 'He salutes the kettle. The kettle has not complained.|He pushes as if his shelf were a deck higher.',
  'who.cat_mittens': 'She has more toes than she needs and a plan for each.|Where she has been, the shelf is empty and the floor is not.',
  'who.cat_boo': 'The cushion is warm. Nobody has been sitting there.|House rules do not apply to her. It is unclear whom to tell.',
  'who.cat_ditto': 'She looks like somebody you know. It depends on the day.|She does what the cat below her does, and looks surprised.',

  // after a house: who comes next
  'nextCat': 'Next cat',
  'nextCat.houses': '{cat}: {n} houses to go',
  'nextCat.house': '{cat}: one house to go',
  'nextCat.run': '{cat}: comes with {run}',
  'nextCat.light': '{cat}: {n} Moonlight to go',
};

// Plugs the outer screens into the shell: five tabs, the slots of the House tab, and the sheets that open from anywhere.
import { computed } from '@preact/signals';
import { LATE_PICTURES } from '../../art/index.tsx';
import { ahead } from '../../chunk.ts';
import { t } from '../../text/index.ts';
import { counter, seen } from '../bridge.ts';
import { fillSlot, registerTab, waits } from '../registry.ts';
import { TICK } from './badge.ts';
import { Book } from './Book.tsx';
import { Cats } from './Cats.tsx';
import { CaughtUpLine, CaughtUpReport, CaughtUpSheet } from './CaughtUp.tsx';
import { Recorder } from './ending.ts';
import { Finale } from './Finale.tsx';
import { HouseEnd, NextHouse } from './HouseEnd.tsx';
import { HouseholdSheet } from './Household.tsx';
import { HouseLine, ThisHouse } from './HouseTools.tsx';
import { Keys } from './Keys.tsx';
import { MapTab } from './Map.tsx';
import { RunSheet } from './RunStart.tsx';
import { Missing } from './Missing.tsx';
import { Street } from './Street.tsx';
import { TableSheet } from './Table.tsx';
import { waiting, WhatNext } from './WhatNext.tsx';
import { beat } from './read.ts';
import './meta.css';

registerTab({ id: 'street', order: 20, label: 'tab.street', icon: 'street', shown: () => seen('sy_houses'), soon: () => (counter('T') >= 5 ? t('soonStreet') : null), badge: () => TICK.street(), screen: Street });
registerTab({ id: 'keys', order: 30, label: 'tab.keys', icon: 'key', shown: () => seen('sy_houses'), badge: () => TICK.keys(), screen: Keys });
registerTab({ id: 'cats', order: 40, label: 'cats', icon: 'cat', shown: () => counter('L') >= 2 || seen('sy_sill'), badge: () => TICK.cats(), screen: Cats });
registerTab({ id: 'map', order: 50, label: 'tab.map', icon: 'town', shown: () => seen('sy_town'), soon: () => (counter('L') >= 4 ? t('soonMap') : null), badge: () => TICK.map(), screen: MapTab });
registerTab({ id: 'book', order: 60, label: 'tab.book', icon: 'card', shown: () => seen('sy_houses'), screen: Book });

const count = computed(() => { beat.value; return waiting(); });
waits.value = () => count.value;

fillSlot('houseEnd', HouseEnd);
fillSlot('houseDone', CaughtUpLine);
fillSlot('houseDone', NextHouse);
fillSlot('houseHead', CaughtUpLine);
fillSlot('houseHead', HouseLine);
fillSlot('welcome', CaughtUpReport);
fillSlot('aside', WhatNext);
fillSlot('asideEnd', ThisHouse);
fillSlot('overlay', Recorder);
fillSlot('overlay', RunSheet);
fillSlot('overlay', TableSheet);
fillSlot('overlay', HouseholdSheet);
fillSlot('overlay', CaughtUpSheet);
fillSlot('overlay', Finale);
fillSlot('overlay', () => <Missing />);

ahead(LATE_PICTURES);

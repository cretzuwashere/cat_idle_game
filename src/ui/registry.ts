// How other packages plug into the shell without editing it.
//
//   src/ui/meta/index.ts(x) is loaded by main.tsx if it exists. In it:
//
//     registerTab({ id: 'street', order: 20, icon: 'street', label: 'tab.street', shown: () => seen('sy_houses'), screen: Street });
//     fillSlot('houseDone', NextHouse);
//
// Tabs appear with their system. `soon` draws the one silhouette of the next system (GDD 20): the first tab in order
// that is not shown yet and answers a text there.
import { signal } from '@preact/signals';
import type { ComponentType } from 'preact';
import type { Game } from '../engine/index.ts';
import type { IconId } from './shell/Icon.tsx';

export interface TabDef {
  id: string;
  order: number; // House 10, Street 20, Keys 30, Cats 40, Town 50, Tour 60, Sky 70, Moon 80
  label: string; // text key
  icon: IconId | ComponentType;
  /** asked ten times a second: keep it cheap */
  shown(g: Game): boolean;
  /** what brings it, one line; null = say nothing */
  soon?(g: Game): string | null;
  /** a number or a short mark on the tab: something waits there */
  badge?(g: Game): string | number | null;
  screen: ComponentType;
}

/**
 * Places inside W5 screens that other packages may fill:
 *   houseDone  the House tab while no house stands (offers, next run)
 *   houseEnd   lines on the card of a finished house (stars, Keys, strength line)
 *   houseHead  under the head of the running house (street progress, commission...)
 *   aside      one more panel in the side column of the House tab, and in the "More" sheet on a phone
 *   welcome    lines in the welcome-back report
 *   settings   rows at the end of the settings
 *   overlay    always mounted, above everything (finale, admin)
 */
export type SlotName = 'houseDone' | 'houseEnd' | 'houseHead' | 'aside' | 'welcome' | 'settings' | 'overlay';

export const tabs = signal<TabDef[]>([]);
export const slots = signal<Partial<Record<SlotName, ComponentType[]>>>({});
/** id of the tab on screen */
export const tab = signal('house');

export function registerTab(def: TabDef): void {
  tabs.value = [...tabs.value.filter((x) => x.id !== def.id), def].sort((a, b) => a.order - b.order);
}
export function fillSlot(name: SlotName, part: ComponentType): void {
  slots.value = { ...slots.value, [name]: [...(slots.value[name] ?? []), part] };
}
export const goTo = (id: string): void => { tab.value = id; };

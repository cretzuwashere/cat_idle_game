import { Guard } from './Guard.tsx';
import { slots, type SlotName } from '../registry.ts';

export function Slot({ name }: { name: SlotName }) {
  return <>{slots.value[name]?.map((Part, i) => <Guard key={i}><Part /></Guard>)}</>;
}
export const filled = (name: SlotName): boolean => !!slots.value[name]?.length;

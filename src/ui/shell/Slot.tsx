import { slots, type SlotName } from '../registry.ts';

export function Slot({ name }: { name: SlotName }) {
  return <>{slots.value[name]?.map((Part, i) => <Part key={i} />)}</>;
}
export const filled = (name: SlotName): boolean => !!slots.value[name]?.length;

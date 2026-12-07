import { PacksHome } from '@/features/pack-opening/packs-home';

export default function PacksTab() {
  // No Skia canvas here (the pack is a still picture), so the tab stays
  // mounted like Binder and Breed, and switching to it is instant.
  return <PacksHome />;
}

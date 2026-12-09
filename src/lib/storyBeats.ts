import type { PhoneRecord } from '../data/schema';
import { isDriverTool } from './glossary';

export interface StoryBeat {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  driversByPhone?: Array<{ model: string; drivers: string[] }>;
}

export function buildStoryBeats(phones: PhoneRecord[]): StoryBeat[] {
  const driversByPhone = phones.map((p) => ({
    model: p.model.replace(/^(Apple|Samsung)\s+/, ''),
    drivers: p.tools.required.filter(isDriverTool),
  }));

  return [
    {
      id: 'beat-hero',
      eyebrow: 'Refurbished Phone Check',
      title: 'Two phones, same budget. Compare what it takes to keep them running.',
      body: 'An overall repairability grade summarizes the whole device, while leaving out the exact tools, repair guide, and whether the maker lists replacement parts.',
    },
    {
      id: 'beat-opening',
      eyebrow: 'Inside the Enclosure',
      title: 'Opening the enclosure',
      body: 'Both models seal their internals behind adhesive glass. Battery guides begin by heating the back glass, prying it open, and disconnecting internal fasteners.',
    },
    {
      id: 'beat-tools',
      eyebrow: 'Fasteners & Drivers',
      title: 'Drivers named in each guide',
      body: 'A higher overall phone grade can still require manufacturer-specific drivers for a routine battery swap.',
      driversByPhone,
    },
    {
      id: 'beat-repair',
      eyebrow: 'Whole Phone vs. Battery',
      title: 'Restoring the enclosure',
      body: 'Glass can be replaced on its own. Battery wear comes with every rechargeable phone, so both the model-level grade and the battery-repair details matter.',
    },
    {
      id: 'beat-handoff',
      eyebrow: 'Full Evidence Table',
      title: 'Compare both models side by side',
      body: 'Inspect the overall repairability band, US manufacturer battery listing status, required tools, consumables, and linked iFixit sources below.',
    },
  ];
}

import type { WorkoutTemplate } from '../types';

const now = new Date().toISOString();

export const DEFAULT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-push',
    name: 'Push (Petto / Spalle / Tricipiti)',
    description: 'Spinta parte alta',
    createdAt: now,
    updatedAt: now,
    exercises: [
      { id: 'ex-1', name: 'Panca piana bilanciere', defaultSets: 4, targetReps: '6-8' },
      { id: 'ex-2', name: 'Panca inclinata manubri', defaultSets: 3, targetReps: '8-10' },
      { id: 'ex-3', name: 'Military press', defaultSets: 3, targetReps: '8-10' },
      { id: 'ex-4', name: 'Alzate laterali', defaultSets: 3, targetReps: '12-15' },
      { id: 'ex-5', name: 'Pushdown tricipiti corda', defaultSets: 3, targetReps: '10-12' },
    ],
  },
  {
    id: 'tpl-pull',
    name: 'Pull (Schiena / Bicipiti)',
    description: 'Tirata parte alta',
    createdAt: now,
    updatedAt: now,
    exercises: [
      { id: 'ex-6', name: 'Trazioni alla sbarra', defaultSets: 4, targetReps: '6-10' },
      { id: 'ex-7', name: 'Rematore bilanciere', defaultSets: 3, targetReps: '8-10' },
      { id: 'ex-8', name: 'Pulley basso', defaultSets: 3, targetReps: '10-12' },
      { id: 'ex-9', name: 'Face pull', defaultSets: 3, targetReps: '12-15' },
      { id: 'ex-10', name: 'Curl bilanciere EZ', defaultSets: 3, targetReps: '10-12' },
    ],
  },
  {
    id: 'tpl-legs',
    name: 'Legs (Gambe / Core)',
    description: 'Focus parte bassa',
    createdAt: now,
    updatedAt: now,
    exercises: [
      { id: 'ex-11', name: 'Squat bilanciere', defaultSets: 4, targetReps: '6-8' },
      { id: 'ex-12', name: 'Stacco rumeno', defaultSets: 3, targetReps: '8-10' },
      { id: 'ex-13', name: 'Leg press 45°', defaultSets: 3, targetReps: '10-12' },
      { id: 'ex-14', name: 'Leg curl sdraiato', defaultSets: 3, targetReps: '10-12' },
      { id: 'ex-15', name: 'Calf raise in piedi', defaultSets: 4, targetReps: '12-15' },
    ],
  },
  {
    id: 'tpl-fullbody',
    name: 'Full Body Rapida',
    description: 'Allenamento completo multiarticolare',
    createdAt: now,
    updatedAt: now,
    exercises: [
      { id: 'ex-16', name: 'Squat bilanciere', defaultSets: 3, targetReps: '8' },
      { id: 'ex-17', name: 'Panca piana bilanciere', defaultSets: 3, targetReps: '8' },
      { id: 'ex-18', name: 'Lat machine avanti', defaultSets: 3, targetReps: '10' },
      { id: 'ex-19', name: 'Shoulder press manubri', defaultSets: 3, targetReps: '10' },
      { id: 'ex-20', name: 'Plank', defaultSets: 3, targetReps: '45s' },
    ],
  },
];

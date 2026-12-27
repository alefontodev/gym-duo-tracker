export interface ExerciseSuggestion {
  name: string;
  group: string;
}

export const EXERCISE_SUGGESTIONS: ExerciseSuggestion[] = [
  // Petto
  { name: 'Panca piana bilanciere', group: 'Petto' },
  { name: 'Panca inclinata manubri', group: 'Petto' },
  { name: 'Panca piana manubri', group: 'Petto' },
  { name: 'Croci ai cavi', group: 'Petto' },
  { name: 'Chest press', group: 'Petto' },
  { name: 'Dips alle parallele', group: 'Petto' },
  { name: 'Piegamenti sulle braccia', group: 'Petto' },
  // Schiena
  { name: 'Trazioni alla sbarra', group: 'Schiena' },
  { name: 'Lat machine avanti', group: 'Schiena' },
  { name: 'Rematore bilanciere', group: 'Schiena' },
  { name: 'Rematore manubrio', group: 'Schiena' },
  { name: 'Pulley basso', group: 'Schiena' },
  { name: 'Face pull', group: 'Schiena' },
  { name: 'Stacco da terra', group: 'Schiena' },
  // Gambe
  { name: 'Squat bilanciere', group: 'Gambe' },
  { name: 'Leg press 45°', group: 'Gambe' },
  { name: 'Affondi bulgari', group: 'Gambe' },
  { name: 'Stacco rumeno', group: 'Gambe' },
  { name: 'Leg extension', group: 'Gambe' },
  { name: 'Leg curl sdraiato', group: 'Gambe' },
  { name: 'Hip thrust', group: 'Gambe' },
  { name: 'Calf raise in piedi', group: 'Gambe' },
  // Spalle
  { name: 'Military press', group: 'Spalle' },
  { name: 'Shoulder press manubri', group: 'Spalle' },
  { name: 'Alzate laterali', group: 'Spalle' },
  { name: 'Alzate posteriori', group: 'Spalle' },
  // Braccia
  { name: 'Curl bilanciere EZ', group: 'Braccia' },
  { name: 'Curl manubri alternato', group: 'Braccia' },
  { name: 'Hammer curl', group: 'Braccia' },
  { name: 'Pushdown tricipiti corda', group: 'Braccia' },
  { name: 'French press', group: 'Braccia' },
  // Core
  { name: 'Plank', group: 'Core' },
  { name: 'Crunch ai cavi', group: 'Core' },
  { name: 'Hanging leg raise', group: 'Core' },
];

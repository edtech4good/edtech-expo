import useDesign from './hooks/useDesign';

/**
 * The one switch for awards and certificates: the designs that have them.
 * Everything about them asks here (the two overview hooks, the check after a
 * practice or quiz result, the "Award earned" sheet and the two sections of
 * My progress). Taking a design out of this list turns all of it off for that
 * design: no request, no section, no sheet.
 */
export const RECOGNITION_DESIGNS: string[] = ['corporate', 'kids'];

export function showsRecognition(design: string): boolean {
  return RECOGNITION_DESIGNS.includes(design);
}

export function useRecognition(): boolean {
  return showsRecognition(useDesign().design);
}

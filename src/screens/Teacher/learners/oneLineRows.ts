/**
 * One line per learner: on a wide window while the system's text is under 1.5
 * times its usual size. Larger, a name would stand a few letters to a line, so
 * the phone's row is used.
 */
export const oneLineRows = (wide: boolean, fontScale = 1): boolean => wide && fontScale < 1.5;

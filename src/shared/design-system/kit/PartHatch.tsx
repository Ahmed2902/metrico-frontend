/** Stripes in the graph's own colour, for a day that is not complete. Put it in the graph's defs. */
export const PartHatch = ({ id, color }: { id: string; color: string }) => (
  <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill={color} fillOpacity="0.22" /><line x1="0" y1="0" x2="0" y2="6" stroke={color} strokeWidth="4" /></pattern>
);

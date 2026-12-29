export function SequenceMarkers() {
  return (
    <defs>
      <marker
        id="sequence-arrowhead"
        markerHeight="8"
        markerWidth="8"
        orient="auto-start-reverse"
        refX="7"
        refY="4"
        viewBox="0 0 8 8"
      >
        <path className="sequence-arrowhead" d="M 0 0 L 8 4 L 0 8 z" />
      </marker>
      <marker
        id="sequence-open-arrowhead"
        markerHeight="10"
        markerWidth="10"
        orient="auto-start-reverse"
        refX="8"
        refY="5"
        viewBox="0 0 10 10"
      >
        <path className="sequence-open-arrowhead" d="M 1 1 L 8 5 L 1 9" />
      </marker>
      <marker
        id="sequence-cross"
        markerHeight="10"
        markerWidth="10"
        orient="auto"
        refX="5"
        refY="5"
        viewBox="0 0 10 10"
      >
        <path className="sequence-cross-marker" d="M 2 2 L 8 8 M 8 2 L 2 8" />
      </marker>
    </defs>
  );
}

import "./scene-fallback.css";

/** Pure-CSS floodlit open pitch. Never throws, needs no JS, and doubles as
    the under-layer while the 3D scene boots — so the hero never looks empty. */
export default function SceneFallback() {
  return (
    <div className="scene-fallback" aria-hidden="true">
      <div className="sf-beam sf-beam--l" />
      <div className="sf-beam sf-beam--r" />
      <div className="sf-blob sf-blob--a" />
      <div className="sf-blob sf-blob--b" />
      <div className="sf-pitch" />
      <div className="sf-ring" />
    </div>
  );
}

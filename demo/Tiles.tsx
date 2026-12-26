import { type CSSProperties, useMemo, useRef, useState } from "react";
import { at, TILE_CATALOG, TILE_EXAMPLE_NOW, TILE_SIZES, TILE_TYPES, type TaskStatus, type TileContent, type TileSize, type TileType } from "../src/tiles/index.js";
import { TileFace, TileHost, TileView, useFlip, useLiveTiles } from "../src/react/tiles/index.js";

const query = new URLSearchParams(window.location.search);
const wanted = TILE_TYPES.find(type => type === query.get("type"));

/** Every tile type: its four sizes with what each one shows, and its full page. */
export function Tiles() {
  const [type, setType] = useState<TileType | "wall">(wanted ?? "wall");
  const [dark, setDark] = useState(query.get("theme") === "dark");
  const [content, setContent] = useState<Record<TileType, TileContent>>(() => Object.fromEntries(TILE_TYPES.map(name => [name, TILE_CATALOG[name].example])) as Record<TileType, TileContent>);
  const [sizes, setSizes] = useState<Record<TileType, TileSize>>(() => Object.fromEntries(TILE_TYPES.map(name => [name, TILE_CATALOG[name].startsAt])) as Record<TileType, TileSize>);
  const [view, setView] = useState(query.get("view") ?? undefined);
  const [playing, setPlaying] = useState(false);
  const wall = useRef<HTMLUListElement>(null);
  const now = useMemo(() => at(TILE_EXAMPLE_NOW), []);
  useLiveTiles(wall);
  useFlip(wall, JSON.stringify(sizes));
  const player = { playing, played: playing ? 0.35 : 0, onToggle: () => setPlaying(!playing) };
  const mark = (id: string, status: TaskStatus) => {
    if (type === "wall") return;
    const current = content[type];
    const next: TileContent = current.type === "tasks" ? { ...current, items: current.items.map(item => item.id === id ? { ...item, status } : item) }
      : current.type === "today" ? { ...current, tasks: current.tasks?.map(item => item.id === id ? { ...item, status } : item) } : current;
    setContent({ ...content, [type]: next });
  };
  const setDue = (id: string, due: string | null) => {
    const { tasks } = content;
    if (tasks.type === "tasks") setContent({ ...content, tasks: { ...tasks, items: tasks.items.map(({ due: _was, ...item }) => item.id === id && due ? { ...item, due } : item.id === id ? item : { ...item, ...(_was ? { due: _was } : {}) }) } });
  };
  const add = (title: string, due?: string) => {
    const { tasks } = content;
    if (tasks.type === "tasks") setContent({ ...content, tasks: { ...tasks, items: [...tasks.items, { id: `new-${tasks.items.length}`, title, status: "todo", ...(due ? { due } : {}) }] } });
  };
  return (
    <div data-theme={dark ? "dark" : "light"} className="demo-tiles">
      <nav aria-label="Tile types">
        {(["wall", ...TILE_TYPES] as const).map(name => <button key={name} type="button" aria-pressed={type === name} onClick={() => setType(name)}>{name === "wall" ? "All" : TILE_CATALOG[name].label}</button>)}
        <button type="button" aria-pressed={dark} onClick={() => setDark(!dark)}>Dark</button>
      </nav>
      <TileHost now={now}>
        {type === "wall" ? <div className="uc-wall-box">
          <ul className="uc-wall" ref={wall}>
            {TILE_TYPES.map(name => (
              <li key={name} className="uc-tile uc-tile-live" data-size={sizes[name]} data-tone={TILE_CATALOG[name].tone} data-flip={name}>
                <button type="button" className="uc-open" aria-label={`${TILE_CATALOG[name].label}, change size`} onClick={() => setSizes({ ...sizes, [name]: TILE_SIZES[(TILE_SIZES.indexOf(sizes[name]) + 1) % TILE_SIZES.length] ?? "medium" })} />
                <TileFace content={content[name]} size={sizes[name]} name={TILE_CATALOG[name].label} player={player} />
              </li>
            ))}
          </ul>
        </div> : <>
          <h1>{TILE_CATALOG[type].label}</h1>
          <p>{TILE_CATALOG[type].summary} {TILE_CATALOG[type].whenToUse}</p>
          <div className="demo-sizes">
            {TILE_SIZES.map(size => (
              <figure key={size} style={{ "--w": size === "small" ? 1 : size === "medium" ? 2 : 4, "--h": size === "small" ? 1 : size === "large" ? 4 : 2 } as CSSProperties}>
                <div className="uc-tile" data-size={size} data-tone={TILE_CATALOG[type].tone}><TileFace content={content[type]} size={size} name={TILE_CATALOG[type].label} player={player} /></div>
                <figcaption><b>{size}</b> {TILE_CATALOG[type].views[size]}</figcaption>
              </figure>
            ))}
          </div>
          <h2>Full page</h2>
          <p>{TILE_CATALOG[type].views.full}. On its back: {TILE_CATALOG[type].back.toLowerCase()}.</p>
          <TileView content={content[type]} onStatus={mark} onDue={setDue} onAdd={add} onOpen={() => undefined} onPick={() => undefined} view={view} onView={setView} />
        </>}
      </TileHost>
    </div>
  );
}

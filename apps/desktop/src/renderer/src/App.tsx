import { toolRegistry } from "./tools/registry";

export default function App() {
  const activeTool = toolRegistry[0];

  if (!activeTool) {
    return null;
  }

  const ToolComponent = activeTool.component;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <p>UTILIDADES</p>
          <span>Base desktop para ferramentas locais</span>
        </div>

        <nav className="tool-nav">
          {toolRegistry.map((tool) => (
            <button key={tool.id} type="button" className="tool-nav__item tool-nav__item--active">
              <strong>{tool.title}</strong>
              <span>{tool.description}</span>
            </button>
          ))}
        </nav>
      </aside>

      <section className="content">
        <ToolComponent toolId={activeTool.id} />
      </section>
    </main>
  );
}

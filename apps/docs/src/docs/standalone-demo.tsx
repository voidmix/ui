import { use } from "react";
import { exampleModules, resolveExport, type Entry } from "./entries";

async function loadDemo(entry: Entry) {
  const example = exampleModules[`../examples/${entry.slug}.tsx`];
  const [{ Demo }, component, commands] = await Promise.all([
    import("./demo"),
    example
      ? example().then((module) => module.default)
      : entry.load().then((module) => resolveExport(entry, module)),
    entry.section === "screens" ? import("./screen-commands") : undefined,
  ]);
  return { Demo, component, ScreenCommands: commands?.default };
}

type DemoModules = Awaited<ReturnType<typeof loadDemo>>;
type DemoResource = { pending: Promise<DemoModules>; modules?: DemoModules };
const resources = new Map<string, DemoResource>();

function getDemo(entry: Entry) {
  const cached = resources.get(entry.id);
  if (cached) return cached;

  const resource: DemoResource = {
    pending: loadDemo(entry).then((modules) => {
      resource.modules = modules;
      return modules;
    }),
  };
  resources.set(entry.id, resource);
  return resource;
}

export function preloadStandaloneDemo(entry: Entry) {
  return getDemo(entry).pending;
}

export function StandaloneDemo({ entry }: { entry: Entry }) {
  const resource = getDemo(entry);
  // The route loader resolves this before SSR. On a direct browser load, retain
  // the server DOM inside Suspense while React fetches the same modules.
  // On the client a suspended render must read the same thenable on retry.
  const { Demo, component, ScreenCommands } =
    typeof window === "undefined" && resource.modules ? resource.modules : use(resource.pending);
  return <Demo entry={entry} component={component} ScreenCommands={ScreenCommands} />;
}

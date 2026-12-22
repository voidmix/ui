// Follow static imports only. A shared chunk used exclusively by lazy features
// is not a dynamic entry itself, but still stays off the initial request path.
export function initialChunks(output) {
  const chunks = new Map(output.filter((f) => f.type === "chunk").map((f) => [f.fileName, f]));
  const initial = new Set([...chunks.values()].filter((chunk) => chunk.isEntry));
  for (const chunk of initial) {
    for (const name of chunk.imports) {
      const dependency = chunks.get(name);
      if (dependency) initial.add(dependency);
    }
  }
  return [...initial];
}

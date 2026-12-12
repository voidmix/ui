import { contracts } from "./component-contracts.ts";
const data = contracts(process.cwd());
if (process.argv.includes("--json")) console.log(JSON.stringify(data, null, 2));
else {
  const web = data.filter((item) => item.importPath.startsWith("@voidmix/ui/"));
  console.log(
    "State audit",
    web.length,
    "web components and blocks,",
    data.length - web.length,
    "native components,",
    data.filter((i) => i.state.resources.length).length,
    "using browser resources.",
  );
  for (const item of data)
    if (!Object.keys(item.props).length) throw Error("Missing props for " + item.importPath);
  for (const item of data)
    for (const resource of item.state.missing) {
      // These zero-delay jobs remove the click interceptor after a drag, even on unmount.
      if (
        resource === "setTimeout" &&
        ["customer-quotes", "partner-logo-strip"].includes(item.slug)
      )
        continue;
      console.error("Check cleanup", item.importPath, resource);
      process.exitCode = 1;
    }
}

import { resolve } from "node:path";
import { writeSourceBundles } from "../apps/docs/source-bundles.ts";
await writeSourceBundles(resolve("apps/docs"), resolve("dist/downloads"));
console.log(
  "Created settings, product page and Agent starters, blocks and screens in dist/downloads/",
);

import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript-api";
import { catalogExportName } from "./catalog-identity.ts";

const workflows = {
  chat: {
    components: ["quick-chat", "chat-composer"],
    steps: [
      "Choose QuickChat for contextual prompts or ChatComposer for a full-page conversation.",
      "Persist the message in onSend before clearing the draft.",
    ],
  },
  dashboard: {
    components: ["run-operations-panel", "tool-call-network"],
    steps: [
      "Pass a stable agent id and a fresh requestId per decision.",
      "Use the same run clock for the overview and tool timeline.",
    ],
  },
  approval: {
    components: ["approval-card", "run-review-queue"],
    steps: [
      "Use ApprovalCard for one decision or RunReviewQueue for multiple requests.",
      "Await the server decision and refresh status from the server.",
    ],
  },
  workspace: {
    components: ["quick-chat", "approval-card", "run-operations-panel"],
    steps: [
      "Create a request on send.",
      "Share requestId and pending state between the approval card and dashboard.",
      "Deduplicate mutations on the server and refresh both views after a decision.",
    ],
  },
};
function inspect(section: string, slug: string, text: string) {
  const file = ts.createSourceFile(slug + ".tsx", text, ts.ScriptTarget.Latest, true);
  const expected = catalogExportName(section, slug);
  const exported = file.statements.filter(
    (node) =>
      ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword),
  );
  const names = exported.flatMap((node) =>
    ts.isFunctionDeclaration(node) && node.name
      ? [node.name.text]
      : ts.isVariableStatement(node)
        ? node.declarationList.declarations.map((d) => d.name.getText(file))
        : [],
  );
  const name =
    names.find((n) => n.toLowerCase() === expected.toLowerCase()) ??
    names.find((n) => /^[A-Z]/.test(n)) ??
    expected;
  const props: Record<string, { type: string; optional: boolean; default?: string }> = {};
  const defaults: Record<string, string> = {};
  const calls = new Set<string>();
  const declarations = file.statements.filter(
    (node): node is ts.TypeAliasDeclaration | ts.InterfaceDeclaration =>
      ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node),
  );
  const visited = new Set<string>();
  function members(type: ts.Node) {
    if (ts.isTypeAliasDeclaration(type)) members(type.type);
    if (ts.isUnionTypeNode(type) || ts.isIntersectionTypeNode(type)) type.types.forEach(members);
    if (ts.isTypeReferenceNode(type)) {
      const ref = type.typeName.getText(file);
      const declaration = declarations.find((d) => d.name.text === ref);
      if (declaration && !visited.has(ref)) {
        visited.add(ref);
        members(declaration);
      }
    }
    if (ts.isInterfaceDeclaration(type) || ts.isTypeLiteralNode(type)) {
      for (const member of type.members)
        if (ts.isPropertySignature(member)) {
          const key = member.name.getText(file);
          props[key] = {
            type: member.type?.getText(file) ?? "unknown",
            optional: !!member.questionToken,
            default: defaults[key],
          };
        }
    }
  }
  function scan(node: ts.Node) {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const fn = node.expression.getText(file).split(".").at(-1)!;
      calls.add(fn);
      if (fn === "forEach" && node.arguments?.[0]) calls.add(node.arguments[0].getText(file));
    }
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
      const parameter = node.parameters[0];
      if (parameter && ts.isObjectBindingPattern(parameter.name)) {
        for (const field of parameter.name.elements)
          if (field.initializer)
            defaults[(field.propertyName ?? field.name).getText(file)] =
              field.initializer.getText(file);
      }
      if (parameter?.type) members(parameter.type);
    }
    ts.forEachChild(node, scan);
  }
  scan(file);
  const declaration = declarations.find((d) => d.name.text === name + "Props");
  if (declaration) members(declaration);
  const keys = Object.keys(props);
  const controls = keys.filter((key) =>
    keys.includes("default" + key[0].toUpperCase() + key.slice(1)),
  );
  const pairs = [
    ["setInterval", "clearInterval"],
    ["setTimeout", "clearTimeout"],
    ["requestAnimationFrame", "cancelAnimationFrame"],
    ["addEventListener", "removeEventListener"],
    ["ResizeObserver", "disconnect"],
    ["IntersectionObserver", "disconnect"],
  ];
  const resources = pairs.filter(([create]) => calls.has(create));
  const missing = resources.filter(([, cleanup]) => !calls.has(cleanup)).map(([create]) => create);
  const state = {
    hooks: [...calls]
      .filter((fn) =>
        /^use(State|Reducer|Schedule|Transaction|RequestActions|ControllableState|Effect|LayoutEffect)$/.test(
          fn,
        ),
      )
      .sort(),
    resources: resources.map(([kind]) => kind),
    missing,
  };
  return {
    name,
    slug,
    importPath:
      "@voidmix/" + (section === "native" ? "ui-native/components" : "ui/" + section) + "/" + slug,
    props,
    controls,
    events: keys.filter((key) => /^on[A-Z]/.test(key)),
    state,
  };
}

export function contracts(root: string) {
  return ["components", "blocks", "native"].flatMap((section) => {
    const dir = join(
      root,
      section === "native" ? "packages/ui-native/src/components" : "packages/ui/src/" + section,
    );
    return readdirSync(dir)
      .filter((file) => file.endsWith(".tsx"))
      .sort()
      .map((file) => {
        const source = readFileSync(join(dir, file), "utf8");
        const slug = file.slice(0, -4);
        const item = inspect(section, slug, source);
        if (!Object.keys(item.props).length) {
          for (const [, path] of source.matchAll(
            /export type\s*\{[^}]+Props[^}]*\}\s*from "(\.\.\/[^"]+)"/g,
          )) {
            const full = join(dir, path);
            const impl = readFileSync(full + (existsSync(full + ".tsx") ? ".tsx" : ".ts"), "utf8");
            return inspect(section, slug, source + "\n" + impl);
          }
        }
        return item;
      });
  });
}
export function writeContracts(root: string, output: string) {
  const data = contracts(root);
  mkdirSync(join(output, "native"), { recursive: true });
  for (const { state: _state, ...item } of data)
    writeFileSync(
      join(output, (item.importPath.includes("ui-native/") ? "native/" : "") + item.slug + ".json"),
      JSON.stringify(item),
    );
  const example = readFileSync(join(root, "examples/agent-workflows/src/workspace.tsx"), "utf8");
  for (const [scenario, plan] of Object.entries(workflows)) {
    const components = plan.components.map((slug) => {
      const item = data.find((item) => item.slug === slug);
      if (!item) throw Error("Unknown workflow component " + slug);
      return {
        name: item.name,
        importPath: item.importPath,
        events: item.events,
        controls: item.controls,
      };
    });
    writeFileSync(
      join(output, "workflow-" + scenario + ".json"),
      JSON.stringify({ scenario, components, steps: plan.steps, example }),
    );
  }
}

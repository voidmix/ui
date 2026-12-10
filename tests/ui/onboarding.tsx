import assert from "node:assert/strict";
import { renderToString } from "react-dom/server";
import { OnboardingProvider } from "@voidmix/ui";
import { AssistantSetupDomainsScreen } from "../../apps/docs/src/screens/assistant-setup-domains";
import { AssistantSetupBrandScreen } from "../../apps/docs/src/screens/assistant-setup-brand";
import { AssistantSetupBehaviorScreen } from "../../apps/docs/src/screens/assistant-setup-behavior";
import { AssistantSetupReviewScreen } from "../../apps/docs/src/screens/assistant-setup-review";
for (const Screen of [
  AssistantSetupDomainsScreen,
  AssistantSetupBrandScreen,
  AssistantSetupBehaviorScreen,
  AssistantSetupReviewScreen,
]) {
  const frame = renderToString(
    <OnboardingProvider
      product="Shared brand"
      email="shared@example.org"
      logo={<b>Mark</b>}
      layout="flat"
    >
      <OnboardingProvider email="nested@example.org">
        <Screen product="Local brand" />
      </OnboardingProvider>
    </OnboardingProvider>,
  );
  for (const text of [
    'aria-label="Local brand"',
    'data-layout="flat"',
    "nested@example.org",
    "<b>Mark</b>",
  ])
    assert.ok(frame.includes(text), text);
  assert.ok(renderToString(<Screen />).includes("alex@northwind.com"));
}

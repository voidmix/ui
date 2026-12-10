import { ModelUsageAnalyticsScreen } from "../screens/model-usage-analytics";
export default function Example() {
  return (
    <ModelUsageAnalyticsScreen
      onExport={() => console.log("Export requested")}
      onNavigate={(label: string) => console.log(label)}
    />
  );
}

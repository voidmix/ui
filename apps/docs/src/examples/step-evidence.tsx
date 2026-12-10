import { StepEvidenceScreen } from "../screens/step-evidence";
export default function Example() {
  return <StepEvidenceScreen onNavigate={(label: string) => console.log(label)} />;
}

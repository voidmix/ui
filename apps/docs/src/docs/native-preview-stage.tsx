import {
  VoidmixNativeProvider,
  type DensityMode,
  type HapticIntent,
  type ThemeMode,
  type VoidmixPalette,
} from "@voidmix/ui-native";
import { nativeExamples, type NativePreviewId } from "../native-examples";
import "./native-preview.css";

export interface NativePreviewStageProps {
  id: NativePreviewId;
  mode: ThemeMode;
  palette: VoidmixPalette;
  density: DensityMode;
  onHaptic: (intent: HapticIntent) => void;
}

export default function NativePreviewStage({
  id,
  mode,
  palette,
  density,
  onHaptic,
}: NativePreviewStageProps) {
  const Demo = nativeExamples[id];

  return (
    <div
      data-theme={mode}
      data-palette={palette === "default" ? undefined : palette}
      className="voidmix-native-stage relative min-h-[340px] w-full overflow-hidden p-4 text-left"
    >
      <VoidmixNativeProvider
        mode={mode}
        palette={palette}
        density={density}
        syncUniwind={false}
        onHaptic={onHaptic}
      >
        <Demo />
      </VoidmixNativeProvider>
    </div>
  );
}

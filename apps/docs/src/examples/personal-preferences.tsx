import { useTheme } from "@fumadocs/base-ui/provider/base";
import { PersonalPreferencesScreen } from "../screens/personal-preferences";

export default function Example() {
  const { theme, setTheme } = useTheme();
  const preference = theme === "dark" || theme === "light" ? theme : "system";

  return (
    <PersonalPreferencesScreen
      theme={preference}
      onSave={(next) => {
        if (next.theme !== preference) setTheme(next.theme);
      }}
    />
  );
}

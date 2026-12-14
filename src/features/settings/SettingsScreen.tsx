import { ScreenHeader } from "../../ui/index.ts";
import { BackupSection } from "../backup/BackupSection.tsx";
import { AboutSection } from "./AboutSection.tsx";
import { ProfileSection } from "./ProfileSection.tsx";
import { StorageSection } from "./StorageSection.tsx";
import { TrainingPrefsSection } from "./TrainingPrefsSection.tsx";
import { TrainingReminderSection } from "./TrainingReminderSection.tsx";
import "./Settings.css";

export function SettingsScreen() {
  return (
    <div className="screen-stack">
      <ScreenHeader title="Ajustes" back={{ href: "#/inicio", label: "Início" }} />
      <ProfileSection />
      <TrainingPrefsSection />
      <TrainingReminderSection />
      <BackupSection />
      <StorageSection />
      <AboutSection />
    </div>
  );
}

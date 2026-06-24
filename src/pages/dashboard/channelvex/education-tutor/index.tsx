// Default export is the new tabbed wrapper that hosts both Settings and
// Student Preferences (revised IA, 2026-05-03). The individual components
// remain importable directly for tests and the legacy /students redirect.
export { TutorPage as default } from './TutorPage';
export { TutorSettingsPage } from './TutorSettingsPage';
export { StudentPreferencesList } from './StudentPreferencesList';

const fs = require('fs');
const path = require('path');

// Read the App.tsx file
const appTsxPath = path.join(__dirname, 'apps', 'dashboard', 'src', 'App.tsx');
const content = fs.readFileSync(appTsxPath, 'utf-8');
const lines = content.split('\n');

// Extract imports from App.tsx (lines 1-66)
const importLines = lines.slice(0, 66);
const importBlock = importLines.join('\n');

// Panel definitions with their start lines
const panels = [
  { name: 'ProjectOverviewPanel', start: 3573 },
  { name: 'BeginnerLaunchPanel', start: 3820 },
  { name: 'ApiDocsPanel', start: 3925 },
  { name: 'ForgePanel', start: 4150 },
  { name: 'LaunchReadinessPanel', start: 6681 },
  { name: 'ProjectSettingsPanel', start: 6974 },
  { name: 'AiControlPanel', start: 7080 },
  { name: 'PlatformAccountPanel', start: 10352 },
  { name: 'PilotLeadsPanel', start: 10544 },
  { name: 'BillingPanel', start: 10935 },
  { name: 'BillingGoalPanel', start: 11269 },
  { name: 'OnboardingGuidePanel', start: 11601 },
  { name: 'ProjectPanel', start: 11799 },
  { name: 'ApiKeyPanel', start: 11867 },
  { name: 'AuthGoalPanel', start: 11933 },
  { name: 'DataGoalPanel', start: 12135 },
  { name: 'AuthPanel', start: 12404 },
  { name: 'DatabasePanel', start: 12645 },
  { name: 'StoragePanel', start: 12752 },
  { name: 'StorageGoalPanel', start: 12865 },
  { name: 'AiGoalPanel', start: 13149 },
  { name: 'AiPanel', start: 13437 },
];

// Calculate end lines for each panel
for (let i = 0; i < panels.length - 1; i++) {
  panels[i].end = panels[i + 1].start - 1;
}
panels[panels.length - 1].end = lines.length;

const panelsDir = path.join(__dirname, 'apps', 'dashboard', 'src', 'panels');

// Extract each panel to a file with imports and export
for (const panel of panels) {
  let panelLines = lines.slice(panel.start - 1, panel.end);

  // Add export keyword to the function definition
  panelLines[0] = panelLines[0].replace('function ' + panel.name, 'export function ' + panel.name);

  let panelContent = panelLines.join('\n');

  // Add imports at the top
  const panelWithImports = `${importBlock}\n\n${panelContent}`;

  const panelFilePath = path.join(panelsDir, `${panel.name}.tsx`);
  fs.writeFileSync(panelFilePath, panelWithImports, 'utf-8');
  console.log(`Extracted ${panel.name} to ${panelFilePath}`);
}

console.log('Done!');

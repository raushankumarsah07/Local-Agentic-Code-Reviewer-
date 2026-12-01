import React, { useState } from 'react';
import Sidebar from './components/layout/Sidebar';
import Topbar from './components/layout/Topbar';
import ProjectsList from './components/ProjectsList';
import UploadModal from './components/UploadModal';
import ProjectDashboard from './components/ProjectDashboard';
import SettingsView from './components/SettingsView';
import { useTheme } from './hooks/useTheme';

/**
 * Root Application Shell.
 * Coordinates global navigation (Sidebar + Topbar), theme state,
 * and active project context without altering backend API contracts.
 */
function App() {
  const { theme, setTheme, toggleTheme } = useTheme();

  // Top-level sections: 'projects' | 'upload' | 'dashboard' | 'graph' | 'findings' | 'chat' | 'docs' | 'settings'
  const [activeSection, setActiveSection] = useState('projects');
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [selectedProjectName, setSelectedProjectName] = useState(null);
  const [findingsCount, setFindingsCount] = useState(0);
  const [globalSearch, setGlobalSearch] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isProjectView = ['dashboard', 'graph', 'findings', 'chat', 'docs'].includes(activeSection);

  // When a user selects a project from the projects list
  const handleSelectProject = (projectOrId) => {
    const id =
      typeof projectOrId === 'object' && projectOrId !== null
        ? projectOrId.project_id || projectOrId.id
        : projectOrId;
    const name =
      typeof projectOrId === 'object' && projectOrId !== null
        ? projectOrId.name || id
        : id;
    setSelectedProjectId(id);
    setSelectedProjectName(name);
    setActiveSection('graph');
  };

  // When a ZIP archive is successfully uploaded and extracted
  const handleUploadSuccess = (uploadResult) => {
    setSelectedProjectId(uploadResult.project_id);
    setSelectedProjectName(uploadResult.project_name || uploadResult.project_id);
    setActiveSection('graph');
  };

  const handleSelectSection = (section) => {
    setActiveSection(section);
  };

  // Map sidebar section to ProjectDashboard sub-tab
  const dashboardTab =
    activeSection === 'dashboard' || activeSection === 'graph'
      ? 'graph'
      : activeSection;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans selection:bg-[var(--accent-soft)] selection:text-[var(--text-primary)]">
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        hasActiveProject={Boolean(selectedProjectId)}
        findingsCount={findingsCount}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <Topbar
          projectName={isProjectView ? selectedProjectName || selectedProjectId : null}
          globalSearch={globalSearch}
          onGlobalSearchChange={setGlobalSearch}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeSection === 'projects' && (
            <ProjectsList
              onSelectProject={handleSelectProject}
              onNavigateUpload={() => setActiveSection('upload')}
            />
          )}

          {activeSection === 'upload' && (
            <UploadModal
              onUploadSuccess={handleUploadSuccess}
              onCancel={() => setActiveSection('projects')}
            />
          )}

          {isProjectView && selectedProjectId && (
            <ProjectDashboard
              projectId={selectedProjectId}
              externalTab={dashboardTab}
              onTabChange={(tab) => setActiveSection(tab)}
              onProjectLoaded={(proj) => {
                if (proj?.name) setSelectedProjectName(proj.name);
              }}
              onFindingsCountChange={setFindingsCount}
              externalSearch={globalSearch}
              onBack={() => {
                setActiveSection('projects');
                setSelectedProjectId(null);
                setSelectedProjectName(null);
                setFindingsCount(0);
              }}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView theme={theme} onSetTheme={setTheme} />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;

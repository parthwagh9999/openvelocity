import React from 'react';
import {
  Bookmark,
  Bot,
  ChevronLeft,
  ChevronRight,
  Columns2,
  DatabaseZap,
  Download,
  FolderHeart,
  History,
  Home,
  Layers,
  LayoutDashboard,
  Puzzle,
  Settings,
  Sparkles
} from 'lucide-react';
import type { SidebarSection } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

const NAV_ITEMS: Array<{ id: SidebarSection; label: string; icon: React.ReactNode }> = [
  { id: 'home', label: 'Home', icon: <Home size={16} /> },
  { id: 'canvas', label: 'Canvas', icon: <LayoutDashboard size={16} /> },
  { id: 'workspaces', label: 'Workspaces', icon: <Layers size={16} /> },
  { id: 'bookmarks', label: 'Bookmarks', icon: <Bookmark size={16} /> },
  { id: 'collections', label: 'Collections', icon: <FolderHeart size={16} /> },
  { id: 'history', label: 'History', icon: <History size={16} /> },
  { id: 'downloads', label: 'Downloads', icon: <Download size={16} /> },
  { id: 'research', label: 'Research', icon: <Sparkles size={16} /> },
  { id: 'compare', label: 'Compare', icon: <Columns2 size={16} /> },
  { id: 'scraper', label: 'Scraper', icon: <DatabaseZap size={16} /> },
  { id: 'automations', label: 'Automations', icon: <Bot size={16} /> },
  { id: 'extensions', label: 'Extensions', icon: <Puzzle size={16} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={16} /> }
];

export const LeftSidebar: React.FC = () => {
  const { sidebarSection, sidebarCollapsed, setSidebarSection, toggleSidebar } = useAppStore();

  return (
    <aside
      className="flex shrink-0 flex-col border-r transition-all duration-150"
      style={{
        width: sidebarCollapsed ? 56 : 196,
        backgroundColor: 'var(--ov-bg-secondary)',
        borderColor: 'var(--ov-border-primary)',
        color: 'var(--ov-text-secondary)'
      }}
    >
      <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {NAV_ITEMS.map((item) => {
          const active = sidebarSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`nav-${item.id}`}
              title={item.label}
              onClick={() => setSidebarSection(item.id)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--ov-accent-secondary)' : 'transparent',
                color: active ? 'var(--ov-accent-primary)' : 'var(--ov-text-secondary)'
              }}
            >
              <span className="shrink-0">{item.icon}</span>
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </div>

      <div className="border-t p-2" style={{ borderColor: 'var(--ov-border-primary)' }}>
        <button
          type="button"
          onClick={toggleSidebar}
          title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          className="flex w-full items-center justify-center gap-2 rounded-lg py-1.5 text-xs hover:bg-white/10"
        >
          {sidebarCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          {!sidebarCollapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
};

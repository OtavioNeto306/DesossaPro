import React, { useState, useEffect } from 'react';
import { useTauri } from '../hooks';
import type { MenuItem, LicenseStatus } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ children, currentPage, onNavigate }) => {
  const { getLicenseStatus, checkFeatureEnabled } = useTauri();
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const menuItems: MenuItem[] = [
    { label: 'Dashboard', path: 'dashboard', icon: '📊' },
    { label: 'Importar XML', path: 'xml-import', icon: '📄', feature: 'xml_import' },
    { label: 'Estoque', path: 'estoque', icon: '📦' },
    { label: 'Desossa', path: 'desossa', icon: '🥩', feature: 'desossa' },
    { label: 'Relatórios', path: 'relatorios', icon: '📈', feature: 'relatorios' },
    { label: 'Licenciamento', path: 'licenciamento', icon: '🔑' },
  ];

  useEffect(() => {
    const loadLicenseStatus = async () => {
      try {
        const status = await getLicenseStatus();
        setLicenseStatus(status);
      } catch (error) {
        console.error('Erro ao carregar status da licença:', error);
      }
    };

    loadLicenseStatus();
  }, [getLicenseStatus]);

  const isFeatureEnabled = (feature?: string): boolean => {
    if (!feature) return true;
    return licenseStatus?.features_enabled?.includes(feature) || false;
  };

  const getStatusColor = (): string => {
    if (!licenseStatus) return 'text-gray-500';
    return licenseStatus.is_valid ? 'text-green-500' : 'text-red-500';
  };

  const getStatusText = (): string => {
    if (!licenseStatus) return 'Carregando...';
    return licenseStatus.is_valid ? 'Licença Ativa' : 'Licença Inválida';
  };

  return (
    <div className="min-h-screen bg-base-200">
      {/* Navbar */}
      <div className="navbar bg-base-100 shadow-lg">
        <div className="navbar-start">
          <button
            className="btn btn-ghost btn-circle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
        
        <div className="navbar-center">
          <h1 className="text-xl font-bold">DesossaPro</h1>
        </div>
        
        <div className="navbar-end">
          <div className={`text-sm ${getStatusColor()}`}>
            {getStatusText()}
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Sidebar */}
        <div className={`${sidebarOpen ? 'w-64' : 'w-0'} transition-all duration-300 overflow-hidden`}>
          <div className="bg-base-100 h-full shadow-lg">
            <div className="p-4">
              <nav className="space-y-2">
                {menuItems.map((item) => {
                  const enabled = isFeatureEnabled(item.feature);
                  return (
                    <button
                      key={item.path}
                      onClick={() => enabled && onNavigate(item.path)}
                      disabled={!enabled}
                      className={`
                        w-full text-left p-3 rounded-lg transition-colors flex items-center space-x-3
                        ${currentPage === item.path 
                          ? 'bg-primary text-primary-content' 
                          : enabled 
                            ? 'hover:bg-base-200' 
                            : 'opacity-50 cursor-not-allowed'
                        }
                      `}
                    >
                      <span className="text-lg">{item.icon}</span>
                      <span>{item.label}</span>
                      {!enabled && item.feature && (
                        <span className="text-xs bg-warning text-warning-content px-2 py-1 rounded">
                          Pro
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-6">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Layout;
import React, { useState } from 'react';
import Layout from './components/Layout';
import NotificationContainer from './components/NotificationContainer';
import Dashboard from './pages/Dashboard';
import XMLImport from './pages/XMLImport';
import Estoque from './pages/Estoque';
import LoadingSpinner from './components/LoadingSpinner';

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'xml-import':
        return <XMLImport />;
      case 'estoque':
        return <Estoque />;
      case 'desossa':
        return (
          <div className="text-center py-20">
            <h2 className="text-2xl font-bold mb-4">🥩 Módulo de Desossa</h2>
            <p className="text-base-content/70">Em desenvolvimento...</p>
          </div>
        );
      case 'relatorios':
        return (
          <div className="text-center py-20">
            <h2 className="text-2xl font-bold mb-4">📈 Relatórios</h2>
            <p className="text-base-content/70">Em desenvolvimento...</p>
          </div>
        );
      case 'licenciamento':
        return (
          <div className="text-center py-20">
            <h2 className="text-2xl font-bold mb-4">🔑 Licenciamento</h2>
            <p className="text-base-content/70">Em desenvolvimento...</p>
          </div>
        );
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="App">
      <Layout currentPage={currentPage} onNavigate={setCurrentPage}>
        {renderPage()}
      </Layout>
      <NotificationContainer />
    </div>
  );
}

export default App;

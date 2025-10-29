import React, { useState, useEffect } from 'react';
import { useTauri } from '../hooks';
import LoadingSpinner from '../components/LoadingSpinner';
import type { LicenseStatus, FeatureInfo, LicenseUsage } from '../types';

const Licenciamento: React.FC = () => {
  const { 
    getLicenseStatus, 
    activateLicense, 
    validateLicenseKey, 
    getAvailableFeatures,
    deactivateLicense,
    getLicenseUsage
  } = useTauri();

  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(null);
  const [features, setFeatures] = useState<FeatureInfo[]>([]);
  const [licenseKey, setLicenseKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | 'info'>('info');

  const loadLicenseData = async () => {
    setLoading(true);
    try {
      const [status, availableFeatures] = await Promise.all([
        getLicenseStatus(),
        getAvailableFeatures()
      ]);
      setLicenseStatus(status);
      setFeatures(availableFeatures);
    } catch (error) {
      console.error('Erro ao carregar dados da licença:', error);
      setMessage('Erro ao carregar dados da licença');
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLicenseData();
  }, []);

  const handleActivateLicense = async () => {
    if (!licenseKey.trim()) {
      setMessage('Por favor, insira uma chave de licença');
      setMessageType('error');
      return;
    }

    setLoading(true);
    try {
      // Primeiro valida a chave
      const isValid = await validateLicenseKey(licenseKey);
      if (!isValid) {
        setMessage('Chave de licença inválida');
        setMessageType('error');
        return;
      }

      // Ativa a licença
      const result = await activateLicense(licenseKey);
      setLicenseStatus(result);
      setMessage('Licença ativada com sucesso!');
      setMessageType('success');
      setLicenseKey('');
      
      // Recarrega os dados
      await loadLicenseData();
    } catch (error) {
      console.error('Erro ao ativar licença:', error);
      setMessage(`Erro ao ativar licença: ${error}`);
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeactivateLicense = async () => {
    if (!confirm('Tem certeza que deseja desativar a licença?')) {
      return;
    }

    setLoading(true);
    try {
      await deactivateLicense();
      setMessage('Licença desativada com sucesso');
      setMessageType('success');
      await loadLicenseData();
    } catch (error) {
      console.error('Erro ao desativar licença:', error);
      setMessage(`Erro ao desativar licença: ${error}`);
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = () => {
    if (!licenseStatus) return null;

    if (licenseStatus.is_expired) {
      return <span className="badge badge-error">Expirada</span>;
    }
    
    if (licenseStatus.is_valid) {
      return <span className="badge badge-success">Ativa</span>;
    }
    
    return <span className="badge badge-warning">Inválida</span>;
  };

  const getExpiryInfo = () => {
    if (!licenseStatus?.days_until_expiry) return null;

    const days = licenseStatus.days_until_expiry;
    if (days <= 0) return null;

    const color = days <= 7 ? 'text-error' : days <= 30 ? 'text-warning' : 'text-success';
    return (
      <p className={`text-sm ${color}`}>
        Expira em {days} dia{days !== 1 ? 's' : ''}
      </p>
    );
  };

  if (loading && !licenseStatus) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Licenciamento</h1>
        <button 
          onClick={loadLicenseData}
          className="btn btn-outline btn-sm"
          disabled={loading}
        >
          {loading ? <LoadingSpinner size="sm" /> : '🔄'} Atualizar
        </button>
      </div>

      {/* Mensagens */}
      {message && (
        <div className={`alert ${
          messageType === 'success' ? 'alert-success' : 
          messageType === 'error' ? 'alert-error' : 'alert-info'
        }`}>
          <span>{message}</span>
          <button 
            className="btn btn-sm btn-ghost"
            onClick={() => setMessage('')}
          >
            ✕
          </button>
        </div>
      )}

      {/* Status da Licença */}
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <h2 className="card-title">Status da Licença</h2>
          
          {licenseStatus ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="font-semibold">Status:</span>
                {getStatusBadge()}
              </div>
              
              {licenseStatus.company_name && (
                <div>
                  <span className="font-semibold">Empresa:</span> {licenseStatus.company_name}
                </div>
              )}
              
              <div>
                <span className="font-semibold">Máximo de usuários:</span> {licenseStatus.max_users}
              </div>
              
              {getExpiryInfo()}
              
              <div>
                <span className="font-semibold">Última validação:</span>{' '}
                {new Date(licenseStatus.last_validation).toLocaleString('pt-BR')}
              </div>

              {licenseStatus.is_valid && (
                <div className="card-actions justify-end">
                  <button 
                    onClick={handleDeactivateLicense}
                    className="btn btn-error btn-sm"
                    disabled={loading}
                  >
                    Desativar Licença
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-gray-500">Nenhuma licença ativa encontrada</p>
          )}
        </div>
      </div>

      {/* Ativação de Licença */}
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <h2 className="card-title">Ativar Nova Licença</h2>
          
          <div className="form-control">
            <label className="label">
              <span className="label-text">Chave de Licença</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className="input input-bordered flex-1"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                disabled={loading}
              />
              <button
                onClick={handleActivateLicense}
                className="btn btn-primary"
                disabled={loading || !licenseKey.trim()}
              >
                {loading ? <LoadingSpinner size="sm" /> : 'Ativar'}
              </button>
            </div>
            <label className="label">
              <span className="label-text-alt">
                Formato: XXXX-XXXX-XXXX-XXXX (16 caracteres alfanuméricos)
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Recursos Disponíveis */}
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <h2 className="card-title">Recursos Disponíveis</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {features.map((feature) => (
              <div 
                key={feature.name}
                className={`p-4 rounded-lg border-2 ${
                  feature.enabled 
                    ? 'border-success bg-success/10' 
                    : 'border-base-300 bg-base-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{feature.description}</h3>
                  <span className={`badge ${
                    feature.enabled ? 'badge-success' : 'badge-outline'
                  }`}>
                    {feature.enabled ? 'Habilitado' : 'Desabilitado'}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  ID: {feature.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Informações de Teste */}
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <h2 className="card-title">Informações para Teste</h2>
          
          <div className="space-y-2">
            <p><strong>Licença atual no .env:</strong> <code>dev_license_key_123456</code></p>
            <p><strong>Formato válido para teste:</strong> <code>ABCD-1234-EFGH-5678</code></p>
            <p><strong>API Base URL:</strong> <code>https://api.desossapro.com</code></p>
            <p className="text-sm text-gray-500">
              * Esta é uma licença de desenvolvimento. Em produção, use uma chave válida fornecida pelo sistema de licenciamento.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Licenciamento;
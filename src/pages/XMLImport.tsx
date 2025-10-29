import React, { useState } from 'react';
import { useTauri, useNotifications } from '../hooks';
import { formatCurrency, formatCNPJ, formatDate } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import type { XmlPreview, NfeEntrada } from '../types';

// Função para verificar se estamos no contexto Tauri
const isTauriContext = () => {
  return typeof window !== 'undefined' && window.__TAURI__;
};

const XMLImport: React.FC = () => {
  const { previewXmlFile, validateXmlFile, importXmlFile, loading } = useTauri();
  const { success: showSuccess, error: showError } = useNotifications();
  
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [preview, setPreview] = useState<XmlPreview | null>(null);
  const [isValid, setIsValid] = useState<boolean>(false);
  const [imported, setImported] = useState<NfeEntrada | null>(null);

  const handleFileSelect = async () => {
    try {
      let selected: string | null = null;

      if (isTauriContext()) {
        // Usar o plugin de diálogo do Tauri
        const { open } = await import('@tauri-apps/plugin-dialog');
        const result = await open({
          multiple: false,
          filters: [{
            name: 'XML Files',
            extensions: ['xml']
          }]
        });
        selected = result && typeof result === 'string' ? result : null;
      } else {
        // Simular seleção de arquivo no navegador
        selected = 'exemplo_nfe_123456.xml';
        showSuccess('Modo Demo', 'Arquivo XML de exemplo carregado para demonstração');
      }

      if (selected) {
        setSelectedFile(selected);
        setPreview(null);
        setIsValid(false);
        setImported(null);
        
        // Validar arquivo
        const valid = await validateXmlFile(selected);
        setIsValid(valid);
        
        if (valid) {
          // Gerar preview
          const previewData = await previewXmlFile(selected);
          setPreview(previewData);
          if (isTauriContext()) {
            showSuccess('Sucesso', 'Arquivo XML válido carregado');
          }
        } else {
          showError('Erro', 'Arquivo XML inválido ou não contém itens de carne');
        }
      }
    } catch (error) {
      showError('Erro', 'Falha ao carregar arquivo XML');
      console.error('Erro ao selecionar arquivo:', error);
    }
  };

  const handleImport = async () => {
    if (!selectedFile || !isValid) return;

    try {
      const result = await importXmlFile(selectedFile);
      setImported(result);
      showSuccess('Sucesso', 'NFe importada com sucesso!');
    } catch (error) {
      showError('Erro', 'Falha ao importar NFe');
      console.error('Erro ao importar:', error);
    }
  };

  const resetForm = () => {
    setSelectedFile('');
    setPreview(null);
    setIsValid(false);
    setImported(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">📄 Importar XML NFe</h1>
        {selectedFile && (
          <button onClick={resetForm} className="btn btn-outline btn-sm">
            Novo Arquivo
          </button>
        )}
      </div>

      {/* Informações sobre a funcionalidade */}
      <div className="alert alert-info">
        <div>
          <h3 className="font-bold">Como funciona a importação de XML NFe</h3>
          <div className="text-sm mt-2">
            <p>• <strong>Selecione um arquivo XML</strong> de Nota Fiscal Eletrônica (NFe) de entrada</p>
            <p>• <strong>Validação automática</strong> verifica se o XML contém itens de carne</p>
            <p>• <strong>Preview dos dados</strong> mostra informações da NFe antes da importação</p>
            <p>• <strong>Importação completa</strong> adiciona os itens ao estoque automaticamente</p>
            {!isTauriContext() && (
              <p className="text-warning mt-2">
                <strong>Modo Demo:</strong> No navegador, usamos dados de exemplo para demonstração
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Seleção de Arquivo */}
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <h2 className="card-title">Selecionar Arquivo XML</h2>
          
          <div className="form-control">
            <div className="flex items-center space-x-4">
              <button 
                onClick={handleFileSelect}
                className="btn btn-primary"
                disabled={loading}
              >
                📁 Selecionar Arquivo XML
              </button>
              
              {selectedFile && (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-base-content/70">
                    {selectedFile.split('\\').pop()}
                  </span>
                  {isValid ? (
                    <span className="badge badge-success">✅ Válido</span>
                  ) : (
                    <span className="badge badge-error">❌ Inválido</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Preview do XML */}
      {preview && (
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">📋 Preview da NFe</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <label className="label">
                    <span className="label-text font-semibold">Número NFe</span>
                  </label>
                  <p className="text-lg">{preview.numero_nfe}/{preview.serie}</p>
                </div>
                
                <div>
                  <label className="label">
                    <span className="label-text font-semibold">Data Emissão</span>
                  </label>
                  <p>{formatDate(preview.data_emissao)}</p>
                </div>
                
                <div>
                  <label className="label">
                    <span className="label-text font-semibold">Emitente</span>
                  </label>
                  <p>{preview.emitente}</p>
                </div>
                
                <div>
                  <label className="label">
                    <span className="label-text font-semibold">CNPJ</span>
                  </label>
                  <p>{formatCNPJ(preview.cnpj_emitente)}</p>
                </div>
              </div>
              
              <div className="space-y-3">
                <div>
                  <label className="label">
                    <span className="label-text font-semibold">Valor Total NFe</span>
                  </label>
                  <p className="text-lg font-bold">{formatCurrency(preview.valor_total)}</p>
                </div>
                
                <div>
                  <label className="label">
                    <span className="label-text font-semibold">Itens de Carne</span>
                  </label>
                  <p className="text-lg text-primary">{preview.itens_carne} itens</p>
                </div>
                
                <div>
                  <label className="label">
                    <span className="label-text font-semibold">Valor Carne</span>
                  </label>
                  <p className="text-lg font-bold text-primary">{formatCurrency(preview.valor_carne)}</p>
                </div>
              </div>
            </div>
            
            <div className="card-actions justify-end mt-6">
              <button 
                onClick={handleImport}
                className="btn btn-primary"
                disabled={loading || !isValid}
              >
                {loading ? <LoadingSpinner size="sm" text="" /> : '📥 Importar NFe'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resultado da Importação */}
      {imported && (
        <div className="card bg-base-100 shadow-xl border-2 border-success">
          <div className="card-body">
            <h2 className="card-title text-success">✅ NFe Importada com Sucesso!</h2>
            
            <div className="alert alert-success">
              <div>
                <h4 className="font-semibold">NFe #{imported.numero_nfe}/{imported.serie}</h4>
                <p>Valor: {formatCurrency(imported.valor_total)}</p>
                <p>Emitente: {imported.nome_emitente}</p>
                <p>Data: {formatDate(imported.data_emissao)}</p>
              </div>
            </div>
            
            <div className="text-sm text-base-content/70">
              <p>• NFe registrada no banco de dados</p>
              <p>• Itens de carne adicionados ao estoque de entrada</p>
              <p>• Movimentações de entrada registradas</p>
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {loading && <LoadingSpinner fullScreen text="Processando arquivo XML..." />}
    </div>
  );
};

export default XMLImport;
import React, { useState } from 'react';
import { useTauri, useNotifications } from '../hooks';
import { formatCurrency, formatCNPJ, formatDate, parseNFeXML, validateNFeXML } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import type { XmlPreview, ImportResult } from '../types';

// Função para verificar se estamos no contexto Tauri
const isTauriContext = () => {
  return typeof window !== 'undefined' && window.__TAURI__;
};

const XMLImport: React.FC = () => {
  const { previewXmlFile, validateXmlFile, importXmlFile, debugDatabaseCounts, loading } = useTauri();
  const { success: showSuccess, error: showError } = useNotifications();
  
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [preview, setPreview] = useState<XmlPreview | null>(null);
  const [isValid, setIsValid] = useState<boolean>(false);
  const [imported, setImported] = useState<ImportResult | null>(null);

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
        // Criar input de arquivo para o navegador
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.xml';
        input.style.display = 'none';
        
        return new Promise<void>((resolve) => {
           input.onchange = async (e) => {
             const file = (e.target as HTMLInputElement).files?.[0];
             if (file) {
               selected = file.name;
               setSelectedFile(selected);
               setPreview(null);
               setIsValid(false);
               setImported(null);
               
               showSuccess('Arquivo Selecionado', `${file.name} selecionado`);
               
               try {
                 // Validar arquivo XML real
                 const valid = await validateNFeXML(file);
                 setIsValid(valid);
                 
                 if (valid) {
                   // Gerar preview com dados reais do XML
                   const previewData = await parseNFeXML(file);
                   if (previewData) {
                     setPreview(previewData);
                     showSuccess('Sucesso', `XML válido! Encontrados ${previewData.itens_carne} itens de carne`);
                   } else {
                     setIsValid(false);
                     showError('Erro', 'Não foi possível processar o conteúdo do XML');
                   }
                 } else {
                   showError('Erro', 'Arquivo XML inválido ou não é uma NFe');
                 }
               } catch (error) {
                 console.error('Erro ao processar XML:', error);
                 setIsValid(false);
                 showError('Erro', 'Falha ao processar arquivo XML');
               }
             }
             document.body.removeChild(input);
             resolve();
           };
          
          input.oncancel = () => {
            document.body.removeChild(input);
            resolve();
          };
          
          document.body.appendChild(input);
          input.click();
        });
      }

      if (selected && isTauriContext()) {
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
          showSuccess('Sucesso', 'Arquivo XML válido carregado');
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

  const handleDebugDatabase = async () => {
    try {
      const result = await debugDatabaseCounts();
      alert(`Debug do Banco:\n\n${result}`);
    } catch (error) {
      console.error('Erro ao verificar banco:', error);
      alert('Erro ao verificar banco de dados');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">📄 Importar XML NFe</h1>
        <div className="flex items-center space-x-2">
          <button onClick={handleDebugDatabase} className="btn btn-info btn-sm">
            🔍 Debug DB
          </button>
          {selectedFile && (
            <button onClick={resetForm} className="btn btn-outline btn-sm">
              Novo Arquivo
            </button>
          )}
        </div>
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
                    📄 {selectedFile.split(/[\\\/]/).pop()}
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
                  <p>{preview.nome_emitente}</p>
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
            
            {/* Lista de Itens Encontrados */}
            {preview.itens && preview.itens.length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-semibold mb-3">📦 Itens Encontrados ({preview.total_itens} total)</h3>
                <div className="overflow-x-auto max-h-60">
                  <table className="table table-zebra table-sm">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Descrição</th>
                        <th>Qtd</th>
                        <th>Peso (kg)</th>
                        <th>Valor Unit.</th>
                        <th>Valor Total</th>
                        <th>Tipo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.itens.map((item, index) => {
                        const isCarne = item.descricao.toLowerCase().includes('carne') || 
                                       item.descricao.toLowerCase().includes('boi') || 
                                       item.descricao.toLowerCase().includes('bovino') || 
                                       item.descricao.toLowerCase().includes('suino') || 
                                       item.descricao.toLowerCase().includes('frango') || 
                                       item.descricao.toLowerCase().includes('ave') ||
                                       item.descricao.toLowerCase().includes('costela') ||
                                       item.descricao.toLowerCase().includes('alcatra') ||
                                       item.descricao.toLowerCase().includes('picanha') ||
                                       item.descricao.toLowerCase().includes('contrafile') ||
                                       item.descricao.toLowerCase().includes('file');
                        
                        return (
                          <tr key={index} className={isCarne ? 'bg-primary/10' : ''}>
                            <td className="font-mono text-xs">{item.codigo}</td>
                            <td className="max-w-xs truncate" title={item.descricao}>
                              {item.descricao}
                            </td>
                            <td>{item.quantidade.toFixed(2)}</td>
                            <td>{item.peso?.toFixed(2) || '-'}</td>
                            <td>{formatCurrency(item.valor_unitario)}</td>
                            <td>{formatCurrency(item.valor_total)}</td>
                            <td>
                              {isCarne ? (
                                <span className="badge badge-primary badge-sm">🥩 Carne</span>
                              ) : (
                                <span className="badge badge-ghost badge-sm">Outros</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                
                <div className="mt-3 text-sm text-base-content/70">
                  <p>💡 <strong>Itens de carne</strong> serão automaticamente adicionados ao estoque após a importação</p>
                  <p>📊 <strong>Peso total de carne:</strong> {preview.peso_total.toFixed(2)} kg</p>
                </div>
              </div>
            )}
            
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
            <h2 className="card-title text-success">
              {imported.success ? '✅ Importação Concluída!' : '❌ Erro na Importação'}
            </h2>
            
            <div className={`alert ${imported.success ? 'alert-success' : 'alert-error'}`}>
              <div>
                <h4 className="font-semibold">{imported.message}</h4>
                {imported.success && (
                  <div className="mt-2 space-y-1">
                    <p><strong>Itens importados:</strong> {imported.items_imported}</p>
                    <p><strong>Peso total:</strong> {imported.total_weight.toFixed(2)} kg</p>
                    <p><strong>Valor total:</strong> {formatCurrency(imported.total_value)}</p>
                  </div>
                )}
              </div>
            </div>
            
            {imported.success && (
              <div className="text-sm text-base-content/70">
                <p>• NFe registrada no banco de dados</p>
                <p>• Itens de carne adicionados ao estoque de entrada</p>
                <p>• Movimentações de entrada registradas</p>
                <p>• Estoque atualizado automaticamente</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {loading && <LoadingSpinner fullScreen text="Processando arquivo XML..." />}
    </div>
  );
};

export default XMLImport;
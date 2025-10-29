import React, { useState, useEffect } from 'react';
import { useTauri, useNotifications } from '../hooks';
import { formatCurrency, formatWeight, formatDateTime } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import type { EstoqueEntrada, DesossaResult, CorteGerado } from '../types';

const Desossa: React.FC = () => {
  const { invoke, simularDesossa, executarDesossa } = useTauri();
  const { addNotification } = useNotifications();

  // Estados principais
  const [loading, setLoading] = useState(false);
  const [estoqueEntrada, setEstoqueEntrada] = useState<EstoqueEntrada[]>([]);
  const [selectedEntrada, setSelectedEntrada] = useState<EstoqueEntrada | null>(null);
  const [quantidadeDesossa, setQuantidadeDesossa] = useState<number>(0);
  const [simulacaoResult, setSimulacaoResult] = useState<DesossaResult | null>(null);
  const [showSimulacao, setShowSimulacao] = useState(false);
  const [showConfirmacao, setShowConfirmacao] = useState(false);

  // Estados para filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTipo, setFilterTipo] = useState('');

  // Carrega dados iniciais
  useEffect(() => {
    loadEstoqueEntrada();
  }, []);

  const loadEstoqueEntrada = async () => {
    try {
      setLoading(true);
      const data = await invoke<EstoqueEntrada[]>('get_estoque_entrada');
      // Filtra apenas itens com quantidade disponível para desossa
      const disponivel = data.filter(item => item.quantidade_kg > 0);
      setEstoqueEntrada(disponivel);
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Erro',
        message: 'Erro ao carregar estoque de entrada'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSimularDesossa = async () => {
    if (!selectedEntrada || quantidadeDesossa <= 0) {
      addNotification({
        type: 'warning',
        title: 'Atenção',
        message: 'Selecione um item e informe a quantidade para desossa'
      });
      return;
    }

    if (quantidadeDesossa > selectedEntrada.quantidade_kg) {
      addNotification({
        type: 'error',
        title: 'Erro',
        message: 'Quantidade para desossa não pode ser maior que o disponível em estoque'
      });
      return;
    }

    try {
      setLoading(true);
      const resultado = await simularDesossa(
        selectedEntrada.tipo_peca || '',
        quantidadeDesossa,
        selectedEntrada.valor_unitario
      );
      
      setSimulacaoResult(resultado);
      setShowSimulacao(true);
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Erro',
        message: 'Erro ao simular desossa'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExecutarDesossa = async () => {
    if (!selectedEntrada || !simulacaoResult) return;

    try {
      setLoading(true);
      const resultado = await executarDesossa({
        entrada_id: selectedEntrada.id,
        quantidade_kg: quantidadeDesossa,
        tipo_peca: selectedEntrada.tipo_peca,
        valor_unitario: selectedEntrada.valor_unitario
      });

      addNotification({
        type: 'success',
        title: 'Sucesso',
        message: `Desossa executada com sucesso! ${simulacaoResult.cortes_gerados.length} cortes gerados.`
      });

      // Reset form
      setSelectedEntrada(null);
      setQuantidadeDesossa(0);
      setSimulacaoResult(null);
      setShowSimulacao(false);
      setShowConfirmacao(false);
      
      // Recarrega dados
      await loadEstoqueEntrada();
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Erro',
        message: 'Erro ao executar desossa'
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredEstoque = estoqueEntrada.filter(item => {
    const matchesSearch = item.tipo_peca?.toLowerCase().includes(searchTerm.toLowerCase()) || false;
    const matchesTipo = filterTipo === '' || item.tipo_peca === filterTipo;
    return matchesSearch && matchesTipo;
  });

  const tiposDisponiveis = [...new Set(estoqueEntrada.map(item => item.tipo_peca).filter(Boolean))];

  if (loading && estoqueEntrada.length === 0) {
    return <LoadingSpinner />;
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">🥩 Sistema de Desossa</h1>
          <p className="text-base-content/70 mt-1">
            Processamento de carnes e geração de cortes
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="card bg-base-100 shadow-sm">
        <div className="card-body">
          <h2 className="card-title text-lg">Filtros</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label">
                <span className="label-text">Buscar por tipo de peça</span>
              </label>
              <input
                type="text"
                placeholder="Digite para buscar..."
                className="input input-bordered"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="form-control">
              <label className="label">
                <span className="label-text">Filtrar por tipo</span>
              </label>
              <select
                className="select select-bordered"
                value={filterTipo}
                onChange={(e) => setFilterTipo(e.target.value)}
              >
                <option value="">Todos os tipos</option>
                {tiposDisponiveis.map(tipo => (
                  <option key={tipo} value={tipo}>{tipo}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Seleção de Item para Desossa */}
        <div className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Selecionar Item para Desossa</h2>
            
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>Tipo de Peça</th>
                    <th>Quantidade</th>
                    <th>Valor Unit.</th>
                    <th>Data Entrada</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEstoque.map((item) => (
                    <tr 
                      key={item.id}
                      className={selectedEntrada?.id === item.id ? 'bg-primary/10' : ''}
                    >
                      <td className="font-medium">{item.tipo_peca}</td>
                      <td>{formatWeight(item.quantidade_kg)}</td>
                      <td>{formatCurrency(item.valor_unitario)}</td>
                      <td>{formatDateTime(item.created_at)}</td>
                      <td>
                        <button
                          className={`btn btn-sm ${
                            selectedEntrada?.id === item.id 
                              ? 'btn-primary' 
                              : 'btn-outline btn-primary'
                          }`}
                          onClick={() => setSelectedEntrada(item)}
                        >
                          {selectedEntrada?.id === item.id ? 'Selecionado' : 'Selecionar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredEstoque.length === 0 && (
              <div className="text-center py-8 text-base-content/70">
                {estoqueEntrada.length === 0 
                  ? 'Nenhum item disponível para desossa'
                  : 'Nenhum item encontrado com os filtros aplicados'
                }
              </div>
            )}
          </div>
        </div>

        {/* Configuração da Desossa */}
        <div className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Configurar Desossa</h2>
            
            {selectedEntrada ? (
              <div className="space-y-4">
                <div className="alert alert-info">
                  <div>
                    <h3 className="font-bold">Item Selecionado</h3>
                    <p>{selectedEntrada.tipo_peca} - {formatWeight(selectedEntrada.quantidade_kg)} disponível</p>
                    <p>Valor unitário: {formatCurrency(selectedEntrada.valor_unitario)}</p>
                  </div>
                </div>

                <div className="form-control">
                  <label className="label">
                    <span className="label-text">Quantidade para Desossa (kg)</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max={selectedEntrada.quantidade_kg}
                    placeholder="0.0"
                    className="input input-bordered"
                    value={quantidadeDesossa || ''}
                    onChange={(e) => setQuantidadeDesossa(parseFloat(e.target.value) || 0)}
                  />
                  <label className="label">
                    <span className="label-text-alt">
                      Máximo: {formatWeight(selectedEntrada.quantidade_kg)}
                    </span>
                  </label>
                </div>

                <div className="flex gap-2">
                  <button
                    className="btn btn-outline btn-primary flex-1"
                    onClick={handleSimularDesossa}
                    disabled={loading || quantidadeDesossa <= 0}
                  >
                    {loading ? <LoadingSpinner /> : '🔍 Simular Desossa'}
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => setQuantidadeDesossa(selectedEntrada.quantidade_kg)}
                  >
                    Usar Tudo
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-base-content/70">
                Selecione um item da tabela ao lado para configurar a desossa
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Simulação */}
      {showSimulacao && simulacaoResult && (
        <div className="modal modal-open">
          <div className="modal-box max-w-4xl">
            <h3 className="font-bold text-lg mb-4">📊 Simulação de Desossa</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="stat bg-base-200 rounded-lg">
                <div className="stat-title">Quantidade Original</div>
                <div className="stat-value text-lg">{formatWeight(simulacaoResult.quantidade_original)}</div>
              </div>
              <div className="stat bg-base-200 rounded-lg">
                <div className="stat-title">Rendimento</div>
                <div className="stat-value text-lg">{simulacaoResult.rendimento_total.toFixed(1)}%</div>
              </div>
              <div className="stat bg-base-200 rounded-lg">
                <div className="stat-title">Perda Total</div>
                <div className="stat-value text-lg">{formatWeight(simulacaoResult.perda_total)}</div>
              </div>
            </div>

            <h4 className="font-bold mb-3">Cortes Gerados:</h4>
            <div className="overflow-x-auto mb-6">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>Corte</th>
                    <th>Quantidade</th>
                    <th>Rendimento</th>
                    <th>Valor Estimado</th>
                  </tr>
                </thead>
                <tbody>
                  {simulacaoResult.cortes_gerados.map((corte, index) => (
                    <tr key={index}>
                      <td className="font-medium">{corte.nome_corte}</td>
                      <td>{formatWeight(corte.quantidade_kg)}</td>
                      <td>{corte.percentual_rendimento.toFixed(1)}%</td>
                      <td>{formatCurrency(corte.valor_estimado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="modal-action">
              <button 
                className="btn btn-outline"
                onClick={() => setShowSimulacao(false)}
              >
                Cancelar
              </button>
              <button 
                className="btn btn-primary"
                onClick={() => {
                  setShowSimulacao(false);
                  setShowConfirmacao(true);
                }}
              >
                Executar Desossa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação */}
      {showConfirmacao && simulacaoResult && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg mb-4">⚠️ Confirmar Desossa</h3>
            
            <div className="alert alert-warning mb-4">
              <div>
                <h4 className="font-bold">Atenção!</h4>
                <p>Esta operação não pode ser desfeita. Confirma a execução da desossa?</p>
              </div>
            </div>

            <div className="space-y-2 mb-4">
              <p><strong>Item:</strong> {selectedEntrada?.tipo_peca}</p>
              <p><strong>Quantidade:</strong> {formatWeight(quantidadeDesossa)}</p>
              <p><strong>Cortes a gerar:</strong> {simulacaoResult.cortes_gerados.length}</p>
              <p><strong>Rendimento:</strong> {simulacaoResult.rendimento_total.toFixed(1)}%</p>
            </div>

            <div className="modal-action">
              <button 
                className="btn btn-outline"
                onClick={() => setShowConfirmacao(false)}
              >
                Cancelar
              </button>
              <button 
                className="btn btn-error"
                onClick={handleExecutarDesossa}
                disabled={loading}
              >
                {loading ? <LoadingSpinner /> : 'Confirmar Desossa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Desossa;
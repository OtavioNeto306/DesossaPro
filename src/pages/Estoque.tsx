import React, { useState, useEffect } from 'react';
import { useTauri, useNotifications } from '../hooks';
import { formatCurrency, formatWeight, formatDateTime } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import type { EstoqueEntrada, EstoqueCortes, Movimentacao, VendaForm, AjusteEstoqueForm } from '../types';

const Estoque: React.FC = () => {
  const {
    getEstoqueEntrada,
    getEstoqueCortes,
    getMovimentacoes,
    registrarVenda,
    ajustarEstoque,
    registrarPerdaEstoque,
    loading
  } = useTauri();
  const { success: showSuccess, error: showError } = useNotifications();

  const [activeTab, setActiveTab] = useState<'entrada' | 'cortes' | 'movimentacoes'>('entrada');
  const [estoqueEntrada, setEstoqueEntrada] = useState<EstoqueEntrada[]>([]);
  const [estoqueCortes, setEstoqueCortes] = useState<EstoqueCortes[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [showVendaModal, setShowVendaModal] = useState(false);
  const [showAjusteModal, setShowAjusteModal] = useState(false);
  const [showPerdaModal, setShowPerdaModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);

  // Estados para filtros e busca
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTipo, setFilterTipo] = useState('');
  const [filterDataInicio, setFilterDataInicio] = useState('');
  const [filterDataFim, setFilterDataFim] = useState('');
  const [sortBy, setSortBy] = useState<'data' | 'quantidade' | 'valor'>('data');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [vendaForm, setVendaForm] = useState<VendaForm>({
    tipo_item: 'entrada',
    item_id: 0,
    quantidade_kg: 0,
    preco_venda: 0,
    observacoes: ''
  });

  const [ajusteForm, setAjusteForm] = useState<AjusteEstoqueForm>({
    tipo_item: 'entrada',
    item_id: 0,
    nova_quantidade: 0,
    motivo: ''
  });

  const [perdaForm, setPerdaForm] = useState({
    tipo_item: 'entrada' as 'entrada' | 'corte',
    item_id: 0,
    quantidade_kg: 0,
    motivo: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [entrada, cortes, movs] = await Promise.all([
        getEstoqueEntrada(),
        getEstoqueCortes(),
        getMovimentacoes(50)
      ]);
      
      // Garantir que sempre temos arrays válidos
      setEstoqueEntrada(Array.isArray(entrada) ? entrada : []);
      setEstoqueCortes(Array.isArray(cortes) ? cortes : []);
      setMovimentacoes(Array.isArray(movs) ? movs : []);
    } catch (error) {
      showError('Erro', 'Falha ao carregar dados do estoque');
      console.error('Erro ao carregar estoque:', error);
      // Em caso de erro, definir arrays vazios
      setEstoqueEntrada([]);
      setEstoqueCortes([]);
      setMovimentacoes([]);
    }
  };

  const handleVenda = async () => {
    try {
      await registrarVenda(vendaForm);
      showSuccess('Sucesso', 'Venda registrada com sucesso!');
      setShowVendaModal(false);
      resetVendaForm();
      loadData();
    } catch (error) {
      showError('Erro', 'Falha ao registrar venda');
    }
  };

  const handleAjuste = async () => {
    try {
      await ajustarEstoque(ajusteForm);
      showSuccess('Sucesso', 'Estoque ajustado com sucesso!');
      setShowAjusteModal(false);
      resetAjusteForm();
      loadData();
    } catch (error) {
      showError('Erro', 'Falha ao ajustar estoque');
    }
  };

  const handlePerda = async () => {
    try {
      await registrarPerdaEstoque(
        perdaForm.tipo_item,
        perdaForm.item_id,
        perdaForm.quantidade_kg,
        perdaForm.motivo
      );
      showSuccess('Sucesso', 'Perda registrada com sucesso!');
      setShowPerdaModal(false);
      resetPerdaForm();
      loadData();
    } catch (error) {
      showError('Erro', 'Falha ao registrar perda');
    }
  };

  const resetVendaForm = () => {
    setVendaForm({
      tipo_item: 'entrada',
      item_id: 0,
      quantidade_kg: 0,
      preco_venda: 0,
      observacoes: ''
    });
  };

  const resetAjusteForm = () => {
    setAjusteForm({
      tipo_item: 'entrada',
      item_id: 0,
      nova_quantidade: 0,
      motivo: ''
    });
  };

  const resetPerdaForm = () => {
    setPerdaForm({
      tipo_item: 'entrada',
      item_id: 0,
      quantidade_kg: 0,
      motivo: ''
    });
  };

  const openVendaModal = (item: any, tipo: 'entrada' | 'corte') => {
    setSelectedItem(item);
    setVendaForm({
      ...vendaForm,
      tipo_item: tipo,
      item_id: item.id
    });
    setShowVendaModal(true);
  };

  const openAjusteModal = (item: any, tipo: 'entrada' | 'corte') => {
    setSelectedItem(item);
    setAjusteForm({
      ...ajusteForm,
      tipo_item: tipo,
      item_id: item.id,
      nova_quantidade: item.quantidade_kg
    });
    setShowAjusteModal(true);
  };

  const openPerdaModal = (item: any, tipo: 'entrada' | 'corte') => {
    setSelectedItem(item);
    setPerdaForm({
      ...perdaForm,
      tipo_item: tipo,
      item_id: item.id
    });
    setShowPerdaModal(true);
  };



  // Funções de filtro e ordenação
  const filterAndSortData = (data: any[], tipo: 'entrada' | 'cortes' | 'movimentacoes') => {
    // Verificação de segurança para garantir que data é um array
    if (!Array.isArray(data)) {
      return [];
    }
    
    let filtered = [...data];

    // Filtro por termo de busca
    if (searchTerm) {
      filtered = filtered.filter(item => {
        const searchFields = tipo === 'entrada' ? [item.tipo_peca] :
                           tipo === 'cortes' ? [item.tipo_corte] :
                           [item.item_tipo, item.tipo_movimentacao, item.observacoes];
        
        return searchFields.some(field => 
          field?.toLowerCase().includes(searchTerm.toLowerCase())
        );
      });
    }

    // Filtro por tipo
    if (filterTipo) {
      filtered = filtered.filter(item => {
        const tipoField = tipo === 'entrada' ? item.tipo_peca :
                         tipo === 'cortes' ? item.tipo_corte :
                         item.tipo_movimentacao;
        return tipoField?.toLowerCase().includes(filterTipo.toLowerCase());
      });
    }

    // Filtro por data
    if (filterDataInicio || filterDataFim) {
      filtered = filtered.filter(item => {
        const itemDate = new Date(item.created_at);
        const inicio = filterDataInicio ? new Date(filterDataInicio) : null;
        const fim = filterDataFim ? new Date(filterDataFim + 'T23:59:59') : null;
        
        return (!inicio || itemDate >= inicio) && (!fim || itemDate <= fim);
      });
    }

    // Ordenação
    filtered.sort((a, b) => {
      let aValue, bValue;
      
      switch (sortBy) {
        case 'data':
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
        case 'quantidade':
          aValue = a.quantidade_kg || 0;
          bValue = b.quantidade_kg || 0;
          break;
        case 'valor':
          aValue = a.valor_total || a.valor_unitario || 0;
          bValue = b.valor_total || b.valor_unitario || 0;
          break;
        default:
          return 0;
      }
      
      return sortOrder === 'asc' ? aValue - bValue : bValue - aValue;
    });

    return filtered;
  };

  const clearFilters = () => {
    setSearchTerm('');
    setFilterTipo('');
    setFilterDataInicio('');
    setFilterDataFim('');
    setSortBy('data');
    setSortOrder('desc');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">📦 Gestão de Estoque</h1>
        <button onClick={loadData} className="btn btn-outline btn-sm">
          🔄 Atualizar
        </button>
      </div>

      {/* Filtros e Busca */}
      <div className="card bg-base-100 shadow-lg">
        <div className="card-body p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Busca */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">🔍 Buscar</span>
              </label>
              <input
                type="text"
                placeholder="Digite para buscar..."
                className="input input-bordered input-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Filtro por Tipo */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">🏷️ Tipo</span>
              </label>
              <input
                type="text"
                placeholder="Filtrar por tipo..."
                className="input input-bordered input-sm"
                value={filterTipo}
                onChange={(e) => setFilterTipo(e.target.value)}
              />
            </div>

            {/* Data Início */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">📅 Data Início</span>
              </label>
              <input
                type="date"
                className="input input-bordered input-sm"
                value={filterDataInicio}
                onChange={(e) => setFilterDataInicio(e.target.value)}
              />
            </div>

            {/* Data Fim */}
            <div className="form-control">
              <label className="label">
                <span className="label-text">📅 Data Fim</span>
              </label>
              <input
                type="date"
                className="input input-bordered input-sm"
                value={filterDataFim}
                onChange={(e) => setFilterDataFim(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between mt-4">
            {/* Ordenação */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">📊 Ordenar por:</span>
              <select
                className="select select-bordered select-sm"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'data' | 'quantidade' | 'valor')}
              >
                <option value="data">Data</option>
                <option value="quantidade">Quantidade</option>
                <option value="valor">Valor</option>
              </select>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              >
                {sortOrder === 'asc' ? '⬆️' : '⬇️'}
              </button>
            </div>

            {/* Botão Limpar Filtros */}
            <button
              onClick={clearFilters}
              className="btn btn-ghost btn-sm"
            >
              🗑️ Limpar Filtros
            </button>
          </div>
        </div>
      </div>

      {/* Resumo do Estoque */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Estoque Entrada */}
        <div className="stat bg-base-100 shadow-lg rounded-lg">
          <div className="stat-figure text-primary">
            <div className="text-3xl">🥩</div>
          </div>
          <div className="stat-title">Estoque Entrada</div>
          <div className="stat-value text-primary">
            {filterAndSortData(estoqueEntrada, 'entrada').length}
          </div>
          <div className="stat-desc">
            {formatWeight(
              filterAndSortData(estoqueEntrada, 'entrada')
                .reduce((total, item) => total + item.quantidade_kg, 0)
            )}
          </div>
        </div>

        {/* Total Estoque Cortes */}
        <div className="stat bg-base-100 shadow-lg rounded-lg">
          <div className="stat-figure text-secondary">
            <div className="text-3xl">🔪</div>
          </div>
          <div className="stat-title">Estoque Cortes</div>
          <div className="stat-value text-secondary">
            {filterAndSortData(estoqueCortes, 'cortes').length}
          </div>
          <div className="stat-desc">
            {formatWeight(
              filterAndSortData(estoqueCortes, 'cortes')
                .reduce((total, item) => total + item.quantidade_kg, 0)
            )}
          </div>
        </div>

        {/* Valor Total */}
        <div className="stat bg-base-100 shadow-lg rounded-lg">
          <div className="stat-figure text-accent">
            <div className="text-3xl">💰</div>
          </div>
          <div className="stat-title">Valor Total</div>
          <div className="stat-value text-accent text-lg">
            {formatCurrency(
              [...filterAndSortData(estoqueEntrada, 'entrada'), ...filterAndSortData(estoqueCortes, 'cortes')]
                .reduce((total, item) => total + item.valor_total, 0)
            )}
          </div>
          <div className="stat-desc">Entrada + Cortes</div>
        </div>

        {/* Movimentações Recentes */}
        <div className="stat bg-base-100 shadow-lg rounded-lg">
          <div className="stat-figure text-info">
            <div className="text-3xl">📋</div>
          </div>
          <div className="stat-title">Movimentações</div>
          <div className="stat-value text-info">
            {filterAndSortData(movimentacoes, 'movimentacoes').length}
          </div>
          <div className="stat-desc">
            {movimentacoes.filter(m => {
              const hoje = new Date();
              const itemDate = new Date(m.created_at);
              return hoje.toDateString() === itemDate.toDateString();
            }).length} hoje
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs tabs-boxed">
        <button
          className={`tab ${activeTab === 'entrada' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('entrada')}
        >
          Estoque Entrada
        </button>
        <button
          className={`tab ${activeTab === 'cortes' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('cortes')}
        >
          Estoque Cortes
        </button>
        <button
          className={`tab ${activeTab === 'movimentacoes' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('movimentacoes')}
        >
          Movimentações
        </button>
      </div>

      {/* Estoque Entrada */}
      {activeTab === 'entrada' && (
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">🥩 Estoque de Entrada</h2>
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tipo Peça</th>
                    <th>Quantidade</th>
                    <th>Valor Unit.</th>
                    <th>Valor Total</th>
                    <th>Data</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filterAndSortData(estoqueEntrada, 'entrada').map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td className="font-medium">{item.tipo_peca}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          {formatWeight(item.quantidade_kg)}
                          {item.quantidade_kg < 10 && (
                            <div className="badge badge-warning badge-sm">⚠️ Baixo</div>
                          )}
                          {item.quantidade_kg < 5 && (
                            <div className="badge badge-error badge-sm">🚨 Crítico</div>
                          )}
                        </div>
                      </td>
                      <td>{formatCurrency(item.valor_unitario)}</td>
                      <td>{formatCurrency(item.valor_total)}</td>
                      <td>{formatDateTime(item.created_at)}</td>
                      <td>
                        <div className="dropdown dropdown-end">
                          <button className="btn btn-ghost btn-sm">⋮</button>
                          <ul className="dropdown-content menu p-2 shadow bg-base-100 rounded-box w-52">
                            <li><a onClick={() => openVendaModal(item, 'entrada')}>💰 Vender</a></li>
                            <li><a onClick={() => openAjusteModal(item, 'entrada')}>⚖️ Ajustar</a></li>
                            <li><a onClick={() => openPerdaModal(item, 'entrada')}>❌ Registrar Perda</a></li>
                          </ul>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Estoque Cortes */}
      {activeTab === 'cortes' && (
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">🔪 Estoque de Cortes</h2>
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tipo Corte</th>
                    <th>Quantidade</th>
                    <th>Valor Unit.</th>
                    <th>Valor Total</th>
                    <th>Data</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filterAndSortData(estoqueCortes, 'cortes').map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td className="font-medium">{item.tipo_corte}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          {formatWeight(item.quantidade_kg)}
                          {item.quantidade_kg < 10 && (
                            <div className="badge badge-warning badge-sm">⚠️ Baixo</div>
                          )}
                          {item.quantidade_kg < 5 && (
                            <div className="badge badge-error badge-sm">🚨 Crítico</div>
                          )}
                        </div>
                      </td>
                      <td>{formatCurrency(item.valor_unitario)}</td>
                      <td>{formatCurrency(item.valor_total)}</td>
                      <td>{formatDateTime(item.created_at)}</td>
                      <td>
                        <div className="dropdown dropdown-end">
                          <button className="btn btn-ghost btn-sm">⋮</button>
                          <ul className="dropdown-content menu p-2 shadow bg-base-100 rounded-box w-52">
                            <li><a onClick={() => openVendaModal(item, 'corte')}>💰 Vender</a></li>
                            <li><a onClick={() => openAjusteModal(item, 'corte')}>⚖️ Ajustar</a></li>
                            <li><a onClick={() => openPerdaModal(item, 'corte')}>❌ Registrar Perda</a></li>
                          </ul>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Movimentações */}
      {activeTab === 'movimentacoes' && (
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">📋 Movimentações</h2>
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Item</th>
                    <th>Quantidade</th>
                    <th>Valor Unit.</th>
                    <th>Observações</th>
                  </tr>
                </thead>
                <tbody>
                  {filterAndSortData(movimentacoes, 'movimentacoes').map((mov) => (
                    <tr key={mov.id}>
                      <td>{formatDateTime(mov.created_at)}</td>
                      <td>
                        <span className={`badge ${
                          mov.tipo_movimentacao === 'entrada' ? 'badge-success' :
                          mov.tipo_movimentacao === 'saida' ? 'badge-error' :
                          'badge-warning'
                        }`}>
                          {mov.tipo_movimentacao}
                        </span>
                      </td>
                      <td>{mov.item_tipo}</td>
                      <td>{formatWeight(mov.quantidade_kg)}</td>
                      <td>{formatCurrency(mov.valor_unitario)}</td>
                      <td>{mov.observacoes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Venda */}
      {showVendaModal && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg">💰 Registrar Venda</h3>
            <div className="py-4 space-y-4">
              <div>
                <label className="label">Item Selecionado</label>
                <p className="text-lg font-medium">
                  {selectedItem?.tipo_peca || selectedItem?.tipo_corte} - {formatWeight(selectedItem?.quantidade_kg)}
                </p>
              </div>
              
              <div className="form-control">
                <label className="label">Quantidade (kg)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input input-bordered"
                  value={vendaForm.quantidade_kg}
                  onChange={(e) => setVendaForm({...vendaForm, quantidade_kg: parseFloat(e.target.value) || 0})}
                />
              </div>
              
              <div className="form-control">
                <label className="label">Preço de Venda (R$/kg)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input input-bordered"
                  value={vendaForm.preco_venda}
                  onChange={(e) => setVendaForm({...vendaForm, preco_venda: parseFloat(e.target.value) || 0})}
                />
              </div>
              
              <div className="form-control">
                <label className="label">Observações</label>
                <textarea
                  className="textarea textarea-bordered"
                  value={vendaForm.observacoes}
                  onChange={(e) => setVendaForm({...vendaForm, observacoes: e.target.value})}
                />
              </div>
            </div>
            
            <div className="modal-action">
              <button onClick={() => setShowVendaModal(false)} className="btn">Cancelar</button>
              <button onClick={handleVenda} className="btn btn-primary" disabled={loading}>
                {loading ? <LoadingSpinner size="sm" text="" /> : 'Confirmar Venda'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajuste */}
      {showAjusteModal && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg">⚖️ Ajustar Estoque</h3>
            <div className="py-4 space-y-4">
              <div>
                <label className="label">Item Selecionado</label>
                <p className="text-lg font-medium">
                  {selectedItem?.tipo_peca || selectedItem?.tipo_corte} - {formatWeight(selectedItem?.quantidade_kg)}
                </p>
              </div>
              
              <div className="form-control">
                <label className="label">Nova Quantidade (kg)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input input-bordered"
                  value={ajusteForm.nova_quantidade}
                  onChange={(e) => setAjusteForm({...ajusteForm, nova_quantidade: parseFloat(e.target.value) || 0})}
                />
              </div>
              
              <div className="form-control">
                <label className="label">Motivo do Ajuste</label>
                <textarea
                  className="textarea textarea-bordered"
                  value={ajusteForm.motivo}
                  onChange={(e) => setAjusteForm({...ajusteForm, motivo: e.target.value})}
                  required
                />
              </div>
            </div>
            
            <div className="modal-action">
              <button onClick={() => setShowAjusteModal(false)} className="btn">Cancelar</button>
              <button onClick={handleAjuste} className="btn btn-warning" disabled={loading}>
                {loading ? <LoadingSpinner size="sm" text="" /> : 'Confirmar Ajuste'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Perda */}
      {showPerdaModal && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg">❌ Registrar Perda</h3>
            <div className="py-4 space-y-4">
              <div>
                <label className="label">Item Selecionado</label>
                <p className="text-lg font-medium">
                  {selectedItem?.tipo_peca || selectedItem?.tipo_corte} - {formatWeight(selectedItem?.quantidade_kg)}
                </p>
              </div>
              
              <div className="form-control">
                <label className="label">Quantidade Perdida (kg)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input input-bordered"
                  value={perdaForm.quantidade_kg}
                  onChange={(e) => setPerdaForm({...perdaForm, quantidade_kg: parseFloat(e.target.value) || 0})}
                />
              </div>
              
              <div className="form-control">
                <label className="label">Motivo da Perda</label>
                <textarea
                  className="textarea textarea-bordered"
                  value={perdaForm.motivo}
                  onChange={(e) => setPerdaForm({...perdaForm, motivo: e.target.value})}
                  required
                />
              </div>
            </div>
            
            <div className="modal-action">
              <button onClick={() => setShowPerdaModal(false)} className="btn">Cancelar</button>
              <button onClick={handlePerda} className="btn btn-error" disabled={loading}>
                {loading ? <LoadingSpinner size="sm" text="" /> : 'Confirmar Perda'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Estoque;
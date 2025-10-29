import React, { useState, useEffect } from 'react';
import { useTauri, useNotifications } from '../hooks';
import { formatCurrency, formatWeight } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import type { ResumoEstoque, AlertaEstoque, Movimentacao } from '../types';

const Dashboard: React.FC = () => {
  const { getResumoEstoque, getAlertasEstoqueBaixo, getMovimentacoes } = useTauri();
  const { error: showError } = useNotifications();
  
  const [resumoEstoque, setResumoEstoque] = useState<ResumoEstoque[]>([]);
  const [alertas, setAlertas] = useState<AlertaEstoque[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        const [resumo, alertasData, movimentacoesData] = await Promise.all([
          getResumoEstoque(),
          getAlertasEstoqueBaixo(),
          getMovimentacoes(10) // últimas 10 movimentações
        ]);
        
        setResumoEstoque(resumo);
        setAlertas(alertasData);
        setMovimentacoes(movimentacoesData);
      } catch (error) {
        showError('Erro', 'Falha ao carregar dados do dashboard');
        console.error('Erro no dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [getResumoEstoque, getAlertasEstoqueBaixo, getMovimentacoes, showError]);

  if (loading) {
    return <LoadingSpinner text="Carregando dashboard..." />;
  }

  const totalEstoque = resumoEstoque.reduce((acc, item) => acc + item.valor_total, 0);
  const totalQuantidade = resumoEstoque.reduce((acc, item) => acc + item.quantidade_total, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="text-sm text-base-content/70">
          Última atualização: {new Date().toLocaleString('pt-BR')}
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-primary">💰 Valor Total em Estoque</h2>
            <p className="text-3xl font-bold">{formatCurrency(totalEstoque)}</p>
          </div>
        </div>

        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-secondary">⚖️ Quantidade Total</h2>
            <p className="text-3xl font-bold">{formatWeight(totalQuantidade)}</p>
          </div>
        </div>

        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-accent">⚠️ Alertas de Estoque</h2>
            <p className="text-3xl font-bold text-warning">{alertas.length}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Resumo do Estoque */}
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">📦 Resumo do Estoque</h2>
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Quantidade</th>
                    <th>Valor Total</th>
                    <th>Valor Médio</th>
                  </tr>
                </thead>
                <tbody>
                  {resumoEstoque.map((item, index) => (
                    <tr key={index}>
                      <td className="font-medium">{item.tipo_item}</td>
                      <td>{formatWeight(item.quantidade_total)}</td>
                      <td>{formatCurrency(item.valor_total)}</td>
                      <td>{formatCurrency(item.valor_medio)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Alertas de Estoque Baixo */}
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">⚠️ Alertas de Estoque</h2>
            {alertas.length === 0 ? (
              <div className="text-center py-8 text-base-content/70">
                <p>✅ Nenhum alerta de estoque baixo</p>
              </div>
            ) : (
              <div className="space-y-3">
                {alertas.map((alerta, index) => (
                  <div key={index} className="alert alert-warning">
                    <div>
                      <h4 className="font-semibold">{alerta.tipo_item}</h4>
                      <p className="text-sm">
                        Atual: {formatWeight(alerta.quantidade_atual)} | 
                        Mínimo: {formatWeight(alerta.limite_minimo)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Últimas Movimentações */}
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          <h2 className="card-title">📋 Últimas Movimentações</h2>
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
                {movimentacoes.map((mov) => (
                  <tr key={mov.id}>
                    <td>{new Date(mov.created_at).toLocaleDateString('pt-BR')}</td>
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
    </div>
  );
};

export default Dashboard;
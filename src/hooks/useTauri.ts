import { invoke } from '@tauri-apps/api/core';
import { useState, useCallback } from 'react';
import type {
  NfeEntrada,
  EstoqueEntrada,
  EstoqueCortes,
  Movimentacao,
  ResumoEstoque,
  DesossaResult,
  LicenseStatus,
  AlertaEstoque,
  RendimentoPeriodo,
  MargemCorte,
  XmlPreview,
  VendaForm,
  AjusteEstoqueForm,
  DesossaForm,
  ReceitaDesossa
} from '../types';

// Verificar se estamos no contexto Tauri
const isTauriContext = () => {
  return typeof window !== 'undefined' && window.__TAURI__ !== undefined;
};

export const useTauri = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInvoke = useCallback(async <T>(command: string, args?: any): Promise<T> => {
    if (!isTauriContext()) {
      // Retornar dados mock quando não estiver no contexto Tauri
      console.warn(`Tauri context not available. Mock data returned for command: ${command}`);
      return getMockData<T>(command, args);
    }

    setLoading(true);
    setError(null);
    try {
      const result = await invoke<T>(command, args);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  // Função para retornar dados mock durante desenvolvimento
  const getMockData = <T>(command: string, args?: any): T => {
    switch (command) {
      case 'get_license_status':
        return {
          is_valid: true,
          license_type: 'trial',
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          features: ['xml_import', 'desossa', 'reports']
        } as T;
      
      case 'get_resumo_estoque':
        return [
          {
            tipo_item: 'Alcatra',
            quantidade_total: 150.5,
            valor_total: 15000.0,
            valor_medio: 99.67
          },
          {
            tipo_item: 'Picanha',
            quantidade_total: 80.3,
            valor_total: 12000.0,
            valor_medio: 149.44
          },
          {
            tipo_item: 'Contrafilé',
            quantidade_total: 120.0,
            valor_total: 18000.0,
            valor_medio: 150.0
          }
        ] as T;
      
      case 'get_movimentacoes':
        return [
          {
            id: 1,
            tipo_movimentacao: 'Entrada',
            item_tipo: 'Alcatra',
            item_id: 1,
            quantidade_kg: 50.0,
            valor_unitario: 99.67,
            observacoes: 'Entrada via NFe 12345',
            created_at: new Date().toISOString()
          },
          {
            id: 2,
            tipo_movimentacao: 'Desossa',
            item_tipo: 'Picanha',
            item_id: 2,
            quantidade_kg: 25.5,
            valor_unitario: 149.44,
            observacoes: 'Processamento de desossa',
            created_at: new Date(Date.now() - 86400000).toISOString()
          }
        ] as T;
      
      case 'get_rendimento_periodo':
        return [] as T;
      
      case 'get_margem_cortes':
        return [] as T;
      
      case 'get_alertas_estoque_baixo':
        return [
          {
            tipo_item: 'Alcatra',
            quantidade_atual: 15.5,
            limite_minimo: 50.0,
            diferenca: -34.5
          },
          {
            tipo_item: 'Contrafilé',
            quantidade_atual: 8.0,
            limite_minimo: 30.0,
            diferenca: -22.0
          }
        ] as T;
      
      case 'validate_xml_file':
        // Simula validação de arquivo XML
        return true as T;
      
      case 'preview_xml_file':
        // Simula preview de arquivo XML NFe
        return {
          numero_nfe: '000123456',
          serie: '001',
          data_emissao: new Date().toISOString(),
          emitente: 'Frigorífico São João Ltda',
          cnpj_emitente: '12345678000199',
          valor_total: 15750.80,
          itens_carne: 3,
          valor_carne: 12450.60
        } as T;
      
      case 'import_xml_file':
        // Simula importação de arquivo XML NFe
        return {
          id: Date.now(),
          numero_nfe: '000123456',
          serie: '001',
          data_emissao: new Date().toISOString(),
          cnpj_emitente: '12345678000199',
          nome_emitente: 'Frigorífico São João Ltda',
          valor_total: 15750.80,
          xml_path: 'mock_path.xml',
          processado: true,
          created_at: new Date().toISOString()
        } as T;
      
      default:
        console.warn(`No mock data available for command: ${command}`);
        return {} as T;
    }
  };

  // XML API
  const importXmlFile = useCallback(async (filePath: string): Promise<NfeEntrada> => {
    return handleInvoke<NfeEntrada>('import_xml_file', { filePath });
  }, [handleInvoke]);

  const validateXmlFile = useCallback(async (filePath: string): Promise<boolean> => {
    return handleInvoke<boolean>('validate_xml_file', { filePath });
  }, [handleInvoke]);

  const previewXmlFile = useCallback(async (filePath: string): Promise<XmlPreview> => {
    return handleInvoke<XmlPreview>('preview_xml_file', { filePath });
  }, [handleInvoke]);

  // Estoque API
  const getResumoEstoque = useCallback(async (): Promise<ResumoEstoque[]> => {
    return handleInvoke<ResumoEstoque[]>('get_resumo_estoque');
  }, [handleInvoke]);

  const getEstoqueEntrada = useCallback(async (): Promise<EstoqueEntrada[]> => {
    return handleInvoke<EstoqueEntrada[]>('get_estoque_entrada');
  }, [handleInvoke]);

  const getEstoqueCortes = useCallback(async (): Promise<EstoqueCortes[]> => {
    return handleInvoke<EstoqueCortes[]>('get_estoque_cortes');
  }, [handleInvoke]);

  const getMovimentacoes = useCallback(async (limit?: number): Promise<Movimentacao[]> => {
    return handleInvoke<Movimentacao[]>('get_movimentacoes', { limit });
  }, [handleInvoke]);

  const registrarVenda = useCallback(async (venda: VendaForm): Promise<void> => {
    return handleInvoke<void>('registrar_venda', venda);
  }, [handleInvoke]);

  const ajustarEstoque = useCallback(async (ajuste: AjusteEstoqueForm): Promise<void> => {
    return handleInvoke<void>('ajustar_estoque', ajuste);
  }, [handleInvoke]);

  const registrarPerdaEstoque = useCallback(async (
    tipoItem: 'entrada' | 'corte',
    itemId: number,
    quantidadeKg: number,
    motivo: string
  ): Promise<void> => {
    return handleInvoke<void>('registrar_perda_estoque', {
      tipoItem,
      itemId,
      quantidadeKg,
      motivo
    });
  }, [handleInvoke]);

  const getAlertasEstoqueBaixo = useCallback(async (): Promise<AlertaEstoque[]> => {
    return handleInvoke<AlertaEstoque[]>('get_alertas_estoque_baixo');
  }, [handleInvoke]);

  // Desossa API
  const executarDesossa = useCallback(async (desossa: DesossaForm): Promise<DesossaResult> => {
    return handleInvoke<DesossaResult>('executar_desossa', desossa);
  }, [handleInvoke]);

  const getRendimentoPeriodo = useCallback(async (
    dataInicio: string,
    dataFim: string
  ): Promise<RendimentoPeriodo[]> => {
    return handleInvoke<RendimentoPeriodo[]>('get_rendimento_periodo', {
      dataInicio,
      dataFim
    });
  }, [handleInvoke]);

  const getMargemCortes = useCallback(async (): Promise<MargemCorte[]> => {
    return handleInvoke<MargemCorte[]>('get_margem_cortes');
  }, [handleInvoke]);

  const getTiposPecaDisponiveis = useCallback(async (): Promise<ReceitaDesossa[]> => {
    return handleInvoke<ReceitaDesossa[]>('get_tipos_peca_disponiveis');
  }, [handleInvoke]);

  const simularDesossa = useCallback(async (
    tipoPeca: string,
    quantidadeKg: number,
    valorUnitario: number
  ): Promise<DesossaResult> => {
    return handleInvoke<DesossaResult>('simular_desossa', {
      tipoPeca,
      quantidadeKg,
      valorUnitario
    });
  }, [handleInvoke]);

  // License API
  const getLicenseStatus = useCallback(async (): Promise<LicenseStatus> => {
    return handleInvoke<LicenseStatus>('get_license_status');
  }, [handleInvoke]);

  const activateLicense = useCallback(async (licenseKey: string): Promise<LicenseStatus> => {
    return handleInvoke<LicenseStatus>('activate_license', { licenseKey });
  }, [handleInvoke]);

  const validateLicenseKey = useCallback(async (licenseKey: string): Promise<boolean> => {
    return handleInvoke<boolean>('validate_license_key', { licenseKey });
  }, [handleInvoke]);

  const checkFeatureEnabled = useCallback(async (feature: string): Promise<boolean> => {
    return handleInvoke<boolean>('check_feature_enabled', { feature });
  }, [handleInvoke]);

  const getAvailableFeatures = useCallback(async (): Promise<string[]> => {
    return handleInvoke<string[]>('get_available_features');
  }, [handleInvoke]);

  const deactivateLicense = useCallback(async (): Promise<void> => {
    return handleInvoke<void>('deactivate_license');
  }, [handleInvoke]);

  return {
    loading,
    error,
    // XML
    importXmlFile,
    validateXmlFile,
    previewXmlFile,
    // Estoque
    getResumoEstoque,
    getEstoqueEntrada,
    getEstoqueCortes,
    getMovimentacoes,
    registrarVenda,
    ajustarEstoque,
    registrarPerdaEstoque,
    getAlertasEstoqueBaixo,
    // Desossa
    executarDesossa,
    getRendimentoPeriodo,
    getMargemCortes,
    getTiposPecaDisponiveis,
    simularDesossa,
    // License
    getLicenseStatus,
    activateLicense,
    validateLicenseKey,
    checkFeatureEnabled,
    getAvailableFeatures,
    deactivateLicense,
  };
};
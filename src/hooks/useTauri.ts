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
  LicenseUsage,
  AlertaEstoque,
  RendimentoPeriodo,
  MargemCorte,
  XmlPreview,
  ImportResult,
  VendaForm,
  AjusteEstoqueForm,
  DesossaForm,
  ReceitaDesossa
} from '../types';

// Verificar se estamos no contexto Tauri
const isTauriContext = () => {
  const hasWindow = typeof window !== 'undefined';
  const hasTauri = hasWindow && window.__TAURI__ !== undefined;
  const hasInvoke = hasWindow && typeof window.__TAURI__?.core?.invoke === 'function';
  
  console.log('Tauri Context Check:', {
    hasWindow,
    hasTauri,
    hasInvoke,
    windowTauri: hasWindow ? !!window.__TAURI__ : false,
    tauriObject: hasWindow ? window.__TAURI__ : null,
    tauriCore: hasWindow && window.__TAURI__ ? window.__TAURI__.core : null,
    invokeFunction: hasWindow && window.__TAURI__?.core ? typeof window.__TAURI__.core.invoke : 'not-available',
    userAgent: hasWindow ? navigator.userAgent : 'no-window'
  });
  
  return hasWindow && hasTauri && hasInvoke;
};

export const useTauri = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInvoke = useCallback(async <T>(command: string, args?: any): Promise<T> => {
    const tauriAvailable = isTauriContext();
    
    // Sempre tentar usar invoke primeiro, independente da detecção do contexto
    if (typeof window !== 'undefined' && typeof invoke === 'function') {
      console.log(`Tentando invoke para comando: ${command}`);
      setLoading(true);
      setError(null);
      try {
        const result = await invoke<T>(command, args);
        console.log(`Sucesso no invoke para comando: ${command}`);
        return result;
      } catch (err) {
        console.error(`Erro no invoke para comando ${command}:`, err);
        setError(err instanceof Error ? err.message : 'Erro desconhecido');
        throw err;
      } finally {
        setLoading(false);
      }
    }
    
    // Se chegou aqui, invoke não está disponível - usar mock
    console.warn(`Invoke não disponível. Mock data returned for command: ${command}`);
    return getMockData<T>(command, args);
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
          success: true,
          message: 'NFe importada com sucesso! 3 itens de carne adicionados ao estoque.',
          items_imported: 3,
          total_value: 12450.60,
          total_weight: 125.5
        } as T;
      
      default:
        console.warn(`No mock data available for command: ${command}`);
        return {} as T;
    }
  };

  // XML API
  const importXmlFile = useCallback(async (filePath: string): Promise<ImportResult> => {
    return handleInvoke<ImportResult>('import_xml_file', { filePath });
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
    tipo_peca: string,
    quantidade_kg: number,
    valor_unitario: number
  ): Promise<DesossaResult> => {
    return handleInvoke<DesossaResult>('simular_desossa', {
      tipo_peca,
      quantidade_kg,
      valor_unitario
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

  const deactivateLicense = useCallback(async (): Promise<string> => {
    return handleInvoke<string>('deactivate_license');
  }, [handleInvoke]);

  const getLicenseUsage = useCallback(async (): Promise<LicenseUsage> => {
    return handleInvoke<LicenseUsage>('get_license_usage');
  }, [handleInvoke]);

  // Debug function
  const debugDatabaseCounts = useCallback(async (): Promise<string> => {
    return handleInvoke<string>('debug_database_counts');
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
    getLicenseUsage,
    // Debug
    debugDatabaseCounts,
  };
};
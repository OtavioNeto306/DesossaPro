// Tipos para NFe
export interface NfeEntrada {
  id: number;
  numero_nfe: string;
  serie: string;
  data_emissao: string;
  cnpj_emitente: string;
  nome_emitente: string;
  valor_total: number;
  xml_path: string;
  processado: boolean;
  created_at: string;
}

export interface CreateNfeEntrada {
  numero_nfe: string;
  serie: string;
  data_emissao: string;
  cnpj_emitente: string;
  nome_emitente: string;
  valor_total: number;
  xml_path: string;
}

// Tipos para Estoque
export interface EstoqueEntrada {
  id: number;
  nfe_id: number;
  tipo_peca: string;
  quantidade_kg: number;
  valor_unitario: number;
  valor_total: number;
  created_at: string;
}

export interface EstoqueCortes {
  id: number;
  tipo_corte: string;
  quantidade_kg: number;
  valor_unitario: number;
  valor_total: number;
  origem_id: number;
  created_at: string;
}

export interface ResumoEstoque {
  tipo_item: string;
  quantidade_total: number;
  valor_total: number;
  valor_medio: number;
}

// Tipos para Movimentação
export interface Movimentacao {
  id: number;
  tipo_movimentacao: string;
  item_tipo: string;
  item_id: number;
  quantidade_kg: number;
  valor_unitario: number;
  observacoes?: string;
  created_at: string;
}

// Tipos para Desossa
export interface DesossaResult {
  tipo_peca: string;
  quantidade_original: number;
  cortes_gerados: CorteGerado[];
  perda_total: number;
  rendimento_total: number;
}

export interface CorteGerado {
  nome_corte: string;
  quantidade_kg: number;
  percentual_rendimento: number;
  valor_estimado: number;
}

export interface ReceitaDesossa {
  id: number;
  tipo_peca: string;
  tipo_corte: string;
  percentual: number;
}

// Tipos para Licenciamento
export interface LicenseStatus {
  is_valid: boolean;
  is_expired: boolean;
  days_until_expiry?: number;
  features_enabled: string[];
  max_users: number;
  company_name: string;
  last_validation: string;
}

export interface LicenseResponse {
  valid: boolean;
  expires_at?: string;
  features: string[];
  message: string;
}

export interface FeatureInfo {
  name: string;
  description: string;
  enabled: boolean;
}

export interface LicenseUsage {
  current_users: number;
  max_users: number;
  usage_percentage: number;
}

// Tipos para Alertas
export interface AlertaEstoque {
  tipo_item: string;
  quantidade_atual: number;
  limite_minimo: number;
  diferenca: number;
}

// Tipos para Relatórios
export interface RendimentoPeriodo {
  tipo_peca: string;
  quantidade_entrada: number;
  quantidade_processada: number;
  rendimento_percentual: number;
}

export interface MargemCorte {
  tipo_corte: string;
  custo_medio: number;
  preco_venda: number;
  margem_percentual: number;
  margem_valor: number;
}

// Tipos para Preview XML
export interface XmlPreview {
  numero_nfe: string;
  serie: string;
  data_emissao: string;
  emitente: string;
  cnpj_emitente: string;
  valor_total: number;
  itens_carne: number;
  valor_carne: number;
}

// Tipos para resultado de importação XML
export interface ImportResult {
  success: boolean;
  message: string;
  items_imported: number;
  total_value: number;
  total_weight: number;
}

// Tipos para formulários
export interface VendaForm {
  tipo_item: 'entrada' | 'corte';
  item_id: number;
  quantidade_kg: number;
  preco_venda: number;
  observacoes?: string;
}

export interface AjusteEstoqueForm {
  tipo_item: 'entrada' | 'corte';
  item_id: number;
  nova_quantidade: number;
  motivo: string;
}

export interface DesossaForm {
  entrada_id: number;
  quantidade_kg: number;
}

// Tipos para navegação
export interface MenuItem {
  label: string;
  path: string;
  icon: string;
  feature?: string;
}

// Tipos para notificações
export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  duration?: number;
}
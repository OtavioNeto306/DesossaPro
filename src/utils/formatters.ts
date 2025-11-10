// Formatação de valores monetários
export const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
};

// Formatação de peso
export const formatWeight = (value: number): string => {
  return `${value.toFixed(2)} kg`;
};

// Formatação de percentual
export const formatPercentage = (value: number): string => {
  return `${value.toFixed(2)}%`;
};

// Formatação de data
export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
};

// Formatação de data e hora
export const formatDateTime = (dateString: string): string => {
  if (!dateString) return '-';
  
  const date = new Date(dateString);
  
  // Verificar se a data é válida
  if (isNaN(date.getTime())) {
    console.warn('Data inválida recebida:', dateString);
    return '-';
  }
  
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
};

// Formatação de CNPJ
export const formatCNPJ = (cnpj: string): string => {
  const cleaned = cnpj.replace(/\D/g, '');
  if (cleaned.length !== 14) return cnpj;
  
  return cleaned.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    '$1.$2.$3/$4-$5'
  );
};

// Formatação de número de NFe
export const formatNFe = (numero: string, serie: string): string => {
  return `${numero}/${serie}`;
};

// Truncar texto
export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

// Capitalizar primeira letra
export const capitalize = (text: string): string => {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
};

// Formatação de status
export const formatStatus = (status: string): string => {
  const statusMap: Record<string, string> = {
    'active': 'Ativo',
    'inactive': 'Inativo',
    'expired': 'Expirado',
    'pending': 'Pendente',
    'processed': 'Processado',
    'unprocessed': 'Não Processado',
    'entrada': 'Entrada',
    'saida': 'Saída',
    'ajuste': 'Ajuste',
    'perda': 'Perda',
    'venda': 'Venda',
    'desossa': 'Desossa'
  };
  
  return statusMap[status] || capitalize(status);
};
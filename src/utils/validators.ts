// Validação de CNPJ
export const isValidCNPJ = (cnpj: string): boolean => {
  const cleaned = cnpj.replace(/\D/g, '');
  
  if (cleaned.length !== 14) return false;
  
  // Verifica se todos os dígitos são iguais
  if (/^(\d)\1+$/.test(cleaned)) return false;
  
  // Validação dos dígitos verificadores
  let sum = 0;
  let weight = 5;
  
  for (let i = 0; i < 12; i++) {
    sum += parseInt(cleaned[i]) * weight;
    weight = weight === 2 ? 9 : weight - 1;
  }
  
  let digit = sum % 11;
  digit = digit < 2 ? 0 : 11 - digit;
  
  if (parseInt(cleaned[12]) !== digit) return false;
  
  sum = 0;
  weight = 6;
  
  for (let i = 0; i < 13; i++) {
    sum += parseInt(cleaned[i]) * weight;
    weight = weight === 2 ? 9 : weight - 1;
  }
  
  digit = sum % 11;
  digit = digit < 2 ? 0 : 11 - digit;
  
  return parseInt(cleaned[13]) === digit;
};

// Validação de email
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validação de número positivo
export const isPositiveNumber = (value: number): boolean => {
  return !isNaN(value) && value > 0;
};

// Validação de peso (kg)
export const isValidWeight = (weight: number): boolean => {
  return isPositiveNumber(weight) && weight <= 10000; // máximo 10 toneladas
};

// Validação de valor monetário
export const isValidCurrency = (value: number): boolean => {
  return !isNaN(value) && value >= 0 && value <= 999999.99;
};

// Validação de percentual
export const isValidPercentage = (percentage: number): boolean => {
  return !isNaN(percentage) && percentage >= 0 && percentage <= 100;
};

// Validação de data
export const isValidDate = (dateString: string): boolean => {
  const date = new Date(dateString);
  return !isNaN(date.getTime());
};

// Validação de data não futura
export const isNotFutureDate = (dateString: string): boolean => {
  const date = new Date(dateString);
  const now = new Date();
  return date <= now;
};

// Validação de chave de licença (formato básico)
export const isValidLicenseKey = (key: string): boolean => {
  // Formato: XXXX-XXXX-XXXX-XXXX (16 caracteres alfanuméricos)
  const licenseRegex = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
  return licenseRegex.test(key.toUpperCase());
};

// Validação de arquivo XML
export const isXMLFile = (filename: string): boolean => {
  return filename.toLowerCase().endsWith('.xml');
};

// Validação de string não vazia
export const isNotEmpty = (value: string): boolean => {
  return value.trim().length > 0;
};

// Validação de quantidade mínima
export const hasMinimumQuantity = (quantity: number, minimum: number = 0.01): boolean => {
  return quantity >= minimum;
};

// Validação de range de datas
export const isValidDateRange = (startDate: string, endDate: string): boolean => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return start <= end;
};
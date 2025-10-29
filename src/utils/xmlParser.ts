import type { XmlPreview } from '../types';

// Função para extrair texto de um elemento XML
const getElementText = (element: Element | null): string => {
  return element?.textContent?.trim() || '';
};

// Função para extrair valor numérico de um elemento XML
const getElementNumber = (element: Element | null): number => {
  const text = getElementText(element);
  return parseFloat(text) || 0;
};

// Função para formatar CNPJ
const formatCNPJ = (cnpj: string): string => {
  const cleaned = cnpj.replace(/\D/g, '');
  if (cleaned.length === 14) {
    return cleaned.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return cnpj;
};

// Função para extrair dados da NFe do XML
export const parseNFeXML = async (file: File): Promise<XmlPreview | null> => {
  try {
    const xmlText = await file.text();
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    // Verificar se há erros de parsing
    const parseError = xmlDoc.querySelector('parsererror');
    if (parseError) {
      console.error('Erro ao fazer parsing do XML:', parseError.textContent);
      return null;
    }

    // Buscar elementos da NFe
    const infNFe = xmlDoc.querySelector('infNFe');
    if (!infNFe) {
      console.error('Elemento infNFe não encontrado no XML');
      return null;
    }

    // Extrair dados básicos da NFe
    const ide = xmlDoc.querySelector('ide');
    const emit = xmlDoc.querySelector('emit');
    const total = xmlDoc.querySelector('total ICMSTot');

    if (!ide || !emit || !total) {
      console.error('Elementos essenciais da NFe não encontrados');
      return null;
    }

    // Extrair número e série da NFe
    const numeroNfe = getElementText(ide.querySelector('nNF'));
    const serie = getElementText(ide.querySelector('serie'));
    const dataEmissao = getElementText(ide.querySelector('dhEmi'));

    // Extrair dados do emitente
    const cnpjEmitente = getElementText(emit.querySelector('CNPJ'));
    const nomeEmitente = getElementText(emit.querySelector('xNome'));

    // Extrair valores totais
    const valorTotal = getElementNumber(total.querySelector('vNF'));
    const valorProdutos = getElementNumber(total.querySelector('vProd'));

    // Extrair itens da NFe
    const detElements = xmlDoc.querySelectorAll('det');
    const itens: Array<{
      codigo: string;
      descricao: string;
      quantidade: number;
      valor_unitario: number;
      valor_total: number;
      peso?: number;
    }> = [];

    let pesoTotal = 0;
    let valorCarne = 0;
    let itensCarne = 0;

    detElements.forEach((det) => {
      const prod = det.querySelector('prod');
      if (!prod) return;

      const codigo = getElementText(prod.querySelector('cProd'));
      const descricao = getElementText(prod.querySelector('xProd'));
      const quantidade = getElementNumber(prod.querySelector('qCom'));
      const valorUnitario = getElementNumber(prod.querySelector('vUnCom'));
      const valorTotalItem = getElementNumber(prod.querySelector('vProd'));

      // Tentar extrair peso (pode estar em diferentes campos)
      const pesoLiquido = getElementNumber(prod.querySelector('qTrib')) || quantidade;

      const item = {
        codigo,
        descricao,
        quantidade,
        valor_unitario: valorUnitario,
        valor_total: valorTotalItem,
        peso: pesoLiquido
      };

      itens.push(item);

      // Verificar se é item de carne (baseado na descrição)
      const descricaoLower = descricao.toLowerCase();
      const isCarne = descricaoLower.includes('carne') || 
                     descricaoLower.includes('boi') || 
                     descricaoLower.includes('bovino') || 
                     descricaoLower.includes('suino') || 
                     descricaoLower.includes('frango') || 
                     descricaoLower.includes('ave') ||
                     descricaoLower.includes('costela') ||
                     descricaoLower.includes('alcatra') ||
                     descricaoLower.includes('picanha') ||
                     descricaoLower.includes('contrafile') ||
                     descricaoLower.includes('file');

      if (isCarne) {
        itensCarne++;
        valorCarne += valorTotalItem;
        pesoTotal += pesoLiquido;
      }
    });

    // Formatar data de emissão
    let dataFormatada = '';
    if (dataEmissao) {
      try {
        const date = new Date(dataEmissao);
        dataFormatada = date.toISOString();
      } catch {
        dataFormatada = new Date().toISOString();
      }
    }

    return {
      numero_nfe: numeroNfe,
      serie: serie,
      data_emissao: dataFormatada || new Date().toISOString(),
      cnpj_emitente: formatCNPJ(cnpjEmitente),
      nome_emitente: nomeEmitente,
      valor_total: valorTotal,
      valor_carne: valorCarne,
      peso_total: pesoTotal,
      itens_carne: itensCarne,
      total_itens: itens.length,
      itens: itens
    };

  } catch (error) {
    console.error('Erro ao processar arquivo XML:', error);
    return null;
  }
};

// Função para validar se o XML é uma NFe válida
export const validateNFeXML = async (file: File): Promise<boolean> => {
  try {
    const xmlText = await file.text();
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    // Verificar se há erros de parsing
    const parseError = xmlDoc.querySelector('parsererror');
    if (parseError) {
      return false;
    }

    // Verificar se é uma NFe
    const infNFe = xmlDoc.querySelector('infNFe');
    const ide = xmlDoc.querySelector('ide');
    
    return !!(infNFe && ide);
  } catch (error) {
    console.error('Erro ao validar XML:', error);
    return false;
  }
};
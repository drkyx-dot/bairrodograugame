import type { Aparencia } from '../player/modelo';

/**
 * Roupas do guarda-roupa. Preço 0 já é do jogador; as outras ele compra uma vez e ficam para sempre.
 * Times e estampas são inventados. O primeiro item de cada lista é o visual de fábrica.
 */
export interface Roupa {
  id: string;
  nome: string;
  /** R$. Uma entrega paga de R$ 100 a R$ 250. */
  preco: number;
  /** Uma ou duas cores para a amostra na tela. */
  cores: readonly [string, string?];
  /** O que muda no personagem. */
  visual: Aparencia;
}

export type Categoria = 'camisa' | 'baixo' | 'pes' | 'cabeca' | 'capacete' | 'oculos' | 'corrente' | 'pele' | 'cabelo' | 'corCabelo';

/** Ordem das abas. `rosto`: a câmera chega perto; `comCapacete`: ele aparece de capacete. */
export const CATEGORIAS: Readonly<Record<Categoria, { nome: string; rosto?: true; comCapacete?: true }>> = {
  camisa: { nome: 'Camisa' },
  baixo: { nome: 'Bermuda e calça' },
  pes: { nome: 'Calçado' },
  cabeca: { nome: 'Boné e touca', rosto: true },
  capacete: { nome: 'Capacete', rosto: true, comCapacete: true },
  oculos: { nome: 'Óculos', rosto: true },
  corrente: { nome: 'Corrente' },
  cabelo: { nome: 'Corte', rosto: true },
  corCabelo: { nome: 'Cor do cabelo', rosto: true },
  pele: { nome: 'Tom de pele', rosto: true },
};

type Lista = readonly [Roupa, ...Roupa[]];

const pano = (id: string, nome: string, preco: number, camisa: string, faixa: string, molde: NonNullable<Aparencia['molde']>, extra: Aparencia = {}): Roupa => ({
  id, nome, preco, cores: [camisa, faixa], visual: { camisa, faixa, molde, ...extra },
});

export const ROUPAS: Readonly<Record<Categoria, Lista>> = {
  camisa: [
    pano('verde-agua', 'Camiseta do bairro', 0, '#17a7a0', '#fff8ec', 'camiseta'),
    pano('branca', 'Camiseta branca', 0, '#f4f2ec', '#c9ccc9', 'camiseta'),
    pano('preta', 'Camiseta preta', 0, '#22262a', '#ff5a3c', 'camiseta'),
    pano('regata-branca', 'Regata branca', 0, '#f4f2ec', '#c9ccc9', 'regata'),
    pano('regata-laranja', 'Regata de treino', 60, '#f26a1b', '#22262a', 'regata'),
    pano('polo', 'Listrada', 90, '#f5f0e4', '#1f4f8f', 'listrada'),
    pano('time-poeirao', 'Poeirão F. C.', 180, '#c92f2a', '#ffd34d', 'time'),
    pano('time-mare', 'Unidos da Maré', 180, '#1769d2', '#f4f4f0', 'time'),
    pano('comprida', 'Manga comprida', 120, '#5b7a3a', '#e9e0c5', 'comprida'),
    pano('moletom-cinza', 'Moletom com capuz', 220, '#8b9298', '#f4f4f0', 'moletom'),
    pano('moletom-roxo', 'Moletom Giro Alto', 280, '#5a2a99', '#ffc531', 'moletom'),
    pano('jaqueta-jeans', 'Jaqueta jeans', 350, '#3f6794', '#f4f2ec', 'jaqueta'),
    pano('jaqueta-preta', 'Jaqueta de piloto', 650, '#1d2023', '#e5322d', 'jaqueta'),
  ],
  baixo: [
    { id: 'bermuda', nome: 'Bermuda', preco: 0, cores: ['#29384f'], visual: { calca: '#29384f' } },
    { id: 'bermuda-caqui', nome: 'Bermuda cáqui', preco: 0, cores: ['#a08a62'], visual: { calca: '#a08a62' } },
    { id: 'jeans', nome: 'Calça jeans', preco: 0, cores: ['#34567f'], visual: { calca: '#34567f', perna: '#34567f', barra: 'jeans' } },
    { id: 'bermuda-praia', nome: 'Bermuda de praia', preco: 70, cores: ['#ff7a3c'], visual: { calca: '#ff7a3c' } },
    { id: 'jeans-preto', nome: 'Jeans preto', preco: 140, cores: ['#24282c'], visual: { calca: '#24282c', perna: '#24282c', barra: 'jeans' } },
    { id: 'jeans-claro', nome: 'Jeans lavado', preco: 140, cores: ['#86a3c0'], visual: { calca: '#86a3c0', perna: '#86a3c0', barra: 'jeans' } },
    { id: 'moletom', nome: 'Calça de moletom', preco: 110, cores: ['#7d848a'], visual: { calca: '#7d848a', perna: '#7d848a', barra: 'moletom' } },
    { id: 'moletom-preta', nome: 'Moletom esportivo', preco: 160, cores: ['#1d2023'], visual: { calca: '#1d2023', perna: '#1d2023', barra: 'moletom' } },
  ],
  pes: [
    { id: 'tenis', nome: 'Tênis branco', preco: 0, cores: ['#f4f4f0', '#d9573f'], visual: { tenis: '#f4f4f0', sola: '#d9573f' } },
    { id: 'chinelo', nome: 'Chinelo', preco: 0, cores: ['#1769d2', '#f4f4f0'], visual: { tenis: '#1769d2', sola: '#f4f4f0', calcado: 'chinelo' } },
    { id: 'chinelo-preto', nome: 'Chinelo preto', preco: 40, cores: ['#f2b705', '#22262a'], visual: { tenis: '#f2b705', sola: '#22262a', calcado: 'chinelo' } },
    { id: 'tenis-preto', nome: 'Tênis preto', preco: 150, cores: ['#22262a', '#f4f4f0'], visual: { tenis: '#22262a', sola: '#f4f4f0' } },
    { id: 'tenis-mola', nome: 'Tênis de mola', preco: 420, cores: ['#d6e23a', '#7a2bbf'], visual: { tenis: '#d6e23a', sola: '#7a2bbf' } },
    { id: 'cano-alto', nome: 'Cano alto', preco: 260, cores: ['#c92f2a', '#f4f4f0'], visual: { tenis: '#c92f2a', sola: '#f4f4f0', calcado: 'cano-alto' } },
    { id: 'bota', nome: 'Bota de piloto', preco: 380, cores: ['#2b2320', '#17191c'], visual: { tenis: '#2b2320', sola: '#17191c', calcado: 'cano-alto' } },
  ],
  cabeca: [
    { id: 'bone', nome: 'Boné coral', preco: 0, cores: ['#ff5a3c'], visual: { bone: '#ff5a3c' } },
    { id: 'nada', nome: 'Nada', preco: 0, cores: ['#d8d2c4'], visual: { chapeu: 'nada' } },
    { id: 'bone-tras', nome: 'Boné para trás', preco: 0, cores: ['#24282c'], visual: { bone: '#24282c', chapeu: 'bone-tras' } },
    { id: 'aba-reta', nome: 'Aba reta', preco: 90, cores: ['#1f8a4c', '#ffd34d'], visual: { bone: '#1f8a4c', friso: '#ffd34d', chapeu: 'aba-reta' } },
    { id: 'aba-reta-preta', nome: 'Aba reta preta', preco: 90, cores: ['#22262a', '#e5322d'], visual: { bone: '#22262a', friso: '#e5322d', chapeu: 'aba-reta' } },
    { id: 'touca', nome: 'Touca cinza', preco: 60, cores: ['#6d757c', '#8f979e'], visual: { bone: '#6d757c', friso: '#8f979e', chapeu: 'touca' } },
    { id: 'touca-vinho', nome: 'Touca vinho', preco: 60, cores: ['#7d2748', '#a34a6b'], visual: { bone: '#7d2748', friso: '#a34a6b', chapeu: 'touca' } },
  ],
  capacete: [
    { id: 'branco', nome: 'Fechado branco', preco: 0, cores: ['#fff8ec', '#ff5a3c'], visual: { capacete: '#fff8ec', friso: '#ff5a3c' } },
    { id: 'preto', nome: 'Fechado preto', preco: 150, cores: ['#1d2023', '#8d9599'], visual: { capacete: '#1d2023', friso: '#8d9599' } },
    { id: 'azul', nome: 'Fechado azul', preco: 180, cores: ['#1769d2', '#ffd34d'], visual: { capacete: '#1769d2', friso: '#ffd34d' } },
    { id: 'aberto-preto', nome: 'Aberto preto', preco: 120, cores: ['#22262a', '#c9ccc9'], visual: { capacete: '#22262a', friso: '#c9ccc9', casco: 'aberto' } },
    { id: 'aberto-creme', nome: 'Aberto creme', preco: 160, cores: ['#ead9b0', '#7a4630'], visual: { capacete: '#ead9b0', friso: '#7a4630', casco: 'aberto' } },
    { id: 'trilha-verde', nome: 'Trilha verde', preco: 420, cores: ['#3fae49', '#22262a'], visual: { capacete: '#3fae49', friso: '#22262a', casco: 'trilha' } },
    { id: 'trilha-rosa', nome: 'Trilha rosa', preco: 420, cores: ['#e84f93', '#f4f4f0'], visual: { capacete: '#e84f93', friso: '#f4f4f0', casco: 'trilha' } },
    { id: 'dourado', nome: 'Fechado dourado', preco: 900, cores: ['#d9a21b', '#1d2023'], visual: { capacete: '#d9a21b', friso: '#1d2023' } },
  ],
  oculos: [
    { id: 'nada', nome: 'Sem óculos', preco: 0, cores: ['#d8d2c4'], visual: {} },
    { id: 'escuro', nome: 'Escuro', preco: 50, cores: ['#17191c'], visual: { oculos: '#17191c' } },
    { id: 'espelhado', nome: 'Espelhado azul', preco: 130, cores: ['#2f8fe8'], visual: { oculos: '#2f8fe8' } },
    { id: 'laranja', nome: 'Espelhado laranja', preco: 130, cores: ['#ff7a1c'], visual: { oculos: '#ff7a1c' } },
  ],
  corrente: [
    { id: 'nada', nome: 'Sem corrente', preco: 0, cores: ['#d8d2c4'], visual: {} },
    { id: 'prata', nome: 'Prateada', preco: 200, cores: ['#cfd5d8'], visual: { corrente: '#cfd5d8' } },
    { id: 'dourada', nome: 'Dourada', preco: 600, cores: ['#f0b429'], visual: { corrente: '#f0b429' } },
  ],
  pele: [
    { id: 'tom-3', nome: 'Tom 3', preco: 0, cores: ['#a8693f'], visual: { pele: '#a8693f' } },
    { id: 'tom-1', nome: 'Tom 1', preco: 0, cores: ['#e3b48f'], visual: { pele: '#e3b48f' } },
    { id: 'tom-2', nome: 'Tom 2', preco: 0, cores: ['#c58a5e'], visual: { pele: '#c58a5e' } },
    { id: 'tom-4', nome: 'Tom 4', preco: 0, cores: ['#8d5532'], visual: { pele: '#8d5532' } },
    { id: 'tom-5', nome: 'Tom 5', preco: 0, cores: ['#6f4027'], visual: { pele: '#6f4027' } },
    { id: 'tom-6', nome: 'Tom 6', preco: 0, cores: ['#4d2c1b'], visual: { pele: '#4d2c1b' } },
  ],
  cabelo: [
    { id: 'curto', nome: 'Curto', preco: 0, cores: ['#d8d2c4'], visual: {} },
    { id: 'raspado', nome: 'Raspado', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'raspado' } },
    { id: 'black', nome: 'Black', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'black' } },
    { id: 'trancas', nome: 'Tranças', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'trancas' } },
    { id: 'comprido', nome: 'Comprido', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'comprido' } },
  ],
  corCabelo: [
    { id: 'castanho', nome: 'Castanho', preco: 0, cores: ['#2a1c14'], visual: { cabelo: '#2a1c14' } },
    { id: 'preto', nome: 'Preto', preco: 0, cores: ['#121111'], visual: { cabelo: '#121111' } },
    { id: 'ruivo', nome: 'Ruivo', preco: 0, cores: ['#8a3f1c'], visual: { cabelo: '#8a3f1c' } },
    { id: 'grisalho', nome: 'Grisalho', preco: 0, cores: ['#b9b4ad'], visual: { cabelo: '#b9b4ad' } },
    { id: 'loiro', nome: 'Descolorido', preco: 40, cores: ['#ecd282'], visual: { cabelo: '#ecd282' } },
    { id: 'azul', nome: 'Azul', preco: 60, cores: ['#2a6fe0'], visual: { cabelo: '#2a6fe0' } },
  ],
};

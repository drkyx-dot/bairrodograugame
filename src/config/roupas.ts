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

export type Categoria = 'camisa' | 'baixo' | 'pes' | 'cabeca' | 'capacete' | 'oculos' | 'corrente' | 'brinco' | 'pele' | 'cabelo' | 'corCabelo' | 'barba';

/** Ordem das abas. `rosto`: a câmera chega perto; `comCapacete`: aparece de capacete; `soPara`: só este corpo usa. */
export const CATEGORIAS: Readonly<Record<Categoria, { nome: string; rosto?: true; comCapacete?: true; soPara?: 'masculino' }>> = {
  camisa: { nome: 'Camisa' },
  baixo: { nome: 'Bermuda e calça' },
  pes: { nome: 'Calçado' },
  cabeca: { nome: 'Boné e touca', rosto: true },
  capacete: { nome: 'Capacete', rosto: true, comCapacete: true },
  oculos: { nome: 'Óculos', rosto: true },
  corrente: { nome: 'Corrente' },
  brinco: { nome: 'Brinco', rosto: true },
  cabelo: { nome: 'Corte', rosto: true },
  corCabelo: { nome: 'Cor do cabelo', rosto: true },
  barba: { nome: 'Barba', rosto: true, soPara: 'masculino' },
  pele: { nome: 'Tom de pele', rosto: true },
};

type Lista = readonly [Roupa, ...Roupa[]];

const pano = (id: string, nome: string, preco: number, camisa: string, faixa: string, molde: NonNullable<Aparencia['molde']>, extra: Aparencia = {}): Roupa => ({
  id, nome, preco, cores: [camisa, faixa], visual: { camisa, faixa, molde, ...extra },
});

export const ROUPAS: Readonly<Record<Categoria, Lista>> = {
  camisa: [
    pano('corta-vento', 'Corta-vento do grau', 0, '#1b1d20', '#474c52', 'corta-vento'),
    pano('vento-aberto', 'Corta-vento aberto', 0, '#1b1d20', '#474c52', 'vento-aberto'),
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
    pano('lisa-cinza', 'Camiseta cinza lisa', 0, '#7d848a', '#7d848a', 'lisa'),
    pano('roda', 'Camiseta da roda', 80, '#22262a', '#f4f2ec', 'lisa', { estampa: 'roda' }),
    pano('roda-branca', 'Camiseta da roda branca', 80, '#f4f2ec', '#c92f2a', 'lisa', { estampa: 'roda' }),
    pano('tie-dye', 'Tie-dye', 110, '#7a2bbf', '#22b8d6', 'lisa', { estampa: 'tie-dye' }),
    pano('por-do-sol', 'Pôr do sol', 110, '#f2b705', '#d6248a', 'lisa', { estampa: 'degrade' }),
    pano('camuflada', 'Camiseta camuflada', 130, '#4f5a36', '#8c8a5e', 'lisa', { estampa: 'camuflado' }),
    pano('florida-azul', 'Florida azul', 160, '#1f4f8f', '#f4f2ec', 'social', { estampa: 'floral' }),
    pano('florida-vermelha', 'Florida vermelha', 160, '#b3262d', '#ffd34d', 'social', { estampa: 'floral' }),
    pano('xadrez', 'Camisa xadrez', 170, '#a3262b', '#17191c', 'social', { estampa: 'xadrez' }),
    pano('social-branca', 'Social branca', 150, '#f4f2ec', '#c9ccc9', 'social'),
    pano('regata-preta', 'Regata preta', 50, '#1d2023', '#3a4046', 'regata'),
    pano('time-vila', 'Estrela da Vila', 180, '#1f7a45', '#f4f4f0', 'time'),
    pano('moletom-preto', 'Moletom preto', 240, '#1d2023', '#e5322d', 'moletom'),
    pano('vento-vermelho', 'Corta-vento vermelho', 320, '#9c1f24', '#f4f4f0', 'corta-vento'),
    pano('vento-azul', 'Corta-vento azul', 320, '#173f7a', '#22d3ff', 'corta-vento'),
  ],
  baixo: [
    { id: 'jeans-rasgado', nome: 'Jeans rasgado', preco: 0, cores: ['#3d618c'], visual: { calca: '#3d618c', perna: '#3d618c', barra: 'jeans', rasgado: true } },
    { id: 'skinny-rasgado', nome: 'Skinny rasgado', preco: 0, cores: ['#41658f'], visual: { calca: '#41658f', perna: '#41658f', barra: 'skinny', rasgado: true } },
    { id: 'skinny', nome: 'Calça skinny', preco: 0, cores: ['#2c4566'], visual: { calca: '#2c4566', perna: '#2c4566', barra: 'skinny' } },
    { id: 'skinny-preta', nome: 'Skinny preta', preco: 140, cores: ['#212428'], visual: { calca: '#212428', perna: '#212428', barra: 'skinny' } },
    { id: 'bermuda', nome: 'Bermuda', preco: 0, cores: ['#29384f'], visual: { calca: '#29384f' } },
    { id: 'bermuda-caqui', nome: 'Bermuda cáqui', preco: 0, cores: ['#a08a62'], visual: { calca: '#a08a62' } },
    { id: 'jeans', nome: 'Calça jeans', preco: 0, cores: ['#34567f'], visual: { calca: '#34567f', perna: '#34567f', barra: 'jeans' } },
    { id: 'bermuda-praia', nome: 'Bermuda de praia', preco: 70, cores: ['#ff7a3c'], visual: { calca: '#ff7a3c' } },
    { id: 'jeans-preto', nome: 'Jeans preto', preco: 140, cores: ['#24282c'], visual: { calca: '#24282c', perna: '#24282c', barra: 'jeans' } },
    { id: 'jeans-claro', nome: 'Jeans lavado', preco: 140, cores: ['#86a3c0'], visual: { calca: '#86a3c0', perna: '#86a3c0', barra: 'jeans' } },
    { id: 'moletom', nome: 'Calça de moletom', preco: 110, cores: ['#7d848a'], visual: { calca: '#7d848a', perna: '#7d848a', barra: 'moletom' } },
    { id: 'moletom-preta', nome: 'Moletom esportivo', preco: 160, cores: ['#1d2023'], visual: { calca: '#1d2023', perna: '#1d2023', barra: 'moletom' } },
    { id: 'bermuda-preta', nome: 'Bermuda preta', preco: 0, cores: ['#1d2023'], visual: { calca: '#1d2023' } },
    { id: 'bermuda-camuflada', nome: 'Bermuda camuflada', preco: 90, cores: ['#4f5a36', '#8c8a5e'], visual: { calca: '#4f5a36', estampaCalca: 'camuflado' } },
    { id: 'bermuda-xadrez', nome: 'Bermuda xadrez', preco: 90, cores: ['#2f4a6d', '#7f97b5'], visual: { calca: '#2f4a6d', estampaCalca: 'xadrez' } },
    { id: 'bermuda-florida', nome: 'Bermuda florida', preco: 90, cores: ['#0f6f7c', '#4fb4bf'], visual: { calca: '#0f6f7c', estampaCalca: 'floral' } },
    { id: 'cargo-verde', nome: 'Cargo verde', preco: 190, cores: ['#59613f'], visual: { calca: '#59613f', perna: '#59613f', barra: 'cargo' } },
    { id: 'cargo-preta', nome: 'Cargo preta', preco: 190, cores: ['#202326'], visual: { calca: '#202326', perna: '#202326', barra: 'cargo' } },
    { id: 'cargo-camuflada', nome: 'Cargo camuflada', preco: 230, cores: ['#5a5340', '#96896a'], visual: { calca: '#5a5340', perna: '#5a5340', barra: 'cargo', estampaCalca: 'camuflado' } },
    { id: 'jeans-preto-rasgado', nome: 'Jeans preto rasgado', preco: 180, cores: ['#26292d'], visual: { calca: '#26292d', perna: '#26292d', barra: 'jeans', rasgado: true } },
  ],
  pes: [
    { id: 'tenis-cinza', nome: 'Tênis cinza e branco', preco: 0, cores: ['#8a8783', '#f1f0ec'], visual: { tenis: '#8a8783', sola: '#f1f0ec', doisTons: true } },
    { id: 'tenis', nome: 'Tênis branco', preco: 0, cores: ['#f4f4f0', '#d9573f'], visual: { tenis: '#f4f4f0', sola: '#d9573f' } },
    { id: 'chinelo', nome: 'Chinelo', preco: 0, cores: ['#1769d2', '#f4f4f0'], visual: { tenis: '#1769d2', sola: '#f4f4f0', calcado: 'chinelo' } },
    { id: 'chinelo-preto', nome: 'Chinelo preto', preco: 40, cores: ['#f2b705', '#22262a'], visual: { tenis: '#f2b705', sola: '#22262a', calcado: 'chinelo' } },
    { id: 'tenis-preto', nome: 'Tênis preto', preco: 150, cores: ['#22262a', '#f4f4f0'], visual: { tenis: '#22262a', sola: '#f4f4f0' } },
    { id: 'tenis-mola', nome: 'Tênis de mola', preco: 420, cores: ['#d6e23a', '#7a2bbf'], visual: { tenis: '#d6e23a', sola: '#7a2bbf' } },
    { id: 'cano-alto', nome: 'Cano alto', preco: 260, cores: ['#c92f2a', '#f4f4f0'], visual: { tenis: '#c92f2a', sola: '#f4f4f0', calcado: 'cano-alto' } },
    { id: 'bota', nome: 'Bota de piloto', preco: 380, cores: ['#2b2320', '#17191c'], visual: { tenis: '#2b2320', sola: '#17191c', calcado: 'cano-alto' } },
    { id: 'slide', nome: 'Slide com meia', preco: 60, cores: ['#22262a', '#f4f4f0'], visual: { tenis: '#22262a', sola: '#22262a', calcado: 'slide' } },
    { id: 'slide-vermelho', nome: 'Slide vermelho com meia', preco: 60, cores: ['#c92f2a', '#f4f4f0'], visual: { tenis: '#c92f2a', sola: '#f4f4f0', calcado: 'slide' } },
    { id: 'tenis-vermelho', nome: 'Tênis vermelho', preco: 220, cores: ['#b3262d', '#17191c'], visual: { tenis: '#b3262d', sola: '#17191c', doisTons: true } },
    { id: 'tenis-azul', nome: 'Tênis azul e branco', preco: 220, cores: ['#1f5fd6', '#f4f4f0'], visual: { tenis: '#1f5fd6', sola: '#f4f4f0', doisTons: true } },
    { id: 'cano-alto-branco', nome: 'Cano alto branco', preco: 260, cores: ['#f4f4f0', '#d9dcd8'], visual: { tenis: '#f4f4f0', sola: '#d9dcd8', calcado: 'cano-alto' } },
  ],
  cabeca: [
    { id: 'nada', nome: 'Nada', preco: 0, cores: ['#d8d2c4'], visual: { chapeu: 'nada' } },
    { id: 'bone', nome: 'Boné coral', preco: 0, cores: ['#ff5a3c'], visual: { bone: '#ff5a3c' } },
    { id: 'bone-tras', nome: 'Boné para trás', preco: 0, cores: ['#24282c'], visual: { bone: '#24282c', chapeu: 'bone-tras' } },
    { id: 'aba-reta', nome: 'Aba reta', preco: 90, cores: ['#1f8a4c', '#ffd34d'], visual: { bone: '#1f8a4c', friso: '#ffd34d', chapeu: 'aba-reta' } },
    { id: 'aba-reta-preta', nome: 'Aba reta preta', preco: 90, cores: ['#22262a', '#e5322d'], visual: { bone: '#22262a', friso: '#e5322d', chapeu: 'aba-reta' } },
    { id: 'touca', nome: 'Touca cinza', preco: 60, cores: ['#6d757c', '#8f979e'], visual: { bone: '#6d757c', friso: '#8f979e', chapeu: 'touca' } },
    { id: 'touca-vinho', nome: 'Touca vinho', preco: 60, cores: ['#7d2748', '#a34a6b'], visual: { bone: '#7d2748', friso: '#a34a6b', chapeu: 'touca' } },
    { id: 'bone-preto', nome: 'Boné preto', preco: 40, cores: ['#1d2023'], visual: { bone: '#1d2023' } },
    { id: 'bone-tras-branco', nome: 'Boné branco para trás', preco: 40, cores: ['#f4f2ec'], visual: { bone: '#f4f2ec', friso: '#c9ccc9', chapeu: 'bone-tras' } },
    { id: 'aba-reta-azul', nome: 'Aba reta azul', preco: 90, cores: ['#1f4f8f', '#f4f4f0'], visual: { bone: '#1f4f8f', friso: '#f4f4f0', chapeu: 'aba-reta' } },
    { id: 'pescador', nome: 'Chapéu de pescador', preco: 80, cores: ['#a08a62', '#7a6845'], visual: { bone: '#a08a62', friso: '#7a6845', chapeu: 'pescador' } },
    { id: 'pescador-preto', nome: 'Pescador preto', preco: 80, cores: ['#22262a', '#e5322d'], visual: { bone: '#22262a', friso: '#e5322d', chapeu: 'pescador' } },
    { id: 'bandana', nome: 'Bandana vermelha', preco: 30, cores: ['#b3262d', '#8a1c22'], visual: { bone: '#b3262d', friso: '#8a1c22', chapeu: 'bandana' } },
    { id: 'bandana-preta', nome: 'Bandana preta', preco: 30, cores: ['#22262a', '#3a4046'], visual: { bone: '#22262a', friso: '#3a4046', chapeu: 'bandana' } },
  ],
  capacete: [
    { id: 'grafite', nome: 'Fechado grafite', preco: 0, cores: ['#2b2e32', '#8b9298'], visual: { capacete: '#2b2e32', friso: '#8b9298' } },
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
    { id: 'lupa', nome: 'Lupa azul', preco: 380, cores: ['#1f6fe8', '#e9e4da'], visual: { oculos: '#1f6fe8', modeloOculos: 'lupa' } },
    { id: 'lupa-rubi', nome: 'Lupa rubi', preco: 380, cores: ['#c0262d', '#e9e4da'], visual: { oculos: '#c0262d', modeloOculos: 'lupa' } },
    { id: 'redondo', nome: 'Redondo', preco: 90, cores: ['#24282c', '#e9e4da'], visual: { oculos: '#24282c', modeloOculos: 'redondo' } },
  ],
  corrente: [
    { id: 'nada', nome: 'Sem corrente', preco: 0, cores: ['#d8d2c4'], visual: {} },
    { id: 'pingente', nome: 'Correntinha', preco: 0, cores: ['#cfd5d8'], visual: { corrente: '#cfd5d8', modeloCorrente: 'delicada' } },
    { id: 'prata', nome: 'Prateada', preco: 200, cores: ['#cfd5d8'], visual: { corrente: '#cfd5d8' } },
    { id: 'dourada', nome: 'Dourada', preco: 600, cores: ['#f0b429'], visual: { corrente: '#f0b429' } },
    { id: 'cordao-prata', nome: 'Cordão grosso de prata', preco: 900, cores: ['#cfd5d8'], visual: { corrente: '#cfd5d8', modeloCorrente: 'grossa' } },
    { id: 'cordao-ouro', nome: 'Cordão grosso dourado', preco: 2500, cores: ['#f0b429'], visual: { corrente: '#f0b429', modeloCorrente: 'grossa' } },
  ],
  brinco: [
    { id: 'nada', nome: 'Sem brinco', preco: 0, cores: ['#d8d2c4'], visual: {} },
    { id: 'argola', nome: 'Argola prateada', preco: 0, cores: ['#cfd5d8'], visual: { brinco: '#cfd5d8', modeloBrinco: 'argola' } },
    { id: 'argola-dourada', nome: 'Argola dourada', preco: 180, cores: ['#f0b429'], visual: { brinco: '#f0b429', modeloBrinco: 'argola' } },
    { id: 'prata', nome: 'Prateado', preco: 60, cores: ['#cfd5d8'], visual: { brinco: '#cfd5d8' } },
    { id: 'dourado', nome: 'Dourado', preco: 150, cores: ['#f0b429'], visual: { brinco: '#f0b429' } },
    { id: 'azul', nome: 'Pedra azul', preco: 220, cores: ['#2f8fe8'], visual: { brinco: '#2f8fe8' } },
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
    { id: 'degrade', nome: 'Degradê', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'degrade' } },
    { id: 'curto', nome: 'Curto', preco: 0, cores: ['#d8d2c4'], visual: {} },
    { id: 'raspado', nome: 'Raspado', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'raspado' } },
    { id: 'black', nome: 'Black', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'black' } },
    { id: 'trancas', nome: 'Tranças', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'trancas' } },
    { id: 'comprido', nome: 'Comprido', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'comprido' } },
    { id: 'nago', nome: 'Trança nagô', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'nago' } },
    { id: 'dreads', nome: 'Dreads', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'dreads' } },
    { id: 'cacheado', nome: 'Cacheado', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'cacheado' } },
    { id: 'topete', nome: 'Topete', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'topete' } },
    { id: 'moicano', nome: 'Moicano', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'moicano' } },
    { id: 'cachos-longos', nome: 'Cachos longos', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'cachos-longos' } },
    { id: 'coque', nome: 'Coque', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'coque' } },
    { id: 'rabo', nome: 'Rabo de cavalo', preco: 0, cores: ['#d8d2c4'], visual: { corte: 'rabo' } },
  ],
  barba: [
    { id: 'cavanhaque', nome: 'Cavanhaque', preco: 0, cores: ['#d8d2c4'], visual: { barba: 'cavanhaque' } },
    { id: 'nenhuma', nome: 'Sem barba', preco: 0, cores: ['#d8d2c4'], visual: {} },
    { id: 'cheia', nome: 'Barba cheia', preco: 0, cores: ['#d8d2c4'], visual: { barba: 'cheia' } },
    { id: 'bigode', nome: 'Bigode', preco: 0, cores: ['#d8d2c4'], visual: { barba: 'bigode' } },
  ],
  corCabelo: [
    { id: 'preto', nome: 'Preto', preco: 0, cores: ['#121111'], visual: { cabelo: '#121111' } },
    { id: 'castanho', nome: 'Castanho', preco: 0, cores: ['#2a1c14'], visual: { cabelo: '#2a1c14' } },
    { id: 'castanho-claro', nome: 'Castanho claro', preco: 0, cores: ['#5b3520'], visual: { cabelo: '#5b3520' } },
    { id: 'ruivo', nome: 'Ruivo', preco: 0, cores: ['#8a3f1c'], visual: { cabelo: '#8a3f1c' } },
    { id: 'grisalho', nome: 'Grisalho', preco: 0, cores: ['#b9b4ad'], visual: { cabelo: '#b9b4ad' } },
    { id: 'loiro', nome: 'Descolorido', preco: 40, cores: ['#ecd282'], visual: { cabelo: '#ecd282' } },
    { id: 'azul', nome: 'Azul', preco: 60, cores: ['#2a6fe0'], visual: { cabelo: '#2a6fe0' } },
    { id: 'platinado', nome: 'Platinado', preco: 60, cores: ['#e9e4d8'], visual: { cabelo: '#e9e4d8' } },
    { id: 'rosa', nome: 'Rosa', preco: 60, cores: ['#e84f93'], visual: { cabelo: '#e84f93' } },
    { id: 'vermelho', nome: 'Vermelho', preco: 60, cores: ['#b81f27'], visual: { cabelo: '#b81f27' } },
    { id: 'verde', nome: 'Verde', preco: 60, cores: ['#2fae5a'], visual: { cabelo: '#2fae5a' } },
    { id: 'roxo', nome: 'Roxo', preco: 60, cores: ['#6a2bb0'], visual: { cabelo: '#6a2bb0' } },
  ],
};

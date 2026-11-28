import { normalizeText } from './text'

/**
 * Sugestão de categoria por palavras-chave do nome impresso na nota.
 * É só um ponto de partida: o usuário confirma na conferência, e as próximas
 * compras do mesmo produto reaproveitam a categoria escolhida.
 */
const RULES: [RegExp, string][] = [
  [/\b(dipirona|paracetamol|ibuprofeno|amoxicilina|losartana|omeprazol|dorflex|neosaldina|cp|cpr|comp|comprimidos?|caps|capsulas?|xarope|pomada|gotas|medic)/, 'cat-farmacia'],
  [/\b(racao|petisco p\/? ?(cao|gato)|areia (sanitaria|gato)|pet\b|whiskas|pedigree|golden)/, 'cat-pet'],
  [/\b(deterg|sabao|lava ?roupa|amaciante|alvejante|agua sanitaria|desinf|limpador|multiuso|esponja|bucha|pano|saco (de )?lixo|veja|ype|omo|limpol|cloro|lustra)/, 'cat-limpeza'],
  [/\b(sabonete|shampoo|xampu|condicionador|creme dent|pasta dent|escova dent|fio dental|desodorante|papel hig|absorvente|fralda|barbeador|aparelho barbear|hidratante|protetor solar|cotonete|algodao)/, 'cat-higiene'],
  [/\b(refri|refrigerante|suco|agua mineral|agua s\/? ?gas|agua c\/? ?gas|cerveja|cerv|vinho|espumante|energetico|cha pronto|isotonico|coca|guarana|pepsi|vodka|cachaca|whisky)/, 'cat-bebidas'],
  [/\b(leite|iogurte|iog|queijo|mussarela|muss|presunto|requeijao|manteiga|margarina|nata|creme de leite|mortadela|salame|apresuntado|ricota|coalhada)/, 'cat-laticinios'],
  [/\b(carne|bov|bovina|frango|fgo|peito|coxa|sobrecoxa|file|alcatra|patinho|acem|costela|picanha|maminha|linguica|lingui|salsicha|porco|suin|pernil|bisteca|peixe|tilapia|salmao|camarao|guisado|carne moida)/, 'cat-carnes'],
  [/\b(pao|paes|bisnaga|cuca|bolo|sonho|croissant|torrada|biscoito caseiro)/, 'cat-padaria'],
  [/\b(banana|maca|laranja|limao|mamao|melancia|melao|uva|abacaxi|morango|manga|pera|kiwi|tomate|batata|cebola|alho|cenoura|alface|rucula|repolho|brocolis|couve|abobora|abobrinha|pepino|pimentao|chuchu|beterraba|mandioca|aipim|ovos?)\b/, 'cat-hortifruti'],
  [/\b(lampada|pilha|vela|fosforo|isqueiro|copo desc|prato desc|guardanapo|papel toalha|papel alum|filme pvc|pote|panela|toalha)/, 'cat-casa'],
  [/\b(arroz|feijao|acucar|cafe|farinha|macarrao|massa|oleo|azeite|sal\b|molho|extrato|milho|ervilha|atum|sardinha|biscoito|bolacha|achocolatado|cereal|aveia|granola|tempero|vinagre|maionese|ketchup|mostarda|fermento|gelatina|chocolate|bala|erva mate|erva|polenta|lentilha|grao de bico|pipoca)/, 'cat-mercearia'],
]

export function guessCategory(rawName: string): string | null {
  const text = normalizeText(rawName)
  for (const [re, id] of RULES) if (re.test(text)) return id
  return null
}

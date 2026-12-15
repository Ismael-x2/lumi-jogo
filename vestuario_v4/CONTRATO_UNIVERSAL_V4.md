# Contrato universal V5 (compatível com a base V2 / schema 4)
Canvas 1128×1394, âncora 536,1392, origem 0,0; quatro poses oficiais. IDs/slots originais.
- Roupas anatômicas substituem superior, inferior ou pés; `integratedParts` ou `parts`, nunca ambos.
- Casaco com camisa: `withInnerIntegratedParts`/`withInnerParts`, camisa `withOuterParts`, `innerClip` opcional aplicado exclusivamente ao tecido interno. O pescoço está na região superior, não na máscara.
- Acessórios da cabeça podem ser pré-compostos quando todos os acessórios são conhecidos; para misturas entre coleções, compor uma única cabeça em camadas, mantendo pescoço e torso independentes.
- Não bloquear por coleção. Não garantir encaixe de arte futura sem teste visual. Validar posse/slot e não desequipar automaticamente ao mudar pose.
- Dança anterior é backup e não foi atualizada.

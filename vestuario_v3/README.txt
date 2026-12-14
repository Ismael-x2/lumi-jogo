VESTIÁRIO V3 — POR MEMBROS E POSES
1. Extraia o ZIP. Leia PROMPT_IMPLEMENTACAO.txt e CONTRATO_ROUPAS_V3.md.
2. Para ver a prévia local, execute nesta pasta: python -m http.server 8000
   Abra http://localhost:8000. O teste por membros usa somente recortes de referência, não roupas novas.
3. Para cadastrar itens, use MODELO_ITEM_CASACO.json como exemplo e edite catalogo.mjs, ou conecte o catálogo do servidor. O modelo pending não está no catálogo.
4. Teste a lógica com Node: node testes.mjs
5. Use o pacote para atualizar o game existente, não para substituir o projeto inteiro.

Base: quatro imagens aprovadas, preservadas byte a byte. Divisões dos membros são guias de pixels visíveis, não rig; validar cada nova roupa. Catálogo vazio. A nova pose de braços cruzados não está incluída. Não há integração direta ao servidor real nesta entrega.

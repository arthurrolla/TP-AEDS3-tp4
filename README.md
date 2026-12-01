# TP4 — Visualização de CRUD em arquivo

## Integrantes
- Arthur Soares Rolla
- Gabriel Lucas Santos Moura
- Lucas Santiago Pereira
- Matheus Arantes Coimbra

## Descrição do sistema

Este projeto foi desenvolvido para o quarto trabalho prático da disciplina de Algoritmos e Estruturas de Dados III da PUC Minas. Seu objetivo é auxiliar estudantes na compreensão de como registros são armazenados e manipulados em um arquivo, por meio de uma visualização interativa dos bytes. A aplicação utiliza HTML, CSS e JavaScript e permite incluir, consultar, alterar e excluir produtos. Cada produto possui ID, nome, descrição, preço e quantidade.

O arquivo é representado por um vetor de bytes, sobre o qual são realizadas as operações do CRUD. Esse vetor é salvo no LocalStorage do navegador, permitindo recuperar os dados ao reabrir a aplicação, sem a necessidade de criar um arquivo físico. A visualização identifica o cabeçalho, os registros e seus campos, apresentando as posições e os valores dos bytes. Também permite consultar detalhes dos campos e acompanhar as regiões lidas ou escritas durante as operações.

Por se tratar de um projeto extensionista, a aplicação tem como público-alvo alunos que estejam cursando ou já tenham cursado AEDs III. A avaliação com esse público busca verificar se a ferramenta facilita a compreensão do armazenamento em arquivos e se sua interface é fácil de utilizar.

## Estrutura do projeto

### Produto — produto.js

A classe `Produto` representa os dados de cada produto: ID, nome, descrição, preço e quantidade. O método `serializar()` converte esses campos em um vetor de bytes, enquanto `deserializar()` reconstrói o produto a partir dos bytes de um registro. A classe também valida os valores dos campos e fornece suas posições e tamanhos pelo método `campos()`, utilizado na visualização.

### Conversões — conversoes.js e conversoes/ByteStream.js

O arquivo `conversoes.js` adapta o uso da biblioteca `ByteStream.js`, indicada pelo professor, para converter números inteiros, números decimais e textos em bytes e realizar a leitura desses valores. Os textos são armazenados em UTF-8, precedidos por dois bytes que indicam o tamanho do conteúdo em bytes. As funções de conversão são utilizadas pela classe `Produto` na escrita e na leitura dos registros.

### Armazenamento — armazenamento.js

A classe `Armazenamento` salva e recupera o vetor de bytes no LocalStorage do navegador. Como o LocalStorage armazena texto, o vetor é convertido para uma representação JSON de números inteiros entre 0 e 255. Ao carregar os dados, a classe verifica esse formato e reconstrói um `Uint8Array`. O conteúdo persistido representa os bytes do arquivo, e não uma lista de objetos de produtos.

### CRUD — arquivoProdutos.js

A classe `ArquivoProdutos` gerencia o arquivo simulado e executa as operações de inclusão, consulta, alteração, exclusão e listagem. Ela controla a geração de IDs, percorre os registros e mantém uma lista de espaços livres para reaproveitamento. Também registra as posições lidas e escritas durante cada operação, disponibilizando essas informações para a visualização. Os objetos de produtos retornados nas consultas são reconstruídos a partir dos bytes, e o vetor de bytes permanece como a base das operações e da persistência.

### Visualização — visualizacao.js e visualizacao.css

A classe `Visualizacao` apresenta os bytes do arquivo organizados em cabeçalho, registros e campos. Cada byte mostra sua posição, seu valor decimal e a indicação de leitura ou escrita na operação apresentada. Ao selecionar um byte, o usuário pode consultar o nome e o valor interpretado do campo, seu intervalo de posições e o valor hexadecimal do byte selecionado. O arquivo `visualizacao.css` define as cores, a organização dos blocos e os destaques de seleção, leitura, escrita e registros excluídos.

### Integração da visualização — integracaoVisualizacao.js

A função `descreverCamposProduto()` conecta a estrutura de `Produto` à classe `Visualizacao`. Ela interpreta os dados do registro e adapta as informações de cada campo para o formato esperado pela visualização. Quando o espaço reservado ao registro é maior que os dados do produto, a função também identifica os bytes de preenchimento, exibidos separadamente.

### Interface — index.html, scripts/app.js e styles/app.css

O arquivo `index.html` organiza os formulários de cadastro, consulta e edição, a listagem dos produtos ativos e a área de visualização dos bytes. O arquivo `app.js` conecta as ações da interface às operações de `ArquivoProdutos` e atualiza a visualização após cada operação. Também realiza a validação das entradas, apresenta mensagens de sucesso e erro e solicita confirmação antes da exclusão. A interface permite filtrar a lista por nome ou descrição, cancelar uma edição e identificar o registro relacionado à operação realizada. O arquivo `app.css` organiza os formulários e a visualização, adaptando a disposição dos elementos à largura da tela.

## Funcionalidades implementadas

### Inclusão de produtos

A inclusão gera um ID sequencial e converte os campos do produto em bytes. O registro é gravado em um espaço livre compatível ou acrescentado ao final do arquivo. O último ID gerado é atualizado no cabeçalho, e o vetor resultante é salvo no LocalStorage.

### Consulta e listagem

A consulta por ID percorre os registros do arquivo, ignorando os excluídos, até encontrar o produto solicitado. A listagem também percorre o vetor e retorna os produtos ativos. Em ambos os casos, os dados apresentados são reconstruídos a partir dos bytes armazenados.

### Alteração de produtos

Quando os novos dados cabem no espaço reservado, o registro é atualizado na mesma posição, e os bytes restantes são preenchidos com zeros. Se os dados ultrapassam esse espaço, o registro antigo é marcado como excluído, e o conteúdo atualizado é gravado em outro espaço compatível ou no final do arquivo. O ID do produto é preservado.

### Exclusão de produtos

A exclusão é lógica: a lápide do registro é marcada como excluída, e ele deixa de aparecer nas consultas e listagens de produtos ativos. Os dados são zerados, e os primeiros oito bytes da área liberada passam a armazenar o endereço do próximo espaço livre. Assim, o espaço permanece no arquivo e pode ser reutilizado em uma inclusão posterior.

### Reaproveitamento de espaços

O cabeçalho mantém o endereço do primeiro registro livre. Cada espaço livre contém um ponteiro para o próximo, formando uma lista encadeada dentro do próprio vetor de bytes. O valor -1 indica o fim da lista ou a ausência de espaços livres. Para reaproveitar um espaço, o CRUD verifica se ele comporta os novos dados e se a sobra é inferior a 50 bytes. Quando um espaço é escolhido, ele é retirado da lista de livres e marcado como ativo.

### Persistência dos dados

Após as operações que modificam o arquivo, o vetor de bytes é salvo no LocalStorage. Na inicialização, os bytes são recuperados, preservando os registros, os IDs e a organização dos espaços livres.

### Visualização das operações

A visualização diferencia os campos por cores e apresenta as posições e os valores dos bytes. Os registros excluídos são identificados, e os espaços de preenchimento são mostrados separadamente. As posições acessadas recebem as marcações L para leitura, E para escrita e L/E quando ocorrem os dois tipos de acesso. Também é possível consultar a sequência de acessos da operação. Quando uma alteração exige a mudança de posição de um registro, uma mensagem informa os endereços anterior e novo.

## Telas do sistema

### Inclusão e visualização dos bytes

Cadastro de um produto com reaproveitamento de espaço livre e destaque dos bytes acessados.

![Inclusão de produto](imagens/cadastro_visualizacao.png)

### Alteração com mudança de posição

Alteração que aumenta o tamanho do registro, exigindo sua mudança de posição e preservando o ID do produto.

![Alteração de produto](imagens/alteracao_registro.png)

### Exclusão e liberação de espaço

Exclusão lógica do registro, com atualização da lápide e inclusão do espaço na lista de livres.

![Exclusão de produto](imagens/exclusao_registro.png)

## Avaliação com alunos
A avaliação recebeu respostas de 10 alunos por meio de um formulário, após um roteiro de uso da aplicação. Foram apresentadas oito afirmações com notas de 1 a 5, sendo 1 “Discordo totalmente” e 5 “Concordo totalmente”, além de um campo opcional para dificuldades e sugestões.

| Aspecto avaliado | Média |
|---|---:|
| Compreensão dos campos em bytes | 4,9 |
| Posições e tamanhos dos campos | 5,0 |
| Destaques de leitura e escrita | 4,6 |
| Compreensão do espaço após alteração ou exclusão | 4,6 |
| Facilidade de encontrar as funções do CRUD | 5,0 |
| Realização das tarefas sem ajuda | 4,9 |
| Clareza das mensagens | 4,3 |
| Localização do registro na visualização | 4,7 |

Todas as afirmações receberam 10 respostas. Os resultados indicam uma percepção favorável dos participantes, principalmente quanto à apresentação das posições e dos tamanhos dos campos e à facilidade de encontrar as operações do CRUD. A clareza das mensagens apresentou a menor média. Os dois comentários recebidos sugeriram melhorar a visibilidade do resultado das operações durante a rolagem, e um deles também propôs permitir recolher campos longos. Essas sugestões apontam melhorias para facilitar a navegação. Por se tratar de uma avaliação com um grupo pequeno, os resultados representam a percepção desses participantes, sem permitir generalizações.

## Checklist

- A página web com a visualização interativa do CRUD de produtos foi criada?

  **SIM.**

- Há um vídeo de até 5 minutos demonstrando o uso da visualização?

  **SIM.**

- O trabalho foi criado apenas com HTML, CSS e JS?

  **SIM.**

- O relatório do trabalho foi entregue no APC?

  **SIM.**

- O trabalho está completo e funcionando sem erros de execução?

  **SIM.**

- O trabalho é original e não a cópia de um trabalho de outro grupo?

  **SIM.**

## Vídeo de demonstração

**LINK YOUTUBE:** https://youtu.be/657aN0PQ9pM?is=IbgBiBRkBWNzRSh0
// Interface do CRUD de produtos.
// Liga formulários, listagem e mensagens a ArquivoProdutos e atualiza a
// Visualizacao depois de cada operação. A única persistência é o vetor de
// bytes salvo por Armazenamento, na chave padrão (Armazenamento.CHAVE).
// Dependências: conversoes, Produto, Armazenamento, ArquivoProdutos,
// Visualizacao e descreverCamposProduto (carregados antes por index.html).

(() => {
    "use strict";

    // ---------- Elementos e estado ----------

    const $ = seletor => document.querySelector(seletor);

    const el = {
        mensagem: $("#mensagem"),
        formProduto: $("#form-produto"),
        tituloForm: $("#titulo-form"),
        avisoEdicao: $("#aviso-edicao"),
        idEdicao: $("#id-edicao"),
        nome: $("#nome"),
        descricao: $("#descricao"),
        preco: $("#preco"),
        quantidade: $("#quantidade"),
        btnSalvar: $("#btn-salvar"),
        btnLimpar: $("#btn-limpar"),
        formConsulta: $("#form-consulta"),
        idBusca: $("#id-busca"),
        resultado: $("#resultado-consulta"),
        filtro: $("#filtro"),
        contador: $("#contador"),
        corpoLista: $("#corpo-lista"),
        btnListar: $("#btn-listar"),
        btnReiniciar: $("#btn-reiniciar"),
        painelVis: $("#painel-vis"),
        visualizacao: $("#visualizacao")
    };

    const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

    let arquivo = null;       // simula o arquivo (vetor de bytes)
    let visualizacao = null;
    let editandoId = null;    // ID do produto em edição (null = cadastro novo)
    let idDestaque = null;    // ID da linha destacada na listagem

    // ---------- Mensagens ----------

    function mostrarMensagem(texto, tipo = "info"){
        el.mensagem.textContent = texto;
        el.mensagem.className = "msg msg-" + tipo;
    }

    // ---------- Leitura e validação dos formulários ----------

    function converterPreco(texto){
        let t = texto.trim().replace(/^R\$\s*/i, "");
        if(t === ""){
            throw new Error("Informe o preço (exemplo: 25,90).");
        }
        // Com vírgula, os pontos são separadores de milhar (1.234,56)
        if(t.includes(",")){
            t = t.replace(/\./g, "").replace(",", ".");
        }
        if(!/^\d+(\.\d+)?$/.test(t)){
            throw new Error("Preço inválido. Use apenas números, por exemplo 25,90.");
        }
        return Number(t);
    }

    function converterQuantidade(texto){
        const t = texto.trim();
        if(t === ""){
            throw new Error("Informe a quantidade em estoque.");
        }
        if(!/^\d+$/.test(t)){
            throw new Error("A quantidade deve ser um número inteiro não negativo.");
        }
        return Number(t);
    }

    function converterId(texto){
        const t = texto.trim();
        if(!/^\d+$/.test(t) || Number(t) <= 0){
            throw new Error("Informe um ID inteiro positivo.");
        }
        return Number(t);
    }

    function lerFormulario(){
        return {
            nome: el.nome.value.trim(),
            descricao: el.descricao.value.trim(),
            preco: converterPreco(el.preco.value),
            quantidade: converterQuantidade(el.quantidade.value)
        };
    }

    // ---------- Execução das operações ----------

    // Executa a operação no arquivo e atualiza a visualização.
    // Em caso de erro, relê o arquivo salvo para manter a memória consistente.
    function executar(titulo, operacao){
        try{
            if(!arquivo){
                throw new Error("O arquivo não pôde ser carregado. Use “Reiniciar arquivo”.");
            }

            const resultado = operacao();
            visualizacao.atualizar(arquivo.bytes, resultado, titulo);
            return resultado;
        } catch(erro){
            mostrarMensagem("Erro: " + erro.message, "erro");

            try{
                arquivo = new ArquivoProdutos();
            } catch(_){
                arquivo = null;
            }
            return null;
        }
    }

    // ---------- Inclusão ----------

    function incluir(){
        let dados;
        let tamanhoAntes;

        const r = executar("Inclusão", () => {
            dados = lerFormulario();
            tamanhoAntes = arquivo.bytes.length;
            return arquivo.incluir(new Produto(dados));
        });
        if(!r) return;

        idDestaque = r.id;
        esconderResultado();
        limparFormulario();
        atualizarLista();
        destacar(r.posicao, "Incluído");

        const reaproveitou = r.posicao + 3 + r.tamanho <= tamanhoAntes;
        mostrarMensagem(
            `Produto “${dados.nome}” incluído com ID ${r.id}. ` +
            `Gravado na posição ${r.posicao}, com ${r.tamanho} bytes de dados` +
            (reaproveitou
                ? " (reaproveitando um espaço livre do arquivo)."
                : " (no fim do arquivo)."),
            "sucesso"
        );
        el.nome.focus();
    }

    // ---------- Consulta ----------

    function consultar(id, editar = false){
        idDestaque = id;

        const r = executar(
            editar ? "Consulta para edição" : "Consulta",
            () => arquivo.buscar(id)
        );
        if(!r) return;

        if(!r.sucesso){
            idDestaque = null;
            esconderResultado();
            atualizarLista();
            mostrarMensagem(`Nenhum produto ativo com o ID ${id}.`, "aviso");
            return;
        }

        atualizarLista();
        destacar(r.posicao, "Consultado");
        mostrarResultado(r);

        if(editar){
            iniciarEdicao(r.produto);
            mostrarMensagem(
                `Produto ID ${id} carregado no formulário. Altere os campos e salve.`,
                "info"
            );
            el.nome.focus();
        } else{
            mostrarMensagem(
                `Produto ID ${id} encontrado na posição ${r.posicao}. ` +
                "O registro está destacado na visualização.",
                "sucesso"
            );
        }
    }

    // ---------- Alteração ----------

    function alterar(){
        const id = editandoId;

        const r = executar("Alteração", () =>
            arquivo.alterar(new Produto({ id, ...lerFormulario() }))
        );
        if(!r) return;

        if(!r.sucesso){
            sairDaEdicao();
            atualizarLista();
            mostrarMensagem(
                `Não foi possível alterar: o produto ID ${id} não existe mais no arquivo.`,
                "erro"
            );
            return;
        }

        idDestaque = id;
        sairDaEdicao();
        esconderResultado();
        atualizarLista();
        destacar(r.posicao, "Alterado");

        mostrarMensagem(
            r.movido
                ? `Produto ID ${id} alterado. O registro cresceu e não coube no espaço reservado: ` +
                  `foi movido da posição ${r.posicaoAnterior} para a posição ${r.posicao}, ` +
                  "e o espaço antigo foi liberado."
                : `Produto ID ${id} alterado na própria posição ${r.posicao}: ` +
                  `os novos dados couberam nos ${r.tamanho} bytes reservados.`,
            "sucesso"
        );
    }

    // ---------- Exclusão ----------

    function excluir(id){
        const confirmado = window.confirm(
            `Excluir o produto ID ${id}?\n\n` +
            "O registro receberá uma lápide e seu espaço entrará na lista de espaços livres."
        );
        if(!confirmado) return;

        const r = executar("Exclusão", () => arquivo.excluir(id));
        if(!r) return;

        idDestaque = null;
        esconderResultado();
        if(editandoId === id) sairDaEdicao();
        atualizarLista();

        if(!r.sucesso){
            mostrarMensagem(`Nenhum produto ativo com o ID ${id}.`, "aviso");
            return;
        }

        destacar(r.posicao, "Excluído", true);
        mostrarMensagem(
            `Produto ID ${id} excluído. O registro na posição ${r.posicao} foi marcado ` +
            "com lápide, teve os dados zerados e entrou na lista de espaços livres.",
            "sucesso"
        );
    }

    // ---------- Listagem ----------

    // Percorre o arquivo e mostra as leituras na visualização
    function listarComLeituras(){
        const r = executar("Listagem", () => arquivo.listar());
        if(!r) return;

        idDestaque = null;
        esconderResultado();
        atualizarLista();
        mostrarMensagem(
            `Listagem concluída: ${r.produtos.length} produto(s) ativo(s). ` +
            "O arquivo foi lido do início ao fim, registro por registro (marcas L).",
            "info"
        );
    }

    function normalizar(texto){
        return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    }

    // Redesenha a tabela a partir dos bytes (nenhum objeto é guardado)
    function atualizarLista(){
        el.corpoLista.replaceChildren();
        if(!arquivo){
            el.contador.textContent = "Arquivo indisponível.";
            return;
        }

        let r;
        try{
            r = arquivo.listar();
        } catch(erro){
            mostrarMensagem("Erro ao listar: " + erro.message, "erro");
            return;
        }

        const filtro = normalizar(el.filtro.value.trim());
        const produtos = r.produtos.filter(p =>
            !filtro || normalizar(p.nome + " " + p.descricao).includes(filtro)
        );

        el.contador.textContent = filtro
            ? `${produtos.length} de ${r.produtos.length} produto(s) ativo(s).`
            : `${r.produtos.length} produto(s) ativo(s).`;

        if(produtos.length === 0){
            const linha = document.createElement("tr");
            const celula = criar("td", r.produtos.length === 0
                ? "Nenhum produto cadastrado ainda."
                : "Nenhum produto corresponde ao filtro.", "vazio");
            celula.colSpan = 5;
            linha.append(celula);
            el.corpoLista.append(linha);
            return;
        }

        produtos.forEach(produto => {
            const linha = document.createElement("tr");
            if(produto.id === idDestaque) linha.classList.add("linha-destaque");

            const celulaProduto = document.createElement("td");
            celulaProduto.append(criar("strong", produto.nome));
            if(produto.descricao){
                const descricao = criar("span", produto.descricao, "descricao");
                descricao.title = produto.descricao;
                celulaProduto.append(descricao);
            }

            const acoes = criar("div", "", "acoes-linha");
            acoes.append(
                criarBotaoLinha("Consultar", "consultar", produto.id),
                criarBotaoLinha("Editar", "editar", produto.id),
                criarBotaoLinha("Excluir", "excluir", produto.id, "perigo")
            );
            const celulaAcoes = document.createElement("td");
            celulaAcoes.append(acoes);

            linha.append(
                criar("td", String(produto.id), "numero"),
                celulaProduto,
                criar("td", moeda.format(produto.preco), "numero"),
                criar("td", String(produto.quantidade), "numero"),
                celulaAcoes
            );
            el.corpoLista.append(linha);
        });
    }

    function criarBotaoLinha(texto, acao, id, classe = ""){
        const botao = criar("button", texto, `pequeno ${classe}`.trim());
        botao.type = "button";
        botao.dataset.acao = acao;
        botao.dataset.id = String(id);
        botao.setAttribute("aria-label", `${texto} o produto ${id}`);
        return botao;
    }

    // ---------- Resultado da consulta ----------

    function mostrarResultado(r){
        const p = r.produto;
        el.resultado.replaceChildren();

        el.resultado.append(
            criar("h3", `Produto encontrado: ID ${p.id}`),
            criar("p",
                `Registro na posição ${r.posicao}. O espaço reservado aos dados é de ${r.tamanho} bytes ` +
                "(mais 3 bytes de lápide e tamanho). As posições abaixo são absolutas no arquivo."
            )
        );

        const rolagem = criar("div", "", "tabela-rolagem");
        const tabela = criar("table", "", "tabela tabela-campos");
        const cabecalho = document.createElement("tr");
        ["Campo", "Tipo", "Início", "Bytes", "Valor"].forEach(titulo => {
            const th = criar("th", titulo);
            th.scope = "col";
            cabecalho.append(th);
        });
        const cabecalhoTabela = document.createElement("thead");
        cabecalhoTabela.append(cabecalho);
        tabela.append(cabecalhoTabela);

        const corpo = document.createElement("tbody");
        r.campos.forEach(campo => {
            const linha = document.createElement("tr");
            linha.append(
                criar("td", campo.nome),
                criar("td", campo.tipo),
                criar("td", String(campo.endereco), "numero"),
                criar("td", String(campo.tamanho), "numero"),
                criar("td", campo.nome === "preco"
                    ? `${moeda.format(campo.valor)} (${campo.valor})`
                    : String(campo.valor))
            );
            corpo.append(linha);
        });
        tabela.append(corpo);
        rolagem.append(tabela);
        el.resultado.append(rolagem);

        const acoes = criar("div", "", "acoes");
        const editar = criar("button", "Editar este produto");
        editar.type = "button";
        editar.addEventListener("click", () => consultar(p.id, true));
        const excluirBotao = criar("button", "Excluir este produto", "perigo");
        excluirBotao.type = "button";
        excluirBotao.addEventListener("click", () => excluir(p.id));
        acoes.append(editar, excluirBotao);
        el.resultado.append(acoes);

        el.resultado.hidden = false;
    }

    function esconderResultado(){
        el.resultado.hidden = true;
        el.resultado.replaceChildren();
    }

    // ---------- Modo de edição ----------

    function iniciarEdicao(produto){
        editandoId = produto.id;
        el.nome.value = produto.nome;
        el.descricao.value = produto.descricao;
        el.preco.value = String(produto.preco).replace(".", ",");
        el.quantidade.value = String(produto.quantidade);
        atualizarModoFormulario();
    }

    function sairDaEdicao(){
        editandoId = null;
        limparFormulario();
        atualizarModoFormulario();
    }

    function limparFormulario(){
        el.formProduto.reset();
    }

    function atualizarModoFormulario(){
        const editando = editandoId !== null;
        el.tituloForm.textContent = editando ? "Editar produto" : "Cadastrar produto";
        el.btnSalvar.textContent = editando ? "Salvar alteração" : "Incluir produto";
        el.btnLimpar.textContent = editando ? "Cancelar edição" : "Limpar";
        el.avisoEdicao.hidden = !editando;
        el.idEdicao.textContent = editando ? String(editandoId) : "";
    }

    // ---------- Destaque do registro na visualização ----------

    // Localiza o grupo do registro pelo título "… — posição N — …"
    function destacar(posicao, rotulo, excluido = false){
        if(!Number.isInteger(posicao) || posicao < 0) return;

        const marcador = `posição ${posicao} —`;
        const grupo = [...el.visualizacao.querySelectorAll(".vis-grupo")].find(g => {
            const titulo = g.querySelector("h3");
            return titulo && titulo.textContent.includes(marcador);
        });
        if(!grupo) return;

        grupo.classList.add("vis-destacado");
        grupo.querySelector("h3").append(
            criar("span", rotulo, "selo-destaque" + (excluido ? " selo-excluido" : ""))
        );

        const comportamento = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto" : "smooth";
        const painel = el.painelVis;

        if(painel.scrollHeight > painel.clientHeight){
            // Painel com rolagem própria: rola só o painel
            const topo = grupo.getBoundingClientRect().top
                - painel.getBoundingClientRect().top + painel.scrollTop - 16;
            painel.scrollTo({ top: Math.max(topo, 0), behavior: comportamento });
        } else{
            grupo.scrollIntoView({ block: "center", behavior: comportamento });
        }
    }

    // ---------- Reinício e sincronização ----------

    function reiniciar(){
        const confirmado = window.confirm(
            "Apagar todos os bytes salvos e começar com um arquivo vazio?\n\n" +
            "Esta ação não pode ser desfeita."
        );
        if(!confirmado) return;

        try{
            globalThis.localStorage.removeItem(Armazenamento.CHAVE);
            arquivo = new ArquivoProdutos();
            idDestaque = null;
            esconderResultado();
            sairDaEdicao();
            el.idBusca.value = "";
            el.filtro.value = "";
            visualizacao.atualizar(arquivo.bytes, {}, "Arquivo reiniciado");
            atualizarLista();
            mostrarMensagem("Arquivo reiniciado: restaram apenas os 12 bytes do cabeçalho.", "sucesso");
        } catch(erro){
            mostrarMensagem("Erro ao reiniciar: " + erro.message, "erro");
        }
    }

    // Outra aba alterou o arquivo: relê os bytes salvos
    function aoAlterarArmazenamento(evento){
        if(evento.key !== null && evento.key !== Armazenamento.CHAVE) return;

        try{
            arquivo = new ArquivoProdutos();
            idDestaque = null;
            esconderResultado();
            visualizacao.atualizar(arquivo.bytes, {}, "Arquivo atualizado por outra aba");
            atualizarLista();
            mostrarMensagem("O arquivo foi alterado em outra aba e foi recarregado.", "aviso");
        } catch(erro){
            mostrarMensagem("Erro ao recarregar: " + erro.message, "erro");
        }
    }

    // ---------- Auxiliares ----------

    function criar(tag, texto = "", classe = ""){
        const elemento = document.createElement(tag);
        elemento.textContent = texto;
        if(classe) elemento.className = classe;
        return elemento;
    }

    // ---------- Eventos ----------

    el.formProduto.addEventListener("submit", evento => {
        evento.preventDefault();
        if(editandoId === null) incluir(); else alterar();
    });

    el.btnLimpar.addEventListener("click", () => {
        const estavaEditando = editandoId !== null;
        sairDaEdicao();
        mostrarMensagem(
            estavaEditando ? "Edição cancelada." : "Formulário limpo.",
            "info"
        );
    });

    el.formConsulta.addEventListener("submit", evento => {
        evento.preventDefault();
        try{
            consultar(converterId(el.idBusca.value));
        } catch(erro){
            mostrarMensagem("Erro: " + erro.message, "erro");
            el.idBusca.focus();
        }
    });

    el.corpoLista.addEventListener("click", evento => {
        const botao = evento.target.closest("button[data-acao]");
        if(!botao) return;

        const id = Number(botao.dataset.id);
        el.idBusca.value = String(id);

        if(botao.dataset.acao === "consultar") consultar(id);
        else if(botao.dataset.acao === "editar") consultar(id, true);
        else if(botao.dataset.acao === "excluir") excluir(id);
    });

    el.filtro.addEventListener("input", atualizarLista);
    el.btnListar.addEventListener("click", listarComLeituras);
    el.btnReiniciar.addEventListener("click", reiniciar);
    window.addEventListener("storage", aoAlterarArmazenamento);

    // Reserva espaço para a barra de mensagens fixa no topo
    if(typeof ResizeObserver !== "undefined"){
        new ResizeObserver(() => {
            document.documentElement.style.setProperty(
                "--alt-msg", el.mensagem.offsetHeight + "px"
            );
        }).observe(el.mensagem);
    }

    // ---------- Inicialização ----------

    function iniciar(){
        try{
            visualizacao = new Visualizacao("#visualizacao", descreverCamposProduto);
        } catch(erro){
            mostrarMensagem("Erro ao iniciar a visualização: " + erro.message, "erro");
            return;
        }

        try{
            // Usa a chave padrão do armazenamento
            arquivo = new ArquivoProdutos();
            visualizacao.atualizar(arquivo.bytes, {}, "Arquivo recuperado do LocalStorage");
            atualizarLista();
            mostrarMensagem(
                arquivo.bytes.length > ArquivoProdutos.TAM_CABECALHO
                    ? "Arquivo recuperado do LocalStorage."
                    : "Arquivo novo criado. Cadastre o primeiro produto para ver os bytes.",
                "info"
            );
        } catch(erro){
            arquivo = null;
            mostrarMensagem(
                "Erro ao carregar o arquivo: " + erro.message +
                " Use “Reiniciar arquivo” para recomeçar.",
                "erro"
            );
        }
    }

    iniciar();
})();

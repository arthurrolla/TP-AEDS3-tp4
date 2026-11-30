// Visualização do vetor de bytes usado pelo ArquivoProdutos.
// Formato: [ultimoId:4][primeiroLivre:8] + registros [lapide:1][tamanho:2][dados].
// Os campos internos do produto serão descritos pela pessoa 1.

class Visualizacao{
    constructor(container, descreverCampos = null){
        this.container = typeof container === "string"? document.querySelector(container): container;
        if(!this.container){
            throw new Error("Área de visualização não encontrada.");
        }
        this.descreverCampos = descreverCampos;
        this.bytes = new Uint8Array();
        this.acessos = [];
    }

    // ---------- Atualização da visualização ----------
    atualizar(bytes, resultado ={}, operacao = "Arquivo carregado"){
        // Copia os bytes para não modificar o arquivo original
        this.bytes = Uint8Array.from(bytes);
        this.acessos = (resultado.acessos || []).map(acesso => ({ ...acesso }));
        this.container.replaceChildren();

        const titulo = this.criar("h2", "Visualização do arquivo");
        const resumo = this.criar("p",`${operacao} — ${this.bytes.length} bytes`,"vis-resumo");
        this.container.append(titulo, resumo);
        this.criarLegenda();
        this.detalhes = this.criar("p","Selecione um byte para consultar o campo ao qual ele pertence.","vis-detalhes");
        this.detalhes.setAttribute("aria-live", "polite");
        this.container.append(this.detalhes);

        if(resultado.sucesso === false){
            this.container.append(this.criar("p", "A operação não encontrou o produto.", "vis-aviso"));
        }

        if(resultado.movido){
            this.container.append(this.criar("p",
                `O registro não coube no espaço anterior. Foi movido da posição ${resultado.posicaoAnterior} para a posição ${resultado.posicao}.`,
                "vis-aviso"
            ));
        }
        try{
            this.desenharArquivo();
        } catch (erro){
            this.container.append(this.criar("p", erro.message, "vis-erro"));
        }
        this.mostrarAcessos();
    }

    // ---------- Cabeçalho e registros ----------

    desenharArquivo(){
        if(this.bytes.length < 12){
            throw new Error("O arquivo precisa ter pelo menos 12 bytes de cabeçalho.");
        }

        const cabecalho = this.criarGrupo("Cabeçalho do arquivo");
        this.adicionarCampo(cabecalho, 0, 4, "Último ID", this.lerNumero(0, 4), "cabecalho");
        const primeiroLivre = this.lerNumero(4, 8, true);
        this.adicionarCampo(cabecalho, 4, 8, "Primeiro espaço livre",primeiroLivre === "-1" ? "Nenhum (-1)" : primeiroLivre,"cabecalho");

        let pos = 12;
        let numero = 1;

        while (pos < this.bytes.length){
            this.validarFaixa(pos, 3);
            const lapide = this.bytes[pos];
            const tamanho = Number(this.lerNumero(pos + 1, 2));

            if(lapide !== 0 && lapide !== 1){
                throw new Error(`Lápide inválida na posição ${pos}.`);
            }

            this.validarFaixa(pos + 3, tamanho);
            const excluido = lapide === 1;
            const grupo = this.criarGrupo(`Registro ${numero} — posição ${pos} — ${excluido ? "excluído" : "ativo"}`,excluido);
            this.adicionarCampo(grupo, pos, 1, "Lápide",excluido ? "Excluído (1)" : "Ativo (0)","lapide");
            this.adicionarCampo(grupo, pos + 1, 2, "Tamanho reservado",`${tamanho} bytes`, "tamanho");
            if(excluido){
                this.desenharEspacoLivre(grupo, pos + 3, tamanho);
            } else{
                this.desenharProduto(grupo, pos + 3, tamanho);
            }
            pos += 3 + tamanho;
            numero++;
        }

        if(numero === 1){
            this.container.append(this.criar("p", "O arquivo ainda não possui registros.")
            );
        }
    }

    desenharEspacoLivre(grupo, inicio, tamanho){
        // Registros excluídos guardam o próximo espaço livre nos primeiros 8 bytes
        if(tamanho >= 8){
            const proximo = this.lerNumero(inicio, 8, true);
            this.adicionarCampo(grupo, inicio, 8, "Próximo espaço livre",proximo === "-1" ? "Fim da lista (-1)" : proximo,"livre");
            if(tamanho > 8){
                this.adicionarCampo(grupo, inicio + 8, tamanho - 8,"Espaço liberado", "Dados zerados", "livre");
            }
        } else if(tamanho > 0){
            this.adicionarCampo(grupo, inicio, tamanho, "Espaço liberado","Não comporta o ponteiro de 8 bytes", "livre");
        }
    }

    // ---------- Campos do produto ----------

    desenharProduto(grupo, inicio, tamanho){
        // Integrar aqui a descrição dos campos fornecida pela pessoa 1
        // Cada campo deve informar: nome, inicio relativo, tamanho e valor
        const dados = this.bytes.slice(inicio, inicio + tamanho);
        const campos = this.descreverCampos? this.descreverCampos(dados): [];
        if(!Array.isArray(campos)){
            throw new Error("A descrição dos campos deve retornar um vetor.");
        }

        const ordenados = [...campos].sort((a, b) => a.inicio - b.inicio);
        let cursor = 0;

        ordenados.forEach((campo, indice) =>{
            if(!Number.isInteger(campo.inicio) ||!Number.isInteger(campo.tamanho) ||campo.tamanho <= 0 ||campo.inicio < cursor ||campo.inicio + campo.tamanho > tamanho){
                throw new Error("A descrição dos campos contém posições inválidas.");
            }
            if(campo.inicio > cursor){
                this.adicionarCampo(grupo, inicio + cursor, campo.inicio - cursor,"Dados não descritos", "Bytes sem interpretação", "dados");
            }

            this.adicionarCampo(grupo, inicio + campo.inicio, campo.tamanho,campo.nome, campo.valor, `campo-${indice % 4}`);
            cursor = campo.inicio + campo.tamanho;
        });

        if(cursor < tamanho){
            this.adicionarCampo(grupo, inicio + cursor, tamanho - cursor,campos.length ? "Bytes restantes" : "Dados do produto","Aguardando a descrição dos campos ou do preenchimento","dados");
        }
    }
    definirDescritor(descreverCampos){
        this.descreverCampos = descreverCampos;
    }

    // ---------- Elementos da visualização ----------

    criarGrupo(titulo, excluido = false){
        const grupo = this.criar("section", "", `vis-grupo${excluido ? " vis-excluido" : ""}`);
        grupo.append(this.criar("h3", titulo));
        this.container.append(grupo);
        return grupo;
    }

    adicionarCampo(grupo, inicio, tamanho, nome, valor, tipo){
        const campo = this.criar("div", "", `vis-campo vis-${tipo}`);
        campo.append(this.criar("h4", nome));
        const grade = this.criar("div", "", "vis-bytes");

        for (let pos = inicio; pos < inicio + tamanho; pos++){
            const byte = this.bytes[pos];
            const botao = this.criar("button", "", "vis-byte");
            botao.type = "button";

            // Um mesmo byte pode ter sido lido e escrito na operação
            const acessos = this.acessos.filter(acesso =>pos >= acesso.inicio &&pos < acesso.inicio + acesso.tamanho);
            const lido = acessos.some(acesso => acesso.tipo === "leitura");
            const escrito = acessos.some(acesso => acesso.tipo === "escrita");
            if(lido) botao.classList.add("vis-lido");
            if(escrito) botao.classList.add("vis-escrito");

            const estado = [lido ? "L" : "",escrito ? "E" : ""].filter(Boolean).join("/");

            botao.append(this.criar("small", String(pos), "vis-posicao"),this.criar("strong", String(byte)),this.criar("span", estado || "—", "vis-acesso"));   
            botao.setAttribute("aria-label",`Posição ${pos}, byte ${byte}, campo ${nome}${lido ? ", lido" : ""}${escrito ? ", escrito" : ""}`);
            botao.addEventListener("click", () =>{this.container.querySelectorAll(".vis-selecionado").forEach(elemento =>elemento.classList.remove("vis-selecionado"));
                campo.classList.add("vis-selecionado");
                this.detalhes.textContent =`${nome}: ${valor}. ` +`Posições ${inicio} a ${inicio + tamanho - 1} ` +`(${tamanho} bytes). `
                 +`Byte selecionado: ${pos}, decimal ${byte}, ` +`hexadecimal 0x${byte.toString(16).padStart(2, "0").toUpperCase()}.`;});
            grade.append(botao);
        }
        campo.append(grade);
        grupo.append(campo);
    }

    criarLegenda(){
        const legenda = this.criar("div", "", "vis-legenda");
        [
            ["cabecalho", "Cabeçalho"],
            ["lapide", "Lápide"],
            ["tamanho", "Tamanho"],
            ["dados", "Dados do produto"],
            ["livre", "Espaço liberado"]
        ].forEach(([tipo, nome]) =>{
            legenda.append(this.criar("span", nome, `vis-${tipo}`));
        });
        legenda.append(this.criar("span", "L = leitura · E = escrita · L/E = ambos"));
        this.container.append(legenda);
    }

    mostrarAcessos(){
        if(!this.acessos.length) return;
        const painel = this.criar("details", "", "vis-lista-acessos");
        painel.append(this.criar("summary", "Posições acessadas na operação"));
        const lista = this.criar("ol");
        this.acessos.forEach(acesso =>{
            lista.append(this.criar("li",`${acesso.tipo === "leitura" ? "Leitura" : "Escrita"}: ` +`posição ${acesso.inicio}, ${acesso.tamanho} bytes.`));
        });
        painel.append(lista);
        this.container.append(painel);
    }

    // ---------- Leitura e funções auxiliares ----------

    lerNumero(inicio, tamanho, comSinal = false){
        this.validarFaixa(inicio, tamanho);
        let valor = 0n;
        for (let i = 0; i < tamanho; i++){
            valor = (valor << 8n) | BigInt(this.bytes[inicio + i]);
        }
        if(comSinal){
            valor = BigInt.asIntN(tamanho * 8, valor);
        }
        return valor.toString();
    }

    validarFaixa(inicio, tamanho){
        if(inicio < 0 || tamanho < 0 ||inicio + tamanho > this.bytes.length) {
            throw new Error(`Registro incompleto ou tamanho inválido na posição ${inicio}.`);
        }
    }

    criar(tag, texto = "", classe = ""){
        const elemento = document.createElement(tag);
        elemento.textContent = texto;
        if(classe) elemento.className = classe;
        return elemento;
    }
}
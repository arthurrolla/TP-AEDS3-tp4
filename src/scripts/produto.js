const conversoesProduto = globalThis.Conversoes
    || (typeof module !== 'undefined' && module.exports ? require('./conversoes.js') : null);

if (!conversoesProduto) {
    throw new Error('Carregue scripts/conversoes.js antes de scripts/produto.js.');
}

class Produto {
    static CAMPOS_FIXOS = {
        id: 4,
        preco: 8,
        quantidade: 4
    };

    constructor({ id = 0, nome = '', descricao = '', preco = 0, quantidade = 0 } = {}) {
        this.id = id;
        this.nome = nome;
        this.descricao = descricao;
        this.preco = preco;
        this.quantidade = quantidade;
    }

    serializar() {
        this.validar();
        return conversoesProduto.concatenar(
            conversoesProduto.escreverInt(this.id),
            conversoesProduto.escreverString(this.nome),
            conversoesProduto.escreverString(this.descricao),
            conversoesProduto.escreverDouble(this.preco),
            conversoesProduto.escreverInt(this.quantidade)
        );
    }

    campos(enderecoDados = 0) {
        const bytesNome = conversoesProduto.escreverString(this.nome);
        const bytesDescricao = conversoesProduto.escreverString(this.descricao);
        const campos = [
            { nome: 'id', tipo: 'int32', valor: this.id, tamanho: Produto.CAMPOS_FIXOS.id },
            { nome: 'nome', tipo: 'string UTF-8', valor: this.nome, tamanho: bytesNome.length },
            { nome: 'descricao', tipo: 'string UTF-8', valor: this.descricao, tamanho: bytesDescricao.length },
            { nome: 'preco', tipo: 'double', valor: this.preco, tamanho: Produto.CAMPOS_FIXOS.preco },
            { nome: 'quantidade', tipo: 'int32', valor: this.quantidade, tamanho: Produto.CAMPOS_FIXOS.quantidade }
        ];

        let endereco = enderecoDados;
        return campos.map(campo => {
            const descritor = { ...campo, endereco };
            endereco += campo.tamanho;
            return descritor;
        });
    }

    validar() {
        if (!Number.isInteger(this.id) || this.id < 0 || this.id > 0x7FFFFFFF) {
            throw new RangeError('O ID deve ser um inteiro entre 0 e 2.147.483.647.');
        }
        if (typeof this.nome !== 'string' || this.nome.trim() === '') {
            throw new TypeError('O nome do produto é obrigatório.');
        }
        if (typeof this.descricao !== 'string') {
            throw new TypeError('A descrição deve ser texto.');
        }
        if (typeof this.preco !== 'number' || !Number.isFinite(this.preco) || this.preco < 0) {
            throw new RangeError('O preço deve ser um número finito não negativo.');
        }
        if (!Number.isInteger(this.quantidade) || this.quantidade < 0 || this.quantidade > 0x7FFFFFFF) {
            throw new RangeError('A quantidade deve ser um inteiro entre 0 e 2.147.483.647.');
        }
    }

    static deserializar(bytes) {
        if (!(bytes instanceof Uint8Array) && !(bytes instanceof Int8Array)) {
            throw new TypeError('Os dados do produto devem ser um vetor de bytes.');
        }
        if (bytes.length < 4) {
            throw new RangeError('Bytes insuficientes para ler o ID do produto.');
        }

        const id = conversoesProduto.lerInt(bytes, 0);
        const nome = conversoesProduto.lerString(bytes, 4);
        const posicaoDescricao = 4 + nome.tamanho;
        const descricao = conversoesProduto.lerString(bytes, posicaoDescricao);
        const posicaoPreco = posicaoDescricao + descricao.tamanho;
        const posicaoQuantidade = posicaoPreco + Produto.CAMPOS_FIXOS.preco;
        const tamanhoEsperado = posicaoQuantidade + Produto.CAMPOS_FIXOS.quantidade;

       // O registro pode ter espaço reservado além dos dados do produto
        if (bytes.length < tamanhoEsperado) {
            throw new RangeError('Bytes insuficientes para ler os dados do produto.');
        }
        // A sobra do espaço reservado deve estar preenchida com zeros
        for (let i = tamanhoEsperado; i < bytes.length; i++) {
            if (bytes[i] !== 0) {
                throw new RangeError('O espaço restante do registro contém dados inválidos.');
            }
        }

        return new Produto({
            id,
            nome: nome.valor,
            descricao: descricao.valor,
            preco: conversoesProduto.lerDouble(bytes, posicaoPreco),
            quantidade: conversoesProduto.lerInt(bytes, posicaoQuantidade)
        });
    }
}

globalThis.Produto = Produto;
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Produto;
}
class Armazenamento {
    static CHAVE = 'tp-aeds3-arquivo-produtos-bytes-v1';

    static carregar() {
        const conteudo = globalThis.localStorage.getItem(Armazenamento.CHAVE);
        if (conteudo === null) return null;

        let valores;
        try {
            valores = JSON.parse(conteudo);
        } catch (erro) {
            throw new Error('Os bytes salvos no LocalStorage não são um JSON válido.', { cause: erro });
        }

        if (!Array.isArray(valores) || !valores.every(
            valor => Number.isInteger(valor) && valor >= 0 && valor <= 255
        )) {
            throw new TypeError('O conteúdo salvo deve ser um vetor de bytes entre 0 e 255.');
        }
        return Uint8Array.from(valores);
    }

    static salvar(bytes) {
        if (!(bytes instanceof Uint8Array) && !(bytes instanceof Int8Array)) {
            throw new TypeError('A persistência aceita somente um vetor de bytes.');
        }

        const valores = Array.from(bytes, valor => valor & 0xFF);
        globalThis.localStorage.setItem(Armazenamento.CHAVE, JSON.stringify(valores));
    }
}

globalThis.Armazenamento = Armazenamento;
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Armazenamento;
}
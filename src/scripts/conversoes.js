// Adaptador pequeno para usar ByteStream.js sem alterar a biblioteca fornecida.
const bibliotecaByteStream = typeof ByteStream !== 'undefined'
    ? ByteStream
    : (typeof module !== 'undefined' && module.exports
        ? require('../conversoes/ByteStream.js')
        : null);

if (!bibliotecaByteStream) {
    throw new Error('Carregue conversoes/ByteStream.js antes de scripts/conversoes.js.');
}

const Conversoes = {
    escreverInt: valor => bibliotecaByteStream.writeInt(valor),
    escreverDouble: valor => bibliotecaByteStream.writeDouble(valor),
    escreverString: valor => bibliotecaByteStream.writeString(valor),
    lerInt: (bytes, posicao = 0) => bibliotecaByteStream.readInt(bytes, posicao),
    lerDouble: (bytes, posicao = 0) => bibliotecaByteStream.readDouble(bytes, posicao),
    lerString(bytes, posicao = 0) {
        if (posicao < 0 || posicao + 2 > bytes.length) {
            throw new RangeError('Bytes insuficientes para ler o tamanho da string.');
        }
        const tamanho = (bytes[posicao] & 0xFF) * 256 + (bytes[posicao + 1] & 0xFF);
        const tamanhoTotal = tamanho + 2;
        if (posicao + tamanhoTotal > bytes.length) {
            throw new RangeError('Bytes insuficientes para ler a string.');
        }
        return {
            valor: bibliotecaByteStream.readString(bytes, posicao),
            tamanho: tamanhoTotal
        };
    },
    concatenar(...partes) {
        const tamanhoTotal = partes.reduce((total, parte) => total + parte.length, 0);
        const resultado = new Uint8Array(tamanhoTotal);
        let posicao = 0;
        for (const parte of partes) {
            resultado.set(parte, posicao);
            posicao += parte.length;
        }
        return resultado;
    }
};

globalThis.Conversoes = Conversoes;
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Conversoes;
}

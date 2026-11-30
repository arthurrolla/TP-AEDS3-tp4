// ---------- Descrição dos campos do produto ----------

function descreverCamposProduto(dados){
    const produto = Produto.deserializar(dados);

    // Usa posições relativas ao início dos dados do produto
    const campos = produto.campos(0).map(campo => ({
        nome: campo.nome,
        inicio: campo.endereco,
        tamanho: campo.tamanho,
        valor: campo.valor
    }));

    const tamanhoUsado = campos.reduce(
        (total, campo) => total + campo.tamanho, 0
    );

    // Identifica a sobra quando o registro ocupa um espaço maior
    if(tamanhoUsado < dados.length){
        campos.push({
            nome: "Preenchimento",
            inicio: tamanhoUsado,
            tamanho: dados.length - tamanhoUsado,
            valor: "Espaço reservado preenchido com zeros"
        });
    }

    return campos;
}
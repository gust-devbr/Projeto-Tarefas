
const http = require("node:http");
const fs = require("node:fs");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
    resposta.writeHead(status, { "Content-Type": tipo });
    resposta.end(conteudo);
}

function carregarEstudantes() {
    const texto = fs.readFileSync(
        __dirname + "/dados/estudantes.json", "utf-8"
    );
    return JSON.parse(texto);
}

function autenticar(matricula, senha) {
    const estudantes = carregarEstudantes();
    return estudantes.find((estudante) =>
        estudante.matricula === matricula &&
        estudante.senha === senha
    ) || null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(estudante) {
    const tarefas = estudante.tarefas;

    let linhas = "";

    const concluidas = tarefas.filter((tarefa) => tarefa.concluida).length;
    const pendentes = tarefas.filter((tarefa) => !tarefa.concluida).length;

    const total = tarefas.length;

    for (let i = 0; i < tarefas.length; i++) {
        const tarefa = tarefas[i];
        const prioridade = escaparHTML(tarefa.prioridade);
        const status = tarefa.concluida ? "Concluída" : "Pendente";
        const classeStatus = tarefa.concluida ? "ok" : "alerta";

        linhas += `
            <tr>
                <td>${escaparHTML(tarefa.titulo)}</td>
                <td>${prioridade}</td>
                <td class="${classeStatus}">${status}</td>
            </tr>
        `;
    }

    let html = fs.readFileSync(__dirname + "/paginas/portal.html", "utf-8");
    html = html.replace("{{NOME}}", escaparHTML(estudante.nome));
    html = html.replace("{{MATRICULA}}", escaparHTML(estudante.matricula));
    html = html.replace("{{TOTAL}}", total);
    html = html.replace("{{CONCLUIDAS}}", concluidas);
    html = html.replace("{{PENDENTES}}", pendentes);
    html = html.replace("{{TAREFAS}}", linhas);
    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";
    requisicao.setEncoding("utf8");
    requisicao.on("data", (parte) => {
        dados += parte;
    });

    requisicao.on("end", () => {
        try {
            const formulario = new URLSearchParams(dados);
            const matricula = formulario.get("matricula");
            const senha = formulario.get("senha");
            const estudante = autenticar(matricula, senha);
            resposta.setHeader("Cache-Control", "no-store");

            if (estudante === null) {
                console.log("Acesso negado");
                enviarArquivo(resposta, "paginas/erro.html", "text/html; charset=utf-8", 401);
                return;
            }
            console.log("Acesso autorizado: " + estudante.matricula);
            const html = gerarPortal(estudante);
            resposta.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            resposta.end(html);

        } catch (erro) {
            console.error(erro.message);
            resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer((requisicao, resposta) => {
    if (requisicao.method === "GET") {
        if (requisicao.url === "/" || requisicao.url === "/index.html") {
            enviarArquivo(resposta, "index.html", "text/html; charset=utf-8");
            return;
        } else if (requisicao.url === "/estilo.css") {
            enviarArquivo(resposta, "estilo.css", "text/css; charset=utf-8");
            return;
        } else if (requisicao.url === "/app.js") {
            enviarArquivo(resposta, "app.js", "text/javascript; charset=utf-8");
            return;
        }
    }

    if (requisicao.method === "POST" && requisicao.url === "/login") {
        processarLogin(requisicao, resposta);
        return;
    }
    resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    resposta.end("Página não encontrada");
});

const PORT = 3000;

servidor.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor iniciado na porta ${PORT}`);
});

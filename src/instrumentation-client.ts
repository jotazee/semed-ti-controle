import { initBotId } from "botid/client/core";

// Vercel BotID: protege as rotas públicas (sem login) que enviam e-mail ou mexem em senha.
// Toda rota listada aqui precisa chamar bloquearRobo() no servidor, e vice-versa:
// uma rota que confere o BotID sem estar nesta lista recusa todo mundo em produção.
initBotId({
  protect: [
    { path: "/api/cadastro/*", method: "POST" },
    { path: "/api/recuperar-senha/*", method: "POST" },
  ],
});

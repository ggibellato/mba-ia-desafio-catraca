import {
  PORTA_PADRAO,
  bancoNoAr,
  criarBancoSeFaltar,
  docker,
  falhar,
  lerAmbiente,
  portaLivre,
  subirBanco,
} from "./ambiente.mjs";

const { banco, faixa } = lerAmbiente();

async function escolherPorta() {
  const publicada = docker(["compose", "port", "app", "3000"]).stdout?.trim();
  if (publicada) return Number(publicada.split(":").pop());

  if (!faixa) {
    if (!(await portaLivre(PORTA_PADRAO))) {
      falhar(`A porta ${PORTA_PADRAO} está ocupada por outro processo. Libere a porta ${PORTA_PADRAO} e rode npm run subir de novo.`);
    }
    return PORTA_PADRAO;
  }
  for (let porta = faixa.inicio; porta <= faixa.fim; porta++) {
    if (await portaLivre(porta)) return porta;
  }
  falhar(`Nenhuma porta livre na faixa ${faixa.texto} (CATRACA_PORTAS_APP). Libere uma porta da faixa ou mude a faixa no .env.`);
}

const porta = await escolherPorta();
if (!bancoNoAr()) subirBanco();
criarBancoSeFaltar(banco);

const subida = docker(["compose", "up", "-d", "--build", "--wait", "app"], {
  stdio: "inherit",
  env: { ...process.env, CATRACA_BANCO: banco, CATRACA_PORTA_APP: String(porta) },
});
if (subida.status !== 0) process.exit(subida.status ?? 1);
console.log(`Produto no ar em http://localhost:${porta}`);

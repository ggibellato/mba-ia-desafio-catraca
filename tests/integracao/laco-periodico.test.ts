import { expect, it, vi } from "vitest";
import { iniciarLacoPeriodico } from "../../src/banco/laco-periodico.ts";
import { esperar } from "../apoio.ts";

it("a primeira volta roda na hora", async () => {
  const volta = vi.fn(async () => {});

  const parar = iniciarLacoPeriodico(volta, { intervaloMs: 60_000 });
  await esperar(20);
  await parar();

  expect(volta).toHaveBeenCalledTimes(1);
});

it("repete a volta a cada intervalo", async () => {
  const volta = vi.fn(async () => {});

  const parar = iniciarLacoPeriodico(volta, { intervaloMs: 20 });
  await expect.poll(() => volta.mock.calls.length, { timeout: 2000, interval: 10 }).toBeGreaterThanOrEqual(3);
  await parar();
});

it("não começa uma volta antes de a anterior terminar", async () => {
  let emAndamento = 0;
  let maximo = 0;
  let voltas = 0;
  const volta = async () => {
    emAndamento++;
    maximo = Math.max(maximo, emAndamento);
    await esperar(50);
    emAndamento--;
    voltas++;
  };

  const parar = iniciarLacoPeriodico(volta, { intervaloMs: 1 });
  await expect.poll(() => voltas, { timeout: 2000, interval: 10 }).toBeGreaterThanOrEqual(3);
  await parar();

  expect(maximo).toBe(1);
});

it("parar espera a volta em andamento e não agenda outra", async () => {
  let terminou = false;
  const volta = vi.fn(async () => {
    await esperar(100);
    terminou = true;
  });

  const parar = iniciarLacoPeriodico(volta, { intervaloMs: 1 });
  await esperar(10);
  await parar();

  expect(terminou).toBe(true);
  expect(volta).toHaveBeenCalledTimes(1);
  await esperar(50);
  expect(volta).toHaveBeenCalledTimes(1);
});

it("uma volta que lança erro chama aoFalhar e o laço continua", async () => {
  const erro = new Error("volta quebrada");
  let chamadas = 0;
  const volta = async () => {
    chamadas++;
    if (chamadas === 1) throw erro;
  };
  const aoFalhar = vi.fn();

  const parar = iniciarLacoPeriodico(volta, { intervaloMs: 10, aoFalhar });
  await expect.poll(() => chamadas, { timeout: 2000, interval: 10 }).toBeGreaterThanOrEqual(2);
  await parar();

  expect(aoFalhar).toHaveBeenCalledWith(erro);
});

it("um aoFalhar que lança não para o laço", async () => {
  let chamadas = 0;
  const volta = async () => {
    chamadas++;
    throw new Error("volta quebrada");
  };
  const aoFalhar = () => {
    throw new Error("registro quebrado");
  };

  const parar = iniciarLacoPeriodico(volta, { intervaloMs: 10, aoFalhar });
  await expect.poll(() => chamadas, { timeout: 2000, interval: 10 }).toBeGreaterThanOrEqual(3);
  await parar();
});

"""Corrige as asserções estruturais (01 a 05) do caso catraca-brief contra um PRD gerado.

Uso: python3 grade_prd.py <PRD.md> <grading.json>
Grava as expectativas no formato da skill-creator (text, passed, evidence).
As asserções 06 (português) e 07 (contrato da API) pedem leitura e ficam com o corretor LLM.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

FEATURE = r"F\d{2}"
MENSAGENS = [
    "Ingressos esgotados",
    "Ingresso inválido para este evento",
    "Evento cancelado",
    "Ingresso não confirmado",
    "Ingresso já utilizado",
    "Entrada liberada",
]


def secoes(texto: str) -> dict[int, str]:
    marcas = list(re.finditer(r"(?m)^## +([1-9])\.", texto))
    return {int(m.group(1)): texto[m.start():(marcas[i + 1].start() if i + 1 < len(marcas) else len(texto))]
            for i, m in enumerate(marcas)}


def criterios(s9: str) -> tuple[list[tuple[str | None, str]], list[str]]:
    todos, cruzados, no_bloco_cruzado = [], [], False
    for linha in s9.splitlines():
        if re.match(r"^#{3,4} ", linha):
            no_bloco_cruzado = bool(re.search(r"(?i)cross|integra", linha))
            continue
        m = re.match(r"^\s*[-*]\s+(?:\[[ xX]\]\s*)?(.*\S)", linha)
        if not m:
            continue
        corpo = m.group(1)
        ident = re.match(r"^[*`]*([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)[*`]*", corpo)
        todos.append((ident.group(1) if ident else None, corpo))
        if no_bloco_cruzado:
            cruzados.append(corpo)
    return todos, cruzados


def corrigir(texto: str) -> list[dict]:
    sec = secoes(texto)
    s6, s8, s9 = sec.get(6, ""), sec.get(8, ""), sec.get(9, "")
    resultado = []

    def registrar(texto_assercao: str, ok: bool, evidencia: str) -> None:
        resultado.append({"text": texto_assercao, "passed": bool(ok), "evidence": evidencia})

    todos, cruzados = criterios(s9)
    sem_id = [c for i, c in todos if not i]
    ids = [i for i, _ in todos if i]
    repetidos = sorted({i for i in ids if ids.count(i) > 1})
    registrar("Every acceptance criterion in Section 9 of docs/PRD.md starts with an ID, and no ID appears twice",
              todos and not sem_id and not repetidos,
              f"{len(todos)} criteria, {len(sem_id)} without ID, repeated: {repetidos}. "
              + (f"First without ID: {sem_id[0][:100]!r}" if sem_id else ""))

    dependencias = {m.group(1): re.findall(FEATURE, m.group(2))
                    for m in re.finditer(rf"(?m)^\|\s*({FEATURE})\s*\|[^|\n]*\|[^|\n]*\|([^|\n]*)\|", s8)}
    arestas = sorted({(d, f) for f, ds in dependencias.items() for d in ds})
    sem_criterio = [a for a in arestas if not any(a[0] in c and a[1] in c for c in cruzados)]
    registrar("Every dependency edge FA -> FB in the Section 8 table of docs/PRD.md (Dependencies column, "
              "infrastructure edges included) has at least one cross-feature criterion that names both features",
              arestas and not sem_criterio,
              f"{len(arestas)} edges, {len(cruzados)} cross-feature criteria; edges without criterion: {sem_criterio}")

    faltam = [f"R{n:02d}" for n in range(1, 14) if not re.search(rf"\bR{n:02d}\b", s9)]
    registrar("Each rule from R01 to R13 is cited in at least one acceptance criterion of Section 9 of docs/PRD.md",
              not faltam, f"missing in Section 9: {faltam}")

    faltam_msg = [m for m in MENSAGENS if m not in texto]
    registrar("docs/PRD.md contains, character by character, the messages `Ingressos esgotados`, "
              "`Ingresso inválido para este evento`, `Evento cancelado`, `Ingresso não confirmado`, "
              "`Ingresso já utilizado` and `Entrada liberada`",
              not faltam_msg, f"missing: {faltam_msg}")

    features = re.findall(rf"(?m)^### +({FEATURE})\b", s6)
    ondas = {int(m.group(1)): re.findall(FEATURE, m.group(2))
             for m in re.finditer(r"(?im)^\s*[-*]\s*\**\s*(?:wave|onda)\s*(\d+)\s*\**\s*:?\s*\**\s*(.*)$", s8)}
    bloco = re.search(r"(?ims)^#{3,4} +[^\n]*(?:foundation|funda[cç][aã]o)[^\n]*\n(.*?)(?=^#{2,4} |\Z)", s8)
    fundacao = re.findall(rf"(?m)^\s*[-*]\s*\**\s*({FEATURE})", bloco.group(1)) if bloco else []
    paralelas = {n: fs for n, fs in ondas.items() if len([f for f in fs if f not in fundacao]) >= 2}
    registrar("docs/PRD.md has at least 5 features and at least one Execution Wave with two or more features "
              "that are not listed as Foundation Features",
              len(features) >= 5 and paralelas,
              f"{len(features)} features; waves {ondas}; foundation {fundacao}; parallel waves {paralelas}")
    return resultado


def main() -> None:
    prd, saida = Path(sys.argv[1]), Path(sys.argv[2])
    expectativas = corrigir(prd.read_text(encoding="utf-8")) if prd.exists() else []
    anteriores = json.loads(saida.read_text(encoding="utf-8")).get("expectations", []) if saida.exists() else []
    textos = {e["text"] for e in expectativas}
    expectativas += [e for e in anteriores if e["text"] not in textos]
    passou = sum(e["passed"] for e in expectativas)
    saida.write_text(json.dumps({
        "expectations": expectativas,
        "summary": {"passed": passou, "failed": len(expectativas) - passou, "total": len(expectativas),
                    "pass_rate": round(passou / len(expectativas), 2) if expectativas else 0.0},
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    for e in expectativas:
        print("PASS" if e["passed"] else "FAIL", "|", e["text"][:70], "|", e["evidence"][:160])


if __name__ == "__main__":
    main()

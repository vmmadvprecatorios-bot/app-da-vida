#!/bin/bash
# roda todos os testes, 4 de cada vez, e mostra só o que falhou
cd "$(dirname "$0")/.." || exit 1; T=$(mktemp -d)
ls testes/*.cjs | xargs -n1 basename | sed 's/.cjs//' | grep -v "^simulado$" | xargs -P 4 -I{} sh -c "timeout 200 node testes/{}.cjs > $T/{} 2>&1"
for f in $(grep -L "TUDO CERTO" $T/*); do echo "== $(basename $f)"; grep -a "FALH\|Error" $f | cut -c1-400 | head -8; done
echo "certos: $(grep -l 'TUDO CERTO' $T/* | wc -l) de $(ls $T | wc -l)"

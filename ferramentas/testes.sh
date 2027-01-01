#!/bin/bash
# roda todos os testes, 4 de cada vez, e mostra só o que falhou
cd "$(dirname "$0")/.." || exit 1; T=$(mktemp -d)
ls testes/*.cjs | xargs -n1 basename | sed 's/.cjs//' | grep -vE "^(simulado|recarregar)$" | xargs -P 4 -I{} sh -c "timeout 420 node testes/{}.cjs > $T/{} 2>&1"
# recarregar passa por todas as telas: roda sozinho no fim, um aparelho por vez em cada metade, senão o tempo acaba no meio
for c in "celular-claro celular-escuro" "computador-claro computador-escuro"; do for x in $c; do CASOS=$x timeout 200 node testes/recarregar.cjs > $T/recarregar-$x 2>&1 & done; wait; done
for f in $(for x in $T/*; do { grep -q "TUDO CERTO" $x && ! grep -aq "^FALHOU" $x; } || echo $x; done); do echo "== $(basename $f)"; grep -a "FALH\|Error" $f | cut -c1-400 | head -8; done
echo "certos: $(for x in $T/*; do grep -q "TUDO CERTO" $x && ! grep -aq "^FALHOU" $x && echo 1; done | wc -l) de $(ls $T | wc -l)"

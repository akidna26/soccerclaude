#!/bin/sh
# Mencocokkan C++ dengan versi web. Tidak butuh Unreal: cukup Node dan clang++.
set -e; cd "$(dirname "$0")"; export TRACE_DIR=$(mktemp -d); trap 'rm -rf "$TRACE_DIR"' EXIT; S=../BolaSore/Source/BolaSore
F="-std=c++20 -O2 -Wall -Wextra -Wshadow -Werror -Wno-misleading-indentation -Wno-missing-field-initializers -Wno-missing-braces -Wno-unused-function"
(cd ../.. && npx vitest run --config unreal/tests/vitest.config.mjs >$TRACE_DIR/log 2>&1) & A=$!
clang++ $F parity.cpp $S/Sim/*.cpp -o $TRACE_DIR/parity & B=$!
clang++ $F view_parity.cpp $S/Sim/*.cpp $S/View/*.cpp -o $TRACE_DIR/view_parity & C=$!
wait $A || { cat $TRACE_DIR/log; exit 1; }; wait $B; wait $C
$TRACE_DIR/parity $TRACE_DIR/*.txt; $TRACE_DIR/view_parity $TRACE_DIR/view/*.txt

#!/bin/sh
# Mencocokkan otak gim C++ dengan versi web. Tidak butuh Unreal: cukup Node dan clang++.
set -e; cd "$(dirname "$0")"; T=$(mktemp -d); (cd ../.. && TRACE_DIR=$T/trace npx vitest run --config unreal/tests/vitest.config.mjs >$T/log 2>&1) || { cat $T/log; exit 1; }
clang++ -std=c++17 -O2 -Wall -Wextra -Wshadow -Werror -Wno-misleading-indentation -Wno-missing-field-initializers -Wno-missing-braces parity.cpp ../BolaSore/Source/BolaSore/Sim/*.cpp -o $T/parity; $T/parity $T/trace/*.txt; rm -rf "$T"

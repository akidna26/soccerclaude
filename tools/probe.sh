#!/bin/sh
# Laporan balancing AI vs AI, dibagi 4 proses paralel.
for i in 0 1 2 3; do SHARD=$i/4 npx vitest run -c vitest.probe.config.mjs --disable-console-intercept 2>&1 | grep -E 'gol|Error' & done; wait
